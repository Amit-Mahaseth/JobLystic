import assert from "node:assert/strict"
import { mock, test } from "node:test"

process.env.JWT_SECRET = "socket-auth-test-secret"

const serverState = {
  middleware: null,
  handlers: new Map(),
  options: null,
}

class FakeSocketServer {
  constructor(_server, options) {
    serverState.options = options
  }

  use(middleware) {
    serverState.middleware = middleware
  }

  on(eventName, handler) {
    serverState.handlers.set(eventName, handler)
  }
}

mock.module("socket.io", {
  exports: { Server: FakeSocketServer },
})

const [{ default: JWT }, socketModule] = await Promise.all([
  import("jsonwebtoken"),
  import("../src/socket/Socket.js"),
])
socketModule.initializeSocket({})

test("authenticates sockets from the existing token cookie and isolates user rooms", async () => {
  const { getAuthenticatedSocketClaims, getUserRoom } = socketModule
  const secret = process.env.JWT_SECRET
  const userOneToken = JWT.sign({ id: "user-one" }, secret)
  const userTwoToken = JWT.sign({ id: "user-two" }, secret)
  const aiAccessToken = JWT.sign(
    { id: "user-three", tokenUse: "ai" },
    secret,
    { audience: "joblystic-ai", expiresIn: "1h" },
  )

  assert.deepEqual(
    getAuthenticatedSocketClaims(`other=value; token=${userOneToken}`),
    { userId: "user-one", expiresAt: null },
  )
  assert.equal(getAuthenticatedSocketClaims(""), null)
  assert.equal(getAuthenticatedSocketClaims(`token=${userOneToken}; token=${userTwoToken}`), null)
  assert.equal(getAuthenticatedSocketClaims(`token=${JWT.sign({ id: "user-one" }, "wrong-secret")}`), null)
  assert.equal(getAuthenticatedSocketClaims(`token=${JWT.sign({ id: "user-one" }, secret, { expiresIn: -1 })}`), null)
  assert.equal(getUserRoom("user-one"), "user:user-one")
  const bearerClaims = getAuthenticatedSocketClaims(`token=${aiAccessToken}`, true)
  assert.equal(bearerClaims.userId, "user-three")
  assert.equal(typeof bearerClaims.expiresAt, "number")

  assert.equal(serverState.options.cors.credentials, true)

  const createSocket = (token) => ({
    request: { headers: { cookie: token ? `token=${token}` : undefined } },
    data: {},
    rooms: [],
    handlers: new Map(),
    join(room) {
      this.rooms.push(room)
    },
    on(eventName, handler) {
      this.handlers.set(eventName, handler)
    },
  })

  const authenticatedSockets = [
    createSocket(userOneToken),
    createSocket(userTwoToken),
  ]
  for (const socket of authenticatedSockets) {
    await new Promise((resolve, reject) => {
      serverState.middleware(socket, (error) => error ? reject(error) : resolve())
    })
    serverState.handlers.get("connection")(socket)
  }

  assert.deepEqual(authenticatedSockets.map((socket) => socket.data.userId), [
    "user-one",
    "user-two",
  ])
  assert.deepEqual(authenticatedSockets.map((socket) => socket.rooms), [
    ["user:user-one"],
    ["user:user-two"],
  ])
})

test("rejects sockets without a valid authenticated cookie", async () => {
  const socket = {
    request: { headers: {} },
    data: {},
  }

  const error = await new Promise((resolve) => {
    serverState.middleware(socket, resolve)
  })

  assert.equal(error.message, "Unauthorized")
  assert.equal(error.data.code, "AUTH_REQUIRED")
  assert.equal(socket.data.userId, undefined)
})

test("authenticates sockets with the scoped bearer token in the handshake", async () => {
  const token = JWT.sign(
    { id: "user-with-bearer", tokenUse: "ai" },
    process.env.JWT_SECRET,
    { audience: "joblystic-ai", expiresIn: "1h" },
  )
  const socket = {
    handshake: { auth: { token } },
    request: { headers: {} },
    data: {},
  }

  await new Promise((resolve, reject) => {
    serverState.middleware(socket, (error) => error ? reject(error) : resolve())
  })

  assert.equal(socket.data.userId, "user-with-bearer")
})

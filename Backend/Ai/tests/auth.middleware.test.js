import assert from 'node:assert/strict'
import {test} from 'node:test'

process.env.JWT_SECRET = 'ai-auth-test-secret'

const [{default: JWT}, {default: AuthMiddleware}] = await Promise.all([
  import('jsonwebtoken'),
  import('../src/middlewares/auth.middleware.js'),
])

function verifyRequest({authorization, cookieToken}) {
  const req = {
    get: (name) => name.toLowerCase() === 'authorization' ? authorization : undefined,
    cookies: cookieToken ? {token: cookieToken} : {},
  }
  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  let nextCalled = false

  return {
    req,
    response,
    next: () => { nextCalled = true },
    wasNextCalled: () => nextCalled,
  }
}

test('accepts a scoped AI bearer token', async () => {
  const token = JWT.sign({
    id: 'user-123',
    tokenUse: 'ai',
  }, process.env.JWT_SECRET, {
    audience: 'joblystic-ai',
    expiresIn: '1h',
  })
  const state = verifyRequest({authorization: `Bearer ${token}`})

  await AuthMiddleware.VerifyAuthMiddleware(state.req, state.response, state.next)

  assert.equal(state.wasNextCalled(), true)
  assert.equal(state.req.user.id, 'user-123')
})

test('rejects bearer tokens without the AI audience and token purpose', async () => {
  const token = JWT.sign({id: 'user-123'}, process.env.JWT_SECRET)
  const state = verifyRequest({authorization: `Bearer ${token}`})

  await AuthMiddleware.VerifyAuthMiddleware(state.req, state.response, state.next)

  assert.equal(state.wasNextCalled(), false)
  assert.equal(state.response.statusCode, 401)
})

test('keeps accepting the existing signed cookie in development', async () => {
  const token = JWT.sign({id: 'user-123'}, process.env.JWT_SECRET)
  const state = verifyRequest({cookieToken: token})

  await AuthMiddleware.VerifyAuthMiddleware(state.req, state.response, state.next)

  assert.equal(state.wasNextCalled(), true)
  assert.equal(state.req.user.id, 'user-123')
})

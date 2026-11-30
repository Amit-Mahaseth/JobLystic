import assert from "node:assert/strict"
import { mock, test } from "node:test"

const callbacks = new Map()
const sentEmails = []

mock.module("../src/brokers/rabbitmq.js", {
  exports: {
    SubscribeToQueue: async (queue, callback) => callbacks.set(queue, callback),
  },
})
mock.module("../src/utils/email.js", {
  exports: {
    default: async (...args) => sentEmails.push(args),
  },
})

const { default: StartListener } = await import("../src/brokers/listener.js")

test("notification listener subscribes to registration and login events", async () => {
  await StartListener()
  assert.deepEqual([...callbacks.keys()], ["user_registered", "user_logged_in"])
})

test("notification callbacks prepare emails for the event recipient", async () => {
  await StartListener()
  const user = {
    email: "person@example.com",
    Fullname: { firstname: "Test", lastname: "Person" },
  }

  await callbacks.get("user_registered")(user)
  await callbacks.get("user_logged_in")(user)

  assert.equal(sentEmails.length, 2)
  assert.equal(sentEmails[0][0], user.email)
  assert.equal(sentEmails[0][1], "Welcome to JobLystic")
  assert.match(sentEmails[0][3], /Test Person/)
  assert.match(sentEmails[0][3], /career readiness/i)
  assert.equal(sentEmails[1][0], user.email)
  assert.equal(sentEmails[1][1], "New sign-in to your JobLystic account")
  assert.match(sentEmails[1][3], /person@example\.com/)
  assert.match(sentEmails[1][3], /JobLystic/)
})

test("registration email has a responsive branded layout and escapes the user's name", async () => {
  await StartListener()
  await callbacks.get("user_registered")({
    email: "person@example.com",
    Fullname: { firstname: "<Asha>", lastname: "& Co" },
  })

  const html = sentEmails[sentEmails.length - 1][3]
  assert.match(html, /name="viewport"/)
  assert.match(html, /role="presentation"/)
  assert.match(html, /max-width:600px/)
  assert.match(html, /Welcome to JobLystic,<br>&lt;Asha&gt; &amp; Co!/)
  assert.match(html, /Check your career readiness/)
  assert.match(html, /Your first step/)
})

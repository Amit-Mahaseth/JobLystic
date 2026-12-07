import {afterAll, beforeAll, expect, test} from '@jest/globals'
import {mocks, request, startServer, stopServer} from './helpers/auth-app.js'

beforeAll(startServer)
afterAll(stopServer)

test('GET /api/auth/getme returns 401 when no auth cookie is present', async () => {
  const response = await request('/api/auth/getme')
  const body = await response.json()

  expect(response.status).toBe(401)
  expect(body.msg).toBe('Unauthorized')
})

test('GET /api/auth/ai-session accepts only the AI bearer token audience', async () => {
  mocks.verify.mockReturnValue({
    id: 'user-123',
    email: 'person@example.com',
    Fullname: {firstname: 'Test', lastname: 'Person'},
    tokenUse: 'ai'
  })

  const response = await request('/api/auth/ai-session', {
    headers: {authorization: 'Bearer ai-access-token'}
  })
  const body = await response.json()

  expect(response.status).toBe(200)
  expect(body.user).toMatchObject({
    id: 'user-123',
    email: 'person@example.com'
  })
  expect(mocks.verify).toHaveBeenCalledWith(
    'ai-access-token',
    expect.any(String),
    {audience: 'joblystic-ai'}
  )
})

import {afterAll, beforeAll, expect, jest, test} from '@jest/globals'
import {googleProfile, mocks, request, startServer, stopServer} from './helpers/auth-app.js'
import Config from '../src/config/config.js'

beforeAll(startServer)
afterAll(stopServer)

test('GET /api/auth/google/callback creates a Google user and returns a token cookie', async () => {
  const user = {
    _id: 'google-user-123',
    email: googleProfile.emails[0].value,
    googleid: googleProfile.id,
    Fullname: {firstname: 'Google', lastname: 'User'}
  }
  mocks.findOne.mockResolvedValue(null)
  mocks.create.mockResolvedValue(user)
  mocks.sign.mockReturnValue('google-token')
  mocks.publish.mockResolvedValue(undefined)

  const response = await request('/api/auth/google/callback', {redirect: 'manual'})

  expect(response.status).toBe(302)
  expect(response.headers.get('location')).toBe(`${Config.FRONTEND_URL}/#ai_token=google-token`)
  expect(response.headers.get('set-cookie')).toContain('token=google-token')
  expect(mocks.authenticate).toHaveBeenCalledWith('google', {session: false})
  expect(mocks.publish).toHaveBeenCalledWith('user_registered', expect.any(Object))
  expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
    googleid: googleProfile.id,
    email: googleProfile.emails[0].value,
    Fullname: {firstname: 'Google', lastname: 'User'}
  }))
})

test('GET /api/auth/google/callback uses the Google photo for an existing default profile', async () => {
  const user = {
    _id: 'existing-google-user',
    email: googleProfile.emails[0].value,
    Fullname: {firstname: 'Google', lastname: 'User'},
    profileImage: 'https://www.vecteezy.com/free-vector/default-profile-picture',
    save: jest.fn().mockResolvedValue(undefined)
  }
  mocks.findOne.mockResolvedValue(user)
  mocks.sign.mockReturnValue('existing-google-token')
  mocks.publish.mockResolvedValue(undefined)

  const response = await request('/api/auth/google/callback', {redirect: 'manual'})

  expect(response.status).toBe(302)
  expect(user.profileImage).toBe(googleProfile.photos[0].value)
  expect(user.save).toHaveBeenCalledTimes(1)
  expect(response.headers.get('set-cookie')).toContain('token=existing-google-token')
})
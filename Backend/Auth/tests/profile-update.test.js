import {afterAll, beforeAll, expect, test} from '@jest/globals'
import {mocks, request, startServer, stopServer} from './helpers/auth-app.js'

beforeAll(startServer)
afterAll(stopServer)

test('POST /api/auth/update updates profile fields and returns the safe user profile', async () => {
  const user = {
    _id: 'user-123',
    email: 'person@example.com',
    Fullname: {firstname: 'Updated', lastname: 'User'},
    profileImage: 'https://example.com/avatar.png',
    password: 'must-not-be-returned'
  }
  mocks.verify.mockReturnValue({id: user._id, email: user.email})
  mocks.sign.mockReturnValue('updated-token')
  mocks.findByIdAndUpdate.mockResolvedValue(user)

  const response = await request('/api/auth/update', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: 'token=valid-token'
    },
    body: JSON.stringify({
      Fullname: user.Fullname,
      profileImage: user.profileImage
    })
  })
  const body = await response.json()

  expect(response.status).toBe(200)
  expect(mocks.findByIdAndUpdate).toHaveBeenCalledWith(
    user._id,
    {
      'Fullname.firstname': 'Updated',
      'Fullname.lastname': 'User',
      profileImage: user.profileImage
    },
    {new: true, runValidators: true}
  )
  expect(body.user).toEqual({
    id: user._id,
    email: user.email,
    Fullname: user.Fullname,
    profileImage: user.profileImage
  })
  expect(body.user.password).toBeUndefined()
  expect(response.headers.get('set-cookie')).toContain('token=updated-token')
})

test('POST /api/auth/update accepts an uploaded image data URL', async () => {
  const profileImage = 'data:image/png;base64,iVBORw0KGgo='
  const user = {
    _id: 'user-456',
    email: 'photo@example.com',
    Fullname: {firstname: 'Photo', lastname: 'User'},
    profileImage
  }
  mocks.verify.mockReturnValue({id: user._id, email: user.email})
  mocks.sign.mockReturnValue('photo-token')
  mocks.findByIdAndUpdate.mockResolvedValue(user)

  const response = await request('/api/auth/update', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: 'token=valid-token'
    },
    body: JSON.stringify({profileImage})
  })

  expect(response.status).toBe(200)
  expect(mocks.findByIdAndUpdate).toHaveBeenCalledWith(
    user._id,
    {profileImage},
    {new: true, runValidators: true}
  )
})

test('POST /api/auth/update changes a password without requiring name fields', async () => {
  const user = {
    _id: 'user-password-only',
    email: 'person@example.com',
    Fullname: {firstname: 'Person', lastname: 'User'},
    profileImage: ''
  }
  mocks.verify.mockReturnValue({id: user._id, email: user.email})
  mocks.hash.mockResolvedValue('hashed-new-password')
  mocks.sign.mockReturnValue('password-updated-token')
  mocks.findByIdAndUpdate.mockResolvedValue(user)

  const response = await request('/api/auth/update', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: 'token=valid-token'
    },
    body: JSON.stringify({password: 'new-password-123'})
  })

  expect(response.status).toBe(200)
  expect(mocks.hash).toHaveBeenCalledWith('new-password-123', 10)
  expect(mocks.findByIdAndUpdate).toHaveBeenCalledWith(
    user._id,
    {password: 'hashed-new-password'},
    {new: true, runValidators: true}
  )
})

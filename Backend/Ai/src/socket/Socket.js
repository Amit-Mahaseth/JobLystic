import { Server } from 'socket.io'
import JWT from 'jsonwebtoken'
import Config from '../config/config.js'

const COOKIE_NAME = 'token'
let io

function getTokenFromCookieHeader(cookieHeader) {
  if (typeof cookieHeader !== 'string') return null

  let token = null
  for (const part of cookieHeader.split(';')) {
    const separatorIndex = part.indexOf('=')
    if (separatorIndex < 0 || part.slice(0, separatorIndex).trim() !== COOKIE_NAME) {
      continue
    }

    if (token !== null) return null
    try {
      token = decodeURIComponent(part.slice(separatorIndex + 1).trim())
    } catch {
      return null
    }
  }

  return token || null
}

export function getAuthenticatedSocketClaims(cookieHeader, isBearer = false) {
  const token = getTokenFromCookieHeader(cookieHeader)
  if (!token || !Config.JWT_SECRET) return null

  try {
    const claims = JWT.verify(
      token,
      Config.JWT_SECRET,
      isBearer ? { audience: 'joblystic-ai' } : undefined
    )
    if (!claims || typeof claims !== 'object' || typeof claims.id !== 'string' || !claims.id) {
      return null
    }
    if (isBearer && claims.tokenUse !== 'ai') return null

    return {
      userId: claims.id,
      expiresAt: typeof claims.exp === 'number' ? claims.exp * 1000 : null,
    }
  } catch {
    return null
  }
}

export function getUserRoom(userId) {
  if (typeof userId !== 'string' || !userId.trim()) {
    throw new TypeError('An authenticated user ID is required for a Socket.IO room')
  }
  return `user:${userId}`
}

export function authenticateSocket(socket, next) {
  const bearerToken = socket.handshake?.auth?.token
  const claims = typeof bearerToken === 'string'
    ? getAuthenticatedSocketClaims(`token=${encodeURIComponent(bearerToken)}`, true)
    : getAuthenticatedSocketClaims(socket.request.headers.cookie)
  if (!claims) {
    const error = new Error('Unauthorized')
    error.data = { code: 'AUTH_REQUIRED' }
    next(error)
    return
  }

  socket.data.userId = claims.userId
  socket.data.authExpiresAt = claims.expiresAt
  next()
}

function joinAuthenticatedUserRoom(socket) {
  socket.join(getUserRoom(socket.data.userId))
}

export const initializeSocket = (server) => {
  if (io) return io

  io = new Server(server, {
    cors: {
      origin: (process.env.FRONTEND_URL || (
        process.env.NODE_ENV === 'production'
          ? 'https://joblystic.onrender.com'
          : 'http://localhost:5173'
      )).replace(/\/+$/, ''),
      credentials: true,
    },
  })

  io.use(authenticateSocket)

  io.on('connection', (socket) => {
    joinAuthenticatedUserRoom(socket)

    let expirationTimer
    const disconnectWhenExpired = () => {
      const remaining = socket.data.authExpiresAt - Date.now()
      if (remaining <= 0) {
        socket.disconnect(true)
        return
      }
      expirationTimer = setTimeout(
        disconnectWhenExpired,
        Math.min(remaining, 2_147_483_647),
      )
    }

    if (socket.data.authExpiresAt) disconnectWhenExpired()
    socket.on('disconnect', () => clearTimeout(expirationTimer))
  })

  return io
}

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO has not been initialized')
  }

  return io
}

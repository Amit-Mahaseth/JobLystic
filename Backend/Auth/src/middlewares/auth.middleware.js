import JWT from 'jsonwebtoken'
import Config from '../config/config.js'
import { AI_ACCESS_TOKEN_AUDIENCE } from '../utils/aiAccessToken.js'

function unauthorized(res) {
  return res.status(401).json({
    msg: "Unauthorized"
  })
}

/**
 * Authentication middleware that verifies JWT from the `token` cookie.
 * Attaches decoded user claims to `req.user` upon successful verification.
 *
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @param {import('express').NextFunction} next - Express next middleware callback.
 * @returns {Promise<import('express').Response|void>} Proceeds to next handler or responds with 401 Unauthorized.
 */
export async function AuthMiddleware(req, res, next) {
  const token = req.cookies?.token
  if (!token) {
    return unauthorized(res)
  }

  let decoded
  try {
    decoded = JWT.verify(token, Config.JWT_SECRET)
  } catch {
    return unauthorized(res)
  }

  req.user = decoded
  next()
}

export async function AiAccessMiddleware(req, res, next) {
  const authorization = req.get('authorization')
  const match = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+(\S+)$/i)
    : null
  if (!match) return unauthorized(res)

  let decoded
  try {
    decoded = JWT.verify(match[1], Config.JWT_SECRET, {
      audience: AI_ACCESS_TOKEN_AUDIENCE
    })
  } catch {
    return unauthorized(res)
  }

  if (
    !decoded ||
    decoded.tokenUse !== 'ai' ||
    typeof decoded.id !== 'string' ||
    !decoded.id
  ) {
    return unauthorized(res)
  }

  req.user = decoded
  next()
}
import JWT from 'jsonwebtoken'
import Config from '../config/config.js'

export const AI_ACCESS_TOKEN_AUDIENCE = 'joblystic-ai'

export function CreateAiAccessToken(user) {
  return JWT.sign({
    id: String(user._id || user.id),
    email: user.email,
    Fullname: user.Fullname,
    profileImage: user.profileImage,
    tokenUse: 'ai'
  }, Config.JWT_SECRET, {
    audience: AI_ACCESS_TOKEN_AUDIENCE,
    expiresIn: '1d'
  })
}

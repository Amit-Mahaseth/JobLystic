import { getIO, getUserRoom } from '../socket/Socket.js'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isValidOperationId(operationId) {
  return typeof operationId === 'string' && UUID_PATTERN.test(operationId)
}

function emitToUser(userId, eventName, operationId, details = {}) {
  if (!isValidOperationId(operationId)) {
    throw new TypeError('A valid operation ID is required for processing events')
  }

  getIO()
    .to(getUserRoom(userId))
    .emit(eventName, { ...details, operationId })
}

export const emitProcessingProgress = (userId, operationId, message) => {
  if (typeof message !== 'string' || !message.trim()) {
    throw new TypeError('A processing progress message is required')
  }
  emitToUser(userId, 'processing:progress', operationId, { message })
}

export const emitProcessingCompleted = (userId, operationId) => {
  emitToUser(userId, 'processing:completed', operationId)
}

export const emitProcessingFailed = (userId, operationId, message) => {
  if (typeof message !== 'string' || !message.trim()) {
    throw new TypeError('A processing failure message is required')
  }
  emitToUser(userId, 'processing:failed', operationId, { message })
}
import assert from "node:assert/strict"
import { mock, test } from "node:test"

const emitted = []
const fakeIO = {
  to(room) {
    return {
      emit(eventName, payload) {
        emitted.push({ room, eventName, payload })
      },
    }
  },
}

mock.module("../src/socket/Socket.js", {
  exports: {
    getIO: () => fakeIO,
    getUserRoom: (userId) => `user:${userId}`,
  },
})

const {
  emitProcessingCompleted,
  emitProcessingFailed,
  emitProcessingProgress,
  isValidOperationId,
} = await import("../src/services/socket.service.js")

test("routes operation events only to the owner's room with the operation ID", () => {
  const firstOperationId = "30c42eaa-d4a0-4ee7-99c3-2b9f1024d220"
  const secondOperationId = "f4825d3c-4afe-42ab-a797-1163a531c0d0"
  assert.equal(isValidOperationId(firstOperationId), true)
  assert.equal(isValidOperationId("not-an-operation-id"), false)

  emitProcessingProgress("user-one", firstOperationId, "Generating report.")
  emitProcessingCompleted("user-two", secondOperationId)
  emitProcessingFailed("user-one", secondOperationId, "Analysis failed.")

  assert.deepEqual(emitted, [
    {
      room: "user:user-one",
      eventName: "processing:progress",
      payload: { message: "Generating report.", operationId: firstOperationId },
    },
    {
      room: "user:user-two",
      eventName: "processing:completed",
      payload: { operationId: secondOperationId },
    },
    {
      room: "user:user-one",
      eventName: "processing:failed",
      payload: { message: "Analysis failed.", operationId: secondOperationId },
    },
  ])
})

test("rejects invalid operation IDs and missing progress messages", () => {
  assert.throws(
    () => emitProcessingCompleted("user-one", "invalid"),
    /valid operation ID/,
  )
  assert.throws(
    () => emitProcessingProgress("user-one", "30c42eaa-d4a0-4ee7-99c3-2b9f1024d220", ""),
    /progress message/,
  )
})

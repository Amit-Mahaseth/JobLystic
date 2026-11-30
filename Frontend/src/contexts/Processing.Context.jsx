
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react'

import { useSocket } from './Socket.Context.jsx'

const ProcessingContext = createContext(null)

export function ProcessingProvider({ children }) {
  const { socket } = useSocket()

  const activeToken = useRef(null)
  const [operation, setOperation] = useState(null)

  const startProcessing = useCallback((title, message, metadata = {}) => {
    if (activeToken.current) return null

    const token = crypto.randomUUID()
    activeToken.current = token

    setOperation({
      token,
      operationId: token,
      title,
      message,
      progressMessage: '',
      kind: metadata.kind || 'resume-analysis',
      phase: metadata.phase || '',
      context: metadata.context || {},
      status: 'processing'
    })

    return token
  }, [])

  const hasActiveOperation = useCallback(
    () => activeToken.current !== null,
    []
  )

  const stopProcessing = useCallback((token) => {
    if (!token || activeToken.current !== token) return

    activeToken.current = null
    setOperation(null)
  }, [])

  const runWithProcessing = useCallback(
    async (title, message, task, metadata) => {
      const token = startProcessing(title, message, metadata)

      if (!token) return null

      try {
        return await task(token)
      } finally {
        stopProcessing(token)
      }
    },
    [startProcessing, stopProcessing]
  )

  // Backend Socket.IO events

useEffect(() => {
  const handleProgress = ({ operationId, message }) => {
    setOperation((previous) => {
      if (!previous || previous.operationId !== operationId) {
        return previous
      }

      return {
        ...previous,
        message,
        progressMessage: message
      }
    })
  }

  const handleCompleted = ({ operationId }) => {
    setOperation((previous) => {
      if (!previous || previous.operationId !== operationId) {
        return previous
      }

      return {
        ...previous,
        status: 'completed',
        message: 'Processing completed successfully!'
      }
    })
  }

  const handleFailed = ({ operationId, message }) => {
    setOperation((previous) => {
      if (!previous || previous.operationId !== operationId) {
        return previous
      }

      return {
        ...previous,
        status: 'failed',
        message: message || 'Something went wrong.'
      }
    })
  }

  socket.on('processing:progress', handleProgress)
  socket.on('processing:completed', handleCompleted)
  socket.on('processing:failed', handleFailed)

  return () => {
    socket.off('processing:progress', handleProgress)
    socket.off('processing:completed', handleCompleted)
    socket.off('processing:failed', handleFailed)
  }
}, [socket])

  return (
    <ProcessingContext.Provider
      value={{
        operation,
        isProcessing: Boolean(operation),
        hasActiveOperation,
        startProcessing,
        stopProcessing,
        runWithProcessing
      }}
    >
      {children}
    </ProcessingContext.Provider>
  )
}

// Context hooks intentionally share their provider module.
// eslint-disable-next-line react-refresh/only-export-components
export function useProcessing() {
  const context = useContext(ProcessingContext)

  if (!context) {
    throw new Error(
      'useProcessing must be used within ProcessingProvider'
    )
  }

  return context
}

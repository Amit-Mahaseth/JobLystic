import { createContext, useContext, useEffect, useState } from 'react'
import { socket } from '../socket/socket.js'
import { UseAuth } from '../Features/Auth/hook/UseAuth.js'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const { user, loading, aiToken } = UseAuth()
  const [isConnected, setIsConnected] = useState(socket.connected)
  const [connectionError, setConnectionError] = useState(null)

  useEffect(() => {
    const handleConnect = () => {
      setIsConnected(true)
      setConnectionError(null)
    }

    const handleDisconnect = () => setIsConnected(false)
    const handleConnectError = (error) => {
      setIsConnected(false)
      const requiresAuthentication = error.data?.code === 'AUTH_REQUIRED'
      setConnectionError(
        requiresAuthentication
          ? 'Sign in again to receive processing updates.'
          : error.message,
      )
      if (requiresAuthentication) socket.disconnect()
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('connect_error', handleConnectError)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off('connect_error', handleConnectError)
    }
  }, [])

  useEffect(() => {
    if (loading || !user?.id || !aiToken) {
      socket.disconnect()
      return undefined
    }

    socket.auth = { token: aiToken }
    const connectionTimer = window.setTimeout(() => socket.connect(), 0)
    return () => {
      window.clearTimeout(connectionTimer)
      socket.disconnect()
    }
  }, [loading, user?.id, aiToken])

  return (
    <SocketContext.Provider value={{ socket, isConnected, connectionError }}>
      {children}
    </SocketContext.Provider>
  )
}

// Context hooks intentionally share their provider module.
// eslint-disable-next-line react-refresh/only-export-components
export function useSocket() {
  const context = useContext(SocketContext)
  if (!context) throw new Error('useSocket must be used within SocketProvider')
  return context
}

import { useEffect, useState } from 'react'
import { GetAiSession, GetMe } from './services/auth.api.js'
import { AuthContext } from './Auth.Context.js'
import { SetAiAccessToken } from '../AiReports/Services/report.api.js'

const AI_TOKEN_STORAGE_KEY = 'joblystic.ai-access-token'

function readInitialAiToken() {
  const currentUrl = new URL(window.location.href)
  const oauthToken = new URLSearchParams(currentUrl.hash.slice(1)).get('ai_token')
  if (oauthToken) {
    window.history.replaceState(
      window.history.state,
      '',
      `${currentUrl.pathname}${currentUrl.search}`
    )
    return oauthToken
  }

  try {
    return window.sessionStorage.getItem(AI_TOKEN_STORAGE_KEY)
  } catch (error) {
    console.error('Could not restore the AI access token from this browser session:', error)
    return null
  }
}

const initialAiToken = readInitialAiToken()

/**
 * React Context Provider component managing authentication session restoration,
 * current user state, and session loading indicators.
 *
 * @param {Object} props
 * @param {import('react').ReactNode} props.children
 * @returns {import('react').JSX.Element}
 */
export const AuthProvider = ({ children }) => {
  const [user, setuser] = useState(null)
  const [loading, setloading] = useState(true)
  const [aiToken, setAiToken] = useState(initialAiToken)

  useEffect(() => {
    SetAiAccessToken(aiToken)
    try {
      if (aiToken) {
        window.sessionStorage.setItem(AI_TOKEN_STORAGE_KEY, aiToken)
      } else {
        window.sessionStorage.removeItem(AI_TOKEN_STORAGE_KEY)
      }
    } catch (error) {
      console.error('Could not persist the AI access token for this browser session:', error)
    }
  }, [aiToken])

  useEffect(() => {
    const restoreSession = async () => {
      if (initialAiToken) {
        try {
          const data = await GetAiSession(initialAiToken)
          setuser(data.user)
          setloading(false)
          return
        } catch (err) {
          if (err.response?.status !== 401) {
            console.error('Could not restore the AI session:', err)
          }
          setAiToken(null)
        }
      }

      try {
        const data = await GetMe()
        if (!data.aiAccessToken) {
          throw new Error('The Auth service did not issue an AI access token.')
        }
        setuser(data.user)
        setAiToken(data.aiAccessToken)
      } catch (err) {
        if (err.response?.status !== 401) {
          console.error('Could not restore auth session:', err)
        }
        setuser(null)
      } finally {
        setloading(false)
      }
    }

    restoreSession()
  }, [])

  return (
    <AuthContext.Provider value={{ user, setuser, loading, setloading, aiToken, setAiToken }}>
      {children}
    </AuthContext.Provider>
  )
}
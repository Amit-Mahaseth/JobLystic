import { useContext } from "react";
import { AuthContext } from '../Auth.Context.js'
import { Register, Login, Logout, UpdateProfile } from '../services/auth.api.js'

/**
 * Extracts error message from API response or falls back to default.
 *
 * @param {any} err - Error object.
 * @param {string} fallback - Default message.
 * @returns {string} Error message string.
 */
const getErrorMessage = (err, fallback) =>
  err.response?.data?.msg ||
  err.response?.data?.errors?.[0]?.msg ||
  err.message ||
  fallback

/**
 * Custom hook providing user authentication state, loading indicators, and sign-in/sign-out actions.
 *
 * @returns {{
 *   user: Object|null,
 *   loading: boolean,
 *   HandleLogin: function({ email: string, password: string }): Promise<{ success: boolean, message: string }>,
 *   HandleRegister: function({ Fullname: { firstname: string, lastname: string }, email: string, password: string }): Promise<{ success: boolean, message: string }>,
 *   HandleLogout: function(): Promise<{ success: boolean, message: string }>
 * }}
 */
export const UseAuth = () => {
  const context = useContext(AuthContext)
  const { user, setuser, loading, setloading, setAiToken } = context

  const HandleLogin = async ({ email, password }) => {
    setloading(true)
    try {
      const data = await Login({ email, password })
      if (!data.aiAccessToken) {
        throw new Error('The Auth service did not issue an AI access token.')
      }
      setuser(data.user)
      setAiToken(data.aiAccessToken)
      return { success: true, message: "login successfully" }
    } catch (err) {
      console.error("login failed:", err);
      return {
        success: false,
        message: getErrorMessage(err, "login failed"),
      };
    } finally {
      setloading(false)
    }
  }

  const HandleRegister = async ({ Fullname: { firstname, lastname }, email, password }) => {
    setloading(true)
    try {
      const data = await Register({ Fullname: { firstname, lastname }, email, password })
      if (!data.aiAccessToken) {
        throw new Error('The Auth service did not issue an AI access token.')
      }
      setuser(data.user)
      setAiToken(data.aiAccessToken)
      return {
        success: true,
        message: "register successfully"
      }
    } catch (err) {
      console.error("register failed:", err);
      return {
        success: false,
        message: getErrorMessage(err, "register failed"),
      };
    } finally {
      setloading(false)
    }
  }

  const HandleLogout = async () => {
    setloading(true)
    try {
      await Logout()
      setuser(null)
      setAiToken(null)
      return { success: true, message: "logout successfully" }
    } catch (err) {
      console.error("logout failed:", err);
      return {
        success: false,
        message: getErrorMessage(err, "logout failed"),
      };
    } finally {
      setloading(false)
    }
  }

  const HandleUpdateProfile = async (profile) => {
    try {
      const data = await UpdateProfile(profile)
      setuser(data.user)
      if (data.aiAccessToken) setAiToken(data.aiAccessToken)
      return { success: true, message: data.msg || 'Profile updated successfully' }
    } catch (err) {
      console.error('profile update failed:', err)
      return {
        success: false,
        message: getErrorMessage(err, 'Profile update failed'),
      }
    }
  }

  return {
    user,
    loading,
    HandleLogin,
    HandleRegister,
    HandleLogout,
    HandleUpdateProfile,
    aiToken: context.aiToken,
  }
}
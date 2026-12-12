import { useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../../../components/BrandLogo.jsx'
import { useTheme } from '../../../contexts/themeContext.js'
import ToggleTheme from '../../../components/ToggleTheme/ToggleTheme.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import {
  RequestPasswordReset,
  ResetPassword,
  VerifyPasswordResetOtp,
} from '../services/auth.api.js'
import '../styles/login.scss'
import '../../../styles/visual-system.scss'

const getErrorMessage = (error) =>
  error.response?.data?.msg ||
  error.response?.data?.errors?.[0]?.msg ||
  'Something went wrong. Please try again.'

function ForgotPassword() {
  const { theme } = useTheme()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const passwordsMatch = password.length > 0 && password === confirmPassword

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)

    try {
      if (step === 'email') {
        await RequestPasswordReset({ email })
        setStep('otp')
        setNotice('A six-digit reset code has been sent to your email.')
      } else if (step === 'otp') {
        await VerifyPasswordResetOtp({ email, otp })
        setStep('password')
        setNotice('Code verified. Choose a new password.')
      } else {
        if (password !== confirmPassword) {
          setError('The passwords do not match.')
          return
        }
        await ResetPassword({ email, otp, newpassword: password })
        setStep('complete')
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendCode = async () => {
    setError('')
    setNotice('')
    setSubmitting(true)
    try {
      await RequestPasswordReset({ email })
      setNotice('A new reset code has been sent to your email.')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const titles = {
    email: ['RESET YOUR PASSWORD', 'Forgot your password?', 'We’ll email you a code to verify your account.'],
    otp: ['CHECK YOUR EMAIL', 'Enter your reset code', `Enter the six-digit code sent to ${email}.`],
    password: ['ALMOST THERE', 'Choose a new password', 'Use at least six characters for your new password.'],
    complete: ['PASSWORD UPDATED', 'You’re all set', 'Your password has been changed. Sign in with your new password.'],
  }
  const [eyebrow, title, description] = titles[step]

  return (
    <main className="auth-page login-page" data-theme={theme}>
      <header className="auth-topbar">
        <Link className="auth-brand" to="/" aria-label="Joblystics home">
          <BrandLogo className="auth-brand__logo" alt="" />
        </Link>
        <ToggleTheme />
      </header>

      <div className="auth-layout">
        <aside className="auth-showcase" aria-label="Password recovery">
          <p className="auth-showcase__eyebrow">ACCOUNT RECOVERY</p>
          <h2>Get back to your career workspace.</h2>
          <p className="auth-showcase__description">
            Verify your email with a time-limited code, then set a new password.
          </p>
        </aside>

        <section className="auth-card" aria-labelledby="recovery-title">
          <div className="auth-heading">
            <p className="auth-eyebrow">{eyebrow}</p>
            <h1 id="recovery-title">{title}</h1>
            <p className="auth-description">{description}</p>
          </div>

          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}

          {step === 'complete' ? (
            <Link className="auth-submit auth-submit--link" to="/login">
              Return to sign in
            </Link>
          ) : (
            <form className="auth-form" onSubmit={handleSubmit}>
              {step === 'email' && (
                <label className="auth-field" htmlFor="recovery-email">
                  Email address
                  <input
                    autoComplete="email"
                    id="recovery-email"
                    name="email"
                    required
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
              )}

              {step === 'otp' && (
                <>
                  <label className="auth-field" htmlFor="recovery-otp">
                    Six-digit code
                    <input
                      autoComplete="one-time-code"
                      id="recovery-otp"
                      inputMode="numeric"
                      maxLength={6}
                      name="otp"
                      pattern="[0-9]{6}"
                      required
                      value={otp}
                      onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                  </label>
                  <button
                    className="auth-text-button auth-resend"
                    disabled={submitting}
                    onClick={handleResendCode}
                    type="button"
                  >
                    Send a new code
                  </button>
                </>
              )}

              {step === 'password' && (
                <>
                  <div className="auth-field">
                    <label htmlFor="new-password">New password</label>
                    <PasswordInput
                      autoComplete="new-password"
                      className={passwordsMatch ? 'is-match' : ''}
                      id="new-password"
                      minLength={6}
                      required
                      value={password}
                      visibilityLabel="new password"
                      onChange={(event) => {
                        setError('')
                        setPassword(event.target.value)
                      }}
                    />
                  </div>
                  <div className="auth-field">
                    <label htmlFor="confirm-new-password">Confirm new password</label>
                    <PasswordInput
                      aria-describedby={confirmPassword ? 'password-match-message' : undefined}
                      aria-invalid={confirmPassword.length > 0 && !passwordsMatch}
                      autoComplete="new-password"
                      className={confirmPassword ? (passwordsMatch ? 'is-match' : 'is-mismatch') : ''}
                      id="confirm-new-password"
                      minLength={6}
                      required
                      value={confirmPassword}
                      visibilityLabel="confirmation password"
                      onChange={(event) => {
                        setError('')
                        setConfirmPassword(event.target.value)
                      }}
                    />
                    {confirmPassword && (
                      <p
                        className={`auth-password-feedback ${passwordsMatch ? 'is-match' : 'is-mismatch'}`}
                        id="password-match-message"
                        role={passwordsMatch ? 'status' : 'alert'}
                      >
                        {passwordsMatch ? 'Passwords match.' : 'Passwords do not match.'}
                      </p>
                    )}
                  </div>
                </>
              )}

              <button className="auth-submit" disabled={submitting} type="submit">
                {submitting
                  ? 'Please wait...'
                  : step === 'email'
                    ? 'Send reset code'
                    : step === 'otp'
                      ? 'Verify code'
                      : 'Reset password'}
              </button>
            </form>
          )}

          {step !== 'complete' && (
            <p className="auth-switch">
              <Link to="/login">Back to sign in</Link>
            </p>
          )}
        </section>
      </div>
    </main>
  )
}

export default ForgotPassword

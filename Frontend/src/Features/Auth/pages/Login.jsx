import { Link, useLocation, useNavigate } from 'react-router-dom'
import BrandLogo from '../../../components/BrandLogo.jsx'
import '../styles/login.scss'
import { useState } from 'react'
import { UseAuth } from '../hook/UseAuth.js'
import { useTheme } from '../../../contexts/themeContext.js'
import ToggleTheme from '../../../components/ToggleTheme/ToggleTheme.jsx'
import '../../../styles/visual-system.scss'
import GoogleAuthButton from '../components/GoogleAuthButton.jsx'
import PasswordInput from '../components/PasswordInput.jsx'

/**
 * Login page component allowing users to sign in with email and password.
 *
 * @returns {import('react').JSX.Element}
 */
function Login() {
  const { loading, HandleLogin } = UseAuth()
  const { theme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const HandleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const result = await HandleLogin({ email, password })
    if (result.success) {
      const returnPath = location.state?.from?.startsWith('/dashboard#')
        ? location.state.from
        : '/dashboard'
      navigate(returnPath, {
        replace: true,
        state: location.state?.landingIntake,
      })
    } else {
      setError(result.message)
    }
  }

  return (
    <main className="auth-page login-page" data-theme={theme}>
      <header className="auth-topbar">
        <Link className="auth-brand" to="/" aria-label="Joblystics home">
          <BrandLogo className="auth-brand__logo" alt="" />
        </Link>
        <ToggleTheme />
      </header>

      <div className="auth-layout">
        <aside className="auth-showcase" aria-label="Joblystics career workspace">
          <p className="auth-showcase__eyebrow">AI CAREER INTELLIGENCE</p>
          <h2>Stop Guessing.<br /><span>Start Preparing.</span></h2>
          <p className="auth-showcase__description">
            Log back in to review your readiness, close skill gaps and keep your career plan moving.
          </p>
          <div className="auth-showcase__preview" aria-label="Example career report">
            <div className="auth-preview__heading">
              <span>EXAMPLE CAREER REPORT</span>
              <b>ATS-friendly</b>
            </div>
            <div className="auth-preview__cards">
              <article className="auth-preview__card auth-preview__score">
                <div className="auth-preview__ring" role="img" aria-label="Example readiness score 86 out of 100">
                  <strong>86</strong>
                </div>
                <div>
                  <strong>Overall readiness</strong>
                  <span>Advanced</span>
                </div>
              </article>
              <article className="auth-preview__card auth-preview__gap">
                <div>
                  <strong>Docker</strong>
                  <span>High</span>
                </div>
                <small>Current 35 / Required 80</small>
                <div className="auth-preview__meter"><i /></div>
              </article>
            </div>
            <article className="auth-preview__card auth-preview__question">
              <span>TECHNICAL Q1</span>
              <strong>How would you design a REST API for orders?</strong>
              <small>Interview preparation tailored to your skill gaps.</small>
            </article>
          </div>
        </aside>

        <section className="auth-card" aria-labelledby="login-title">
          <div className="auth-heading">
            <p className="auth-eyebrow">WELCOME BACK</p>
            <h1 id="login-title">Sign in to your account</h1>
            <p className="auth-description">
              Sign in to review your reports and career progress.
            </p>
          </div>

          <form className="auth-form" onSubmit={HandleSubmit}>
            {error && <p className="auth-error" role="alert">{error}</p>}
            {location.state?.notice && (
              <p className="auth-notice" role="status">{location.state.notice}</p>
            )}
            <label className="auth-field" htmlFor="login-email">
              Email address
              <input
                autoComplete="email"
                id="login-email"
                name="email"
                placeholder="you@example.com"
                required
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                }}
              />
            </label>

            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <PasswordInput
                autoComplete="current-password"
                id="login-password"
                name="password"
                placeholder="Enter your password"
                required
                value={password}
                onChange={(e) => { setPassword(e.target.value) }}
              />
            </div>

            <div className="auth-form__options">
              <label className="auth-checkbox">
                <input name="remember" type="checkbox" />
                <span>Remember me</span>
              </label>
              <Link className="auth-text-button" to="/forgot-password">
                Forgot password?
              </Link>
            </div>

            <button className="auth-submit" disabled={loading} type="submit">
              Sign in
            </button>
          </form>

          <div className="auth-divider"><span>or</span></div>
          <GoogleAuthButton />

          <p className="auth-switch">
            New to Joblystics? <Link to="/register" state={location.state}>Create an account</Link>
          </p>
        </section>
      </div>
    </main>
  )
}

export default Login

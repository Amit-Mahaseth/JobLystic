import { Link, useLocation, useNavigate } from 'react-router-dom'
import BrandLogo from '../../../components/BrandLogo.jsx'
import '../styles/register.scss'
import { UseAuth } from "../hook/UseAuth";
import { useState } from 'react';
import { useTheme } from '../../../contexts/themeContext.js'
import ToggleTheme from '../../../components/ToggleTheme/ToggleTheme.jsx'
import '../../../styles/visual-system.scss'
import GoogleAuthButton from '../components/GoogleAuthButton.jsx'
import PasswordInput from '../components/PasswordInput.jsx'

/**
 * Registration page component allowing new users to create an account.
 *
 * @returns {import('react').JSX.Element}
 */
function Register() {
  const { loading, HandleRegister } = UseAuth()
  const { theme } = useTheme()
  const [Email, setEmail] = useState("")
  const [Firstname, setFirstname] = useState('')
  const [Lastname, setLastname] = useState('')
  const [Password, setPassword] = useState('')
  const [error, setError] = useState('')

  const navigate = useNavigate();
  const location = useLocation()

  const HandleSubmit = async (e) => {
    e.preventDefault();

    try {
      const result = await HandleRegister({
        Fullname: {
          firstname: Firstname,
          lastname: Lastname,
        },
        email: Email,
        password: Password,
      });

      if (result?.success) {
        const returnPath = location.state?.from?.startsWith('/dashboard#')
          ? location.state.from
          : '/dashboard'
        navigate(returnPath, {
          replace: true,
          state: location.state?.landingIntake,
        })
      } else {
        setError(result?.message || 'Registration failed')
      }
    } catch (error) {
      console.error("Submit error:", error);
      setError('Registration failed. Please try again.')
    }
  };

  return (
    <main className="auth-page register-page" data-theme={theme}>
      <header className="auth-topbar">
        <Link className="auth-brand" to="/" aria-label="Joblystics home">
          <BrandLogo className="auth-brand__logo" alt="" />
        </Link>
        <ToggleTheme />
      </header>

      <div className="auth-layout">
        <aside className="auth-showcase" aria-label="Joblystics career workspace">
          <p className="auth-showcase__eyebrow">FREE TO START</p>
          <h2>Your Career Potential,<br /><span>Powered by AI.</span></h2>
          <p className="auth-showcase__description">
            Go from your resume to a focused career report with a clear picture of what to do next.
          </p>
          <ol className="auth-showcase__steps" aria-label="How Joblystics works">
            <li><span>1</span><div><strong>Upload your resume</strong><small>PDF format</small></div></li>
            <li><span>2</span><div><strong>Add a job description</strong><small>Choose your target role</small></div></li>
            <li><span>3</span><div><strong>Get AI-powered analysis</strong><small>See your role alignment</small></div></li>
            <li><span>4</span><div><strong>Review your career report</strong><small>Scores, skill gaps and questions</small></div></li>
          </ol>
        </aside>

        <section className="auth-card" aria-labelledby="register-title">
          <div className="auth-heading">
            <p className="auth-eyebrow">GET STARTED</p>
            <h1 id="register-title">Create your account</h1>
            <p className="auth-description">
              Set up your account and start planning what comes next.
            </p>
          </div>

          <form className="auth-form" onSubmit={HandleSubmit}>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <label className="auth-field" htmlFor="register-firstname">
              Full name
              <div className="register-input">
                <input
                  autoComplete="given-name"
                  id="register-firstname"
                  name="firstname"
                  placeholder="First name"
                  type="text"
                  value={Firstname}
                  onChange={(e) => setFirstname(e.target.value)}
                />
                <input
                  autoComplete="family-name"
                  id="register-lastname"
                  aria-label="Last name"
                  name="lastname"
                  placeholder="Last name"
                  type="text"
                  value={Lastname}
                  onChange={(e) => setLastname(e.target.value)}
                />
              </div>
            </label>

            <label className="auth-field" htmlFor="register-email">
              Email address
              <input
                autoComplete="email"
                id="register-email"
                name="email"
                placeholder="you@example.com"
                type="email"
                value={Email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <div className="auth-field">
              <label htmlFor="register-password">Password</label>
              <PasswordInput
                autoComplete="new-password"
                id="register-password"
                name="password"
                minLength={6}
                placeholder="Create a password"
                required
                value={Password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button className="auth-submit" disabled={loading} type="submit">
              Create Account
            </button>
          </form>

          <div className="auth-divider"><span>or</span></div>
          <GoogleAuthButton />

          <p className="auth-switch">
            Already have an account? <Link to="/login" state={location.state}>Sign in</Link>
          </p>
          <p className="auth-terms">
            By creating an account, you agree to our <a href="#terms">Terms</a> and{' '}
            <a href="#privacy">Privacy Policy</a>.
          </p>
        </section>
      </div>
    </main>
  )
}

export default Register

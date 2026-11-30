import { GetGoogleAuthUrl } from '../services/auth.api.js'

function GoogleAuthButton() {
  return (
    <a className="auth-google-button" href={GetGoogleAuthUrl()}>
      <span className="auth-google-button__mark" aria-hidden="true">G</span>
      Continue with Google
    </a>
  )
}

export default GoogleAuthButton

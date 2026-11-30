import { useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../../../components/BrandLogo.jsx'
import { useTheme } from '../../../contexts/themeContext.js'
import ToggleTheme from '../../../components/ToggleTheme/ToggleTheme.jsx'
import { UseAuth } from '../hook/UseAuth.js'
import '../styles/login.scss'
import '../../../styles/visual-system.scss'

function Profile() {
  const { user, loading, HandleUpdateProfile } = UseAuth()
  const { theme } = useTheme()
  const [firstname, setFirstname] = useState(() => user?.Fullname?.firstname || '')
  const [lastname, setLastname] = useState(() => user?.Fullname?.lastname || '')
  const [profileImage, setProfileImage] = useState(() => user?.profileImage || '')
  const [profileImageFailed, setProfileImageFailed] = useState(false)
  const [isProfileImageEditorOpen, setIsProfileImageEditorOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const result = await HandleUpdateProfile({
        Fullname: { firstname, lastname },
        profileImage,
        password,
      })
      if (result.success) {
        setPassword('')
        setIsProfileImageEditorOpen(false)
        setNotice('Your account details have been updated.')
      } else {
        setError(result.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const profileInitials = [firstname, lastname]
    .filter(Boolean)
    .map((name) => name[0])
    .join('')
    .toUpperCase() || 'U'

  if (loading && !user) {
    return (
      <main className="auth-page" data-theme={theme}>
        <p className="auth-loading" role="status">Loading your account...</p>
      </main>
    )
  }

  return (
    <main className="auth-page profile-page" data-theme={theme}>
      <header className="auth-topbar">
        <Link className="auth-brand" to="/" aria-label="Joblystics home">
          <BrandLogo className="auth-brand__logo" alt="" />
        </Link>
        <ToggleTheme />
      </header>

      <div className="auth-layout auth-layout--single">
        <section className="auth-card" aria-labelledby="profile-title">
          <div className="auth-heading">
            <p className="auth-eyebrow">ACCOUNT SETTINGS</p>
            <h1 id="profile-title">Your profile</h1>
            <p className="auth-description">Update your name, profile image, or password.</p>
          </div>

          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="profile-photo">
              <span className="profile-photo__avatar" aria-hidden="true">
                {profileImage && !profileImageFailed ? (
                  <img
                    src={profileImage}
                    alt=""
                    onError={() => setProfileImageFailed(true)}
                  />
                ) : (
                  <span>{profileInitials}</span>
                )}
              </span>
              <span className="profile-photo__details">
                <strong>Profile photo</strong>
                <small>Shown with your account details.</small>
                <button
                  aria-controls="profile-image-field"
                  aria-expanded={isProfileImageEditorOpen}
                  className="auth-text-button"
                  onClick={() => {
                    if (isProfileImageEditorOpen) {
                      setProfileImage(user?.profileImage || '')
                      setProfileImageFailed(false)
                    }
                    setIsProfileImageEditorOpen((isOpen) => !isOpen)
                  }}
                  type="button"
                >
                  {isProfileImageEditorOpen ? 'Cancel photo change' : 'Change photo'}
                </button>
              </span>
            </div>
            <div id="profile-image-field">
              {isProfileImageEditorOpen && (
                <label className="auth-field" htmlFor="profile-image">
                  New profile image URL
                  <input
                    autoComplete="url"
                    id="profile-image"
                    type="url"
                    value={profileImage}
                    onChange={(event) => {
                      setProfileImage(event.target.value)
                      setProfileImageFailed(false)
                    }}
                  />
                </label>
              )}
            </div>
            <label className="auth-field" htmlFor="profile-email">
              Email address
              <input id="profile-email" type="email" value={user?.email || ''} disabled />
            </label>
            <div className="profile-name-fields">
              <label className="auth-field" htmlFor="profile-firstname">
                First name
                <input
                  autoComplete="given-name"
                  id="profile-firstname"
                  required
                  value={firstname}
                  onChange={(event) => setFirstname(event.target.value)}
                />
              </label>
              <label className="auth-field" htmlFor="profile-lastname">
                Last name
                <input
                  autoComplete="family-name"
                  id="profile-lastname"
                  required
                  value={lastname}
                  onChange={(event) => setLastname(event.target.value)}
                />
              </label>
            </div>
            <label className="auth-field" htmlFor="profile-password">
              New password <span className="auth-field__hint">(leave blank to keep current)</span>
              <input
                autoComplete="new-password"
                id="profile-password"
                minLength={6}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <button className="auth-submit" disabled={saving} type="submit">
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </form>
          <p className="auth-switch"><Link to="/dashboard">Back to workspace</Link></p>
        </section>
      </div>
    </main>
  )
}

export default Profile

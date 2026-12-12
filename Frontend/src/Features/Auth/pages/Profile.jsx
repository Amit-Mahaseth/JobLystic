import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../../../components/BrandLogo.jsx'
import { useTheme } from '../../../contexts/themeContext.js'
import ToggleTheme from '../../../components/ToggleTheme/ToggleTheme.jsx'
import { UseAuth } from '../hook/UseAuth.js'
import '../styles/login.scss'
import '../../../styles/visual-system.scss'

const LEGACY_DEFAULT_PROFILE_IMAGE = 'https://www.vecteezy.com/free-vector/default-profile-picture'
const MAX_PROFILE_IMAGE_SIZE = 2 * 1024 * 1024

function ProfileForm({ user, theme, HandleUpdateProfile }) {
  const [firstname, setFirstname] = useState(() => user?.Fullname?.firstname || '')
  const [lastname, setLastname] = useState(() => user?.Fullname?.lastname || '')
  const [profileImage, setProfileImage] = useState(() => user?.profileImage || '')
  const [profileImageFailed, setProfileImageFailed] = useState(false)
  const [profileImageName, setProfileImageName] = useState('')
  const [isProfileImageEditorOpen, setIsProfileImageEditorOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const profileImageInputRef = useRef(null)

  const handleProfileImageChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    setError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP profile image.')
      event.target.value = ''
      return
    }
    if (file.size > MAX_PROFILE_IMAGE_SIZE) {
      setError('The profile image must be no larger than 2 MB.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setProfileImage(String(reader.result || ''))
      setProfileImageName(file.name)
      setProfileImageFailed(false)
    }
    reader.onerror = () => {
      setError('The selected profile image could not be read.')
    }
    reader.readAsDataURL(file)
  }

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

  const profileInitial = firstname?.[0] || lastname?.[0] || user?.email?.[0] || 'U'
  const hasRenderableProfileImage =
    profileImage
    && profileImage !== LEGACY_DEFAULT_PROFILE_IMAGE
    && !profileImageFailed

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
                {hasRenderableProfileImage ? (
                  <img
                    src={profileImage}
                    alt=""
                    onError={() => setProfileImageFailed(true)}
                  />
                ) : (
                  <span>{profileInitial.toUpperCase()}</span>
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
                      setProfileImageName('')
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
                <div className="profile-image-picker">
                  <input
                    accept="image/jpeg,image/png,image/webp"
                    className="profile-image-picker__input"
                    id="profile-image"
                    ref={profileImageInputRef}
                    type="file"
                    onChange={handleProfileImageChange}
                  />
                  <button
                    className="profile-image-picker__button"
                    type="button"
                    onClick={() => profileImageInputRef.current?.click()}
                  >
                    Choose from gallery
                  </button>
                  <span className="profile-image-picker__hint">
                    {profileImageName || 'JPG, PNG or WebP · max 2 MB'}
                  </span>
                </div>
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

function Profile() {
  const { user, loading, HandleUpdateProfile } = UseAuth()
  const { theme } = useTheme()

  if (loading && !user) {
    return (
      <main className="auth-page" data-theme={theme}>
        <p className="auth-loading" role="status">Loading your account...</p>
      </main>
    )
  }

  return (
    <ProfileForm
      key={user?.id || 'profile'}
      user={user}
      theme={theme}
      HandleUpdateProfile={HandleUpdateProfile}
    />
  )
}

export default Profile

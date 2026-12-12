import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../../../components/BrandLogo.jsx'
import { useTheme } from '../../../contexts/themeContext.js'
import ToggleTheme from '../../../components/ToggleTheme/ToggleTheme.jsx'
import { UseAuth } from '../hook/UseAuth.js'
import PasswordInput from '../components/PasswordInput.jsx'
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
  const [savingSection, setSavingSection] = useState('')
  const profileImageInputRef = useRef(null)

  const saveSection = async (section, changes, successMessage) => {
    setError('')
    setNotice('')
    setSavingSection(section)
    try {
      const result = await HandleUpdateProfile(changes)
      if (!result.success) {
        setError(result.message)
        return false
      }
      setNotice(successMessage)
      return true
    } finally {
      setSavingSection('')
    }
  }

  const handleNameSubmit = async (event) => {
    event.preventDefault()
    await saveSection(
      'name',
      { Fullname: { firstname, lastname } },
      'Your name has been updated.'
    )
  }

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

  const handlePhotoSubmit = async (event) => {
    event.preventDefault()
    if (!profileImageName) return

    const saved = await saveSection('photo', { profileImage }, 'Your profile photo has been updated.')
    if (saved) {
      setProfileImageName('')
      setIsProfileImageEditorOpen(false)
    }
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    const saved = await saveSection('password', { password }, 'Your password has been updated.')
    if (saved) setPassword('')
  }

  const cancelPhotoChange = () => {
    setProfileImage(user?.profileImage || '')
    setProfileImageFailed(false)
    setProfileImageName('')
    setIsProfileImageEditorOpen(false)
    if (profileImageInputRef.current) profileImageInputRef.current.value = ''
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

      <div className="auth-layout auth-layout--single profile-layout">
        <Link className="profile-back-button" to="/dashboard">
          <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
            <path d="M12.5 4.5 7 10l5.5 5.5M7.5 10h9" />
          </svg>
          Back to dashboard
        </Link>
        <section className="auth-card" aria-labelledby="profile-title">
          <div className="auth-heading">
            <p className="auth-eyebrow">ACCOUNT SETTINGS</p>
            <h1 id="profile-title">Your profile</h1>
            <p className="auth-description">Update your personal details, photo, and password separately.</p>
          </div>

          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}

          <div className="profile-sections">
            <section className="profile-section" aria-labelledby="profile-details-title">
              <div className="profile-section__heading">
                <h2 id="profile-details-title">Personal details</h2>
                <p>Update your name and account email.</p>
              </div>
              <form className="auth-form profile-section__form" onSubmit={handleNameSubmit}>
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
                <div className="profile-section__actions">
                  <button className="auth-submit" disabled={Boolean(savingSection)} type="submit">
                    {savingSection === 'name' ? 'Saving...' : 'Save details'}
                  </button>
                </div>
              </form>
            </section>

            <section className="profile-section" aria-labelledby="profile-photo-title">
              <div className="profile-section__heading">
                <h2 id="profile-photo-title">Profile photo</h2>
                <p>Shown with your account details.</p>
              </div>
              <form className="profile-photo-form" onSubmit={handlePhotoSubmit}>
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
                    <strong>Account avatar</strong>
                    <small>JPG, PNG or WebP · max 2 MB</small>
                    <button
                      aria-controls="profile-image-field"
                      aria-expanded={isProfileImageEditorOpen}
                      className="auth-text-button"
                      disabled={Boolean(savingSection)}
                      onClick={() => {
                        if (isProfileImageEditorOpen) {
                          cancelPhotoChange()
                        } else {
                          setIsProfileImageEditorOpen(true)
                        }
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
                        disabled={Boolean(savingSection)}
                        type="button"
                        onClick={() => profileImageInputRef.current?.click()}
                      >
                        Choose photo
                      </button>
                      <span className="profile-image-picker__hint">
                        {profileImageName || 'Choose a new image to preview it here.'}
                      </span>
                      <div className="profile-section__actions">
                        <button
                          className="auth-submit"
                          disabled={!profileImageName || Boolean(savingSection)}
                          type="submit"
                        >
                          {savingSection === 'photo' ? 'Saving...' : 'Save photo'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </form>
            </section>

            <section className="profile-section" aria-labelledby="profile-password-title">
              <div className="profile-section__heading">
                <h2 id="profile-password-title">Change password</h2>
                <p>Choose a new password with at least six characters.</p>
              </div>
              <form className="auth-form profile-section__form" onSubmit={handlePasswordSubmit}>
                <div className="auth-field">
                  <label htmlFor="profile-password">New password</label>
                  <PasswordInput
                    autoComplete="new-password"
                    id="profile-password"
                    minLength={6}
                    required
                    value={password}
                    visibilityLabel="new password"
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
                <div className="profile-section__actions">
                  <button className="auth-submit" disabled={Boolean(savingSection)} type="submit">
                    {savingSection === 'password' ? 'Saving...' : 'Update password'}
                  </button>
                </div>
              </form>
            </section>
          </div>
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

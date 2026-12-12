import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import BrandLogo from '../BrandLogo.jsx'
import ToggleTheme from '../ToggleTheme/ToggleTheme.jsx'
import { UseAuth } from '../../Features/Auth/hook/UseAuth.js'

const navigationGroups = [
  {
    label: '',
    items: [
      { id: 'landing', label: 'Home', icon: 'home', to: '/' },
      { id: 'overview', label: 'Overview', icon: 'overview', section: 'overview' },
    ],
  },
  {
    label: 'Features',
    items: [
      { id: 'assessment', label: 'Resume analysis', icon: 'assessment', section: 'new-assessment' },
      { id: 'projects', label: 'Project analysis', icon: 'projects', section: 'project-analyzer' },
      { id: 'resume', label: 'Resume builder', icon: 'resume', section: 'resume-studio' },
    ],
  },
  {
    label: 'Library',
    items: [
      { id: 'reports', label: 'All reports', icon: 'reports', to: '/interviewAllreport' },
      { id: 'library', label: 'AI library', icon: 'library', to: '/ai-library' },
    ],
  },
]

const referenceNavigationGroups = [
  {
    label: '',
    items: [
      { id: 'overview', label: 'Overview', icon: 'overview', section: 'overview' },
      { id: 'reports', label: 'All reports', icon: 'reports', to: '/interviewAllreport' },
      { id: 'library', label: 'AI library', icon: 'library', to: '/ai-library' },
      { id: 'projects', label: 'Project analysis', icon: 'projects', section: 'project-analyzer' },
    ],
  },
]

function NavigationIcon({ name }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9M9 21v-7h6v7" /></>,
    overview: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    assessment: <><path d="M12 5v14M5 12h14" /><circle cx="12" cy="12" r="9" /></>,
    resume: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8m-8 4h6" /></>,
    projects: <><path d="M4 19V5m0 14h16" /><path d="m7 15 3-4 3 2 5-6" /></>,
    reports: <><path d="M7 3h10v4H7zM5 7H4v14h16V7h-1" /><path d="M8 12h8m-8 4h8" /></>,
    library: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" /><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20" /></>,
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

function AccountAvatar({ user }) {
  const [imageFailed, setImageFailed] = useState(false)
  const initials = user.Fullname?.firstname?.[0] || user.email?.[0] || 'U'
  const legacyDefaultImage = 'https://www.vecteezy.com/free-vector/default-profile-picture'
  const hasProfileImage = user.profileImage
    && user.profileImage !== legacyDefaultImage
    && !imageFailed

  return (
    <span className="jl-sidebar__account-avatar" aria-hidden="true">
      {hasProfileImage
        ? <img src={user.profileImage} alt="" onError={() => setImageFailed(true)} />
        : initials}
    </span>
  )
}

export default function Sidebar({
  active = 'overview',
  menuContext,
  onLogout,
  logoutLoading = false,
  logoutError = '',
  referenceMode = false,
}) {
  const { pathname, hash } = useLocation()
  const { user } = UseAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuToggleRef = useRef(null)
  const availableGroups = referenceMode ? referenceNavigationGroups : navigationGroups
  const activeSection = pathname === '/' || pathname === '/dashboard'
    ? availableGroups.flatMap((group) => group.items)
      .find((item) => item.section && `#${item.section}` === hash)?.id || active
    : active

  useEffect(() => {
    if (!menuOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuToggleRef.current?.focus()
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  return (
    <aside className={`jl-sidebar${menuOpen ? ' is-menu-open' : ''}`} aria-label="Joblystics workspace navigation">
      <Link className="jl-sidebar__brand" to="/" aria-label="Joblystics workspace">
        <BrandLogo className="jl-sidebar__logo" alt="" />
      </Link>

      <div className="jl-sidebar__controls">
        <button
          ref={menuToggleRef}
          className="jl-sidebar__menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-controls="jl-primary-navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            {menuOpen ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      <nav className="jl-sidebar__navigation" id="jl-primary-navigation" aria-label="Main navigation">
        {availableGroups.map((group) => (
          <div className="jl-sidebar__group" key={group.label}>
            {group.label && <p>{group.label}</p>}
            {group.items.map((item) => {
              const isActive = activeSection === item.id
              const to = item.to || (pathname === '/' ? `#${item.section}` : `/dashboard#${item.section}`)

              return (
                <Link
                  className={`jl-sidebar__link${isActive ? ' is-active' : ''}`}
                  key={item.id}
                  to={to}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <NavigationIcon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </div>
        ))}

        {user && (
          <Link className="jl-sidebar__account" to="/profile" onClick={() => setMenuOpen(false)}>
            <AccountAvatar key={user.profileImage || 'account-avatar'} user={user} />
            <span className="jl-sidebar__account-copy">
              <strong>{user.Fullname?.firstname || 'Your account'}</strong>
              <small>{user.email}</small>
            </span>
          </Link>
        )}

        {(menuContext || onLogout) && (
          <div className="jl-sidebar__menu-footer">
            {menuContext && (
              <p className="jl-sidebar__menu-context">
                Workspace <span aria-hidden="true">/</span> <strong>{menuContext}</strong>
              </p>
            )}
            <div className="jl-sidebar__menu-actions">
              <ToggleTheme />
              {onLogout && (
                <button className="jl-sidebar__logout" type="button" onClick={onLogout} disabled={logoutLoading}>
                  {logoutLoading ? 'Signing out...' : 'Log out'}
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                </button>
              )}
            </div>
            {logoutError && <p className="jl-sidebar__menu-error" role="alert">{logoutError}</p>}
          </div>
        )}
      </nav>
    </aside>
  )
}

import ToggleTheme from '../ToggleTheme/ToggleTheme.jsx'

export default function Topbar({
  context = 'Overview',
  contextPrefix = 'Workspace',
  actions,
  onLogout,
  logoutLoading = false,
}) {
  return (
    <header className="jl-topbar">
      <div className="jl-topbar__context">
        <span>{contextPrefix}</span>
        <span aria-hidden="true">/</span>
        <strong>{context}</strong>
      </div>
      <div className="jl-topbar__actions">
        {actions}
        <ToggleTheme />
        {onLogout && (
          <button className="jl-topbar__logout" type="button" onClick={onLogout} disabled={logoutLoading}>
            {logoutLoading ? 'Signing out...' : 'Log out'}
            <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </header>
  )
}

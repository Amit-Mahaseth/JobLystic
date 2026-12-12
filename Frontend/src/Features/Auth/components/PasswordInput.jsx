import { useState } from 'react'

function PasswordInput({ id, visibilityLabel = 'password', className = '', ...inputProps }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="auth-password-field">
      <input
        {...inputProps}
        className={`auth-password-input ${className}`.trim()}
        id={id}
        type={visible ? 'text' : 'password'}
      />
      <button
        aria-label={`${visible ? 'Hide' : 'Show'} ${visibilityLabel}`}
        aria-pressed={visible}
        className="auth-password-toggle"
        onClick={() => setVisible((isVisible) => !isVisible)}
        type="button"
      >
        <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
          {visible ? (
            <>
              <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
              <path d="M9.9 5.2A10.7 10.7 0 0112 5c6.4 0 10 7 10 7a15.7 15.7 0 01-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.7 10.7 0 004.1-.8" />
            </>
          ) : (
            <>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </div>
  )
}

export default PasswordInput

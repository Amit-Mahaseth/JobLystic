import { Navigate } from "react-router-dom";
import { UseAuth } from "../hook/UseAuth";
import BrandLogo from '../../../components/BrandLogo.jsx'

/**
 * Route protector component that checks authentication state.
 * Displays loading indicator during session verification and redirects unauthenticated users to `/login`.
 *
 * @param {Object} props
 * @param {import('react').ReactNode} props.children - Child components to render when authenticated.
 * @returns {import('react').JSX.Element} Protected children, loading view, or redirect.
 */
const Protector = ({ children }) => {
  const { loading, user } = UseAuth()

  if (loading) {
    return (
      <main className="protector-loading" role="status" aria-live="polite">
        <BrandLogo className="protector-loading__logo" alt="Joblystics" />
        <span className="global-processing__spinner" aria-hidden="true" />
        <p>Checking your account...</p>
      </main>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return children
}

export default Protector
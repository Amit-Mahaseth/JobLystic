/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense, useEffect } from 'react'
import { createBrowserRouter, Outlet, useLocation } from 'react-router-dom'
import Protector from '../Features/Auth/components/Protector.jsx'

const Dashboard = lazy(() => import('../pages/Dashboard/Home.jsx'))
const Login = lazy(() => import('../Features/Auth/pages/Login.jsx'))
const Register = lazy(() => import('../Features/Auth/pages/Register.jsx'))
const ForgotPassword = lazy(() => import('../Features/Auth/pages/ForgotPassword.jsx'))
const Profile = lazy(() => import('../Features/Auth/pages/Profile.jsx'))
const InterviewReport = lazy(() => import('../Features/AiReports/pages/InterviewReport.jsx'))
const AllReports = lazy(() => import('../Features/AiReports/pages/AllReports.jsx'))
const AiLibrary = lazy(() => import('../Features/AiReports/pages/AiLibrary.jsx'))
const ProjectAnalysisDetail = lazy(() => import('../Features/AiReports/pages/ProjectAnalysisDetail.jsx'))
const Landing = lazy(() => import('../pages/Landing.jsx'))
const AuthenticatedProviders = lazy(() => import('../components/AuthenticatedProviders.jsx'))

function RouteLoadingFallback() {
  return (
    <div role="status" aria-live="polite" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      Loading...
    </div>
  )
}

function withSuspense(element) {
  return <Suspense fallback={<RouteLoadingFallback />}>{element}</Suspense>
}

function withAuthenticatedProviders(element) {
  return withSuspense(
    <AuthenticatedProviders>
      <Protector>{element}</Protector>
    </AuthenticatedProviders>
  )
}

function DocumentMetadata() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    const titles = {
      '/': 'Joblystics - AI Career Intelligence',
      '/dashboard': 'Dashboard | Joblystics',
      '/login': 'Sign In | Joblystics',
      '/register': 'Create Account | Joblystics',
      '/forgot-password': 'Reset Password | Joblystics',
      '/profile': 'Profile | Joblystics',
      '/interviewAllreport': 'All Reports | Joblystics',
      '/ai-library': 'AI Library | Joblystics',
      '/interview-report': 'Interview Report | Joblystics',
    }
    document.title = Object.entries(titles).find(([path]) =>
      pathname === path || (path !== '/' && pathname.startsWith(path))
    )?.[1] || 'Joblystics'
  }, [pathname])

  useEffect(() => {
    if (hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname, hash])

  return <Outlet />
}

/**
 * Application browser router definition mapping public and protected routes to page components.
 */
export const appRouter = createBrowserRouter([
  {
    element: <DocumentMetadata />,
    children: [
      {
        path: '/',
        element: withSuspense(<Landing />),
      },
      {
        path: '/dashboard',
        element: withAuthenticatedProviders(<Dashboard />),
      },
      {
        path: '/login',
        element: withSuspense(<Login />),
      },
      {
        path: '/register',
        element: withSuspense(<Register />),
      },
      {
        path: '/forgot-password',
        element: withSuspense(<ForgotPassword />),
      },
      {
        path: '/profile',
        element: withAuthenticatedProviders(<Profile />),
      },
      {
        path: '/interviewAllreport',
        element: withAuthenticatedProviders(<AllReports />),
      },
      {
        path: '/ai-library',
        element: withAuthenticatedProviders(<AiLibrary />),
      },
      {
        path: '/ai-library/projects/:projectId',
        element: withAuthenticatedProviders(<ProjectAnalysisDetail />),
      },
      {
        path: '/interview-report',
        element: withAuthenticatedProviders(<InterviewReport />),
      },
      {
        path: '/interview-report/:section',
        element: withAuthenticatedProviders(<InterviewReport />),
      },
      {
        path: '/interview-report/:section/:item',
        element: withAuthenticatedProviders(<InterviewReport />),
      },
      {
        path: '/interview-report/report/:reportId',
        element: withAuthenticatedProviders(<InterviewReport />),
      },
      {
        path: '/interview-report/report/:reportId/:section',
        element: withAuthenticatedProviders(<InterviewReport />),
      },
      {
        path: '/interview-report/report/:reportId/:section/:item',
        element: withAuthenticatedProviders(<InterviewReport />),
      },
    ],
  },
])
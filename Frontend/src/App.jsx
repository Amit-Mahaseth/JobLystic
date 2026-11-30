import { AuthProvider } from './Features/Auth/auth.context.jsx'
import { appRouter } from './routes/app.routes.jsx'
import { RouterProvider } from 'react-router-dom'
import { ThemeProvider } from './components/ToggleTheme/ToggleTheme.jsx'

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RouterProvider router={appRouter} />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
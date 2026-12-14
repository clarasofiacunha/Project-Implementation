import { useEffect, useState } from 'react'
import { AuthProvider } from './auth/AuthContext.jsx'
import ProtectedRoute from './auth/ProtectedRoute.jsx'
import PrivateLayout from './components/PrivateLayout.jsx'
import { legacyRoutes, routes } from './routes.js'
import LoginPage from './pages/LoginPage/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage/NotFoundPage.jsx'

function Routes() {
  const [path, setPath] = useState(() => location.pathname.replace(/\/$/, '') || '/')

  useEffect(() => {
    function syncPath() { setPath(location.pathname.replace(/\/$/, '') || '/') }
    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  if (legacyRoutes[path]) {
    location.replace(`${legacyRoutes[path]}${location.search}${location.hash}`)
    return null
  }
  if (path === '/login') return <LoginPage />
  const detail = path.match(/^\/requests\/([1-9]\d*)$/)
  const page = detail ? routes['/requests'] : routes[path]
  if (!page) return <NotFoundPage />
  return <ProtectedRoute path={path} page={page}><PrivateLayout path={path} page={page} requestId={detail?.[1]} /></ProtectedRoute>
}

export default function App() { return <AuthProvider><Routes /></AuthProvider> }

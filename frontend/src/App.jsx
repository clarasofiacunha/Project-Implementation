import { AuthProvider } from './auth/AuthContext.jsx'
import ProtectedRoute from './auth/ProtectedRoute.jsx'
import PrivateLayout from './components/PrivateLayout.jsx'
import { routes } from './routes.js'
import LoginPage from './pages/LoginPage/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage/NotFoundPage.jsx'

function Routes() {
  const path = location.pathname.replace(/\/$/, '') || '/'
  if (path === '/login') return <LoginPage />
  const page = routes[path]
  if (!page) return <NotFoundPage />
  return <ProtectedRoute path={path} page={page}><PrivateLayout path={path} page={page} /></ProtectedRoute>
}

export default function App() { return <AuthProvider><Routes /></AuthProvider> }

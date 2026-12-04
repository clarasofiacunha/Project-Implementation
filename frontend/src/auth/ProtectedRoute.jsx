import { useAuth } from './AuthContext.jsx'

export default function ProtectedRoute({ path, page, children }) {
  const { user } = useAuth()
  if (!user) {
    window.location.replace(`/login?next=${encodeURIComponent(path)}`)
    return null
  }
  if (!page.profiles.includes(user.perfil)) {
    window.location.replace('/?acesso=negado')
    return null
  }
  return children
}

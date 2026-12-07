import { useEffect } from 'react'
import { useAuth } from './AuthContext.jsx'

export default function ProtectedRoute({ path, page, children }) {
  const { user } = useAuth()

  useEffect(() => {
    if (!user) {
      window.location.replace(`/login?next=${encodeURIComponent(path)}`)
      return
    }

    if (!page.profiles.includes(user.perfil)) {
      window.location.replace('/?access=denied')
    }
  }, [user, path, page])

  if (!user || !page.profiles.includes(user.perfil)) {
    return null
  }

  return children
}

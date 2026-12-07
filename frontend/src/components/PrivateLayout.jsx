import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { labels, mainNavPaths, roleNavPaths, routeIcons, routes } from '../routes.js'
import LogoMark from './LogoMark.jsx'
import HelpPage from '../pages/HelpPage/HelpPage.jsx'
import NewRequestPage from '../pages/NewRequestPage/NewRequestPage.jsx'
import OverviewPage from '../pages/OverviewPage/OverviewPage.jsx'
import ProfilePage from '../pages/ProfilePage/ProfilePage.jsx'

function PageContent({ path, page, user }) {
  if (path === '/new-request') return <NewRequestPage />
  if (path === '/profile') return <ProfilePage user={user} />
  if (path === '/help') return <HelpPage />
  return <OverviewPage path={path} page={page} user={user} />
}

export default function PrivateLayout({ path, page }) {
  const { user, logout } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navRef = useRef(null)
  const roleLinks = roleNavPaths.filter(href => routes[href].profiles.includes(user.perfil))

  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector('[aria-current="page"]')
    if (active && nav.scrollWidth > nav.clientWidth) {
      nav.scrollTo({ left: active.offsetLeft - (nav.clientWidth - active.clientWidth) / 2 })
    }
  }, [path])

  async function signOut() {
    setBusy(true); setError('')
    try { await logout(); location.replace('/login') }
    catch (reason) { setError(reason.message); setBusy(false) }
  }
  return (
    <div className="app-shell">
      <header className="site-header"><a className="logo-link" href="/" aria-label="Go to home"><LogoMark /></a><span className="header-location">Workspace <span aria-hidden="true">/</span> {page.title}</span><div className="account"><span className="avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span><div className="account-text"><strong>{user.nome}</strong><span>{labels[user.perfil]}</span></div><button className="logout-button" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button></div></header>
      <main className="content">
        {new URLSearchParams(location.search).has('access') && <p className="notice" role="alert">You do not have permission to access that page.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="page-heading"><span className="section-label">{path === '/' ? 'OVERVIEW' : page.title.toUpperCase()}</span><h1>{path === '/' ? `Hello, ${user.nome.split(' ')[0]}.` : page.title}</h1><p>{path === '/' ? 'Welcome to the software request platform.' : path === '/new-request' ? 'Get ready to request a software installation or activation.' : path === '/profile' ? 'View the information linked to your account.' : path === '/help' ? 'Find quick answers about using the platform.' : 'This area is ready for future features.'}</p></div>
        {roleLinks.length > 0 && <nav className="role-nav" aria-label="Areas by role"><span>Other areas</span>{roleLinks.map(href => <a href={href} key={href} aria-current={path === href ? 'page' : undefined}>{routes[href].title}</a>)}</nav>}
        <PageContent path={path} page={page} user={user} />
      </main>
      <nav ref={navRef} className="nav-dock" aria-label="Main navigation">{mainNavPaths.map(href => <a href={href} key={href} aria-current={path === href ? 'page' : undefined}><span className="dock-icon" aria-hidden="true">{routeIcons[href]}</span><span>{routes[href].title}</span></a>)}</nav>
    </div>
  )
}

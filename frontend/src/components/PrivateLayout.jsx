import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { labels, mainNavPaths, roleNavPaths, routes } from '../routes.js'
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
      <header className="site-header">
        <div className="header-top">
          <a className="logo-link" href="/" aria-label="Home" aria-current={path === '/' ? 'page' : undefined}><LogoMark /></a>
          <nav ref={navRef} className="top-nav" aria-label="Main navigation">{mainNavPaths.map(href => <a href={href} key={href} aria-current={path === href ? 'page' : undefined}>{routes[href].title}</a>)}</nav>
          <div className="account">
            <button className="logout-button" onClick={signOut} disabled={busy} aria-label={busy ? 'Signing out…' : 'Sign out'} title="Sign out">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="m16 17 5-5-5-5M21 12H9" />
              </svg>
            </button>
            <a className="account-profile" href="/profile" aria-label="My profile">
              <span className="avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span>
              <span className="account-text"><strong>{user.nome}</strong><span>{labels[user.perfil]}</span></span>
            </a>
          </div>
        </div>
      </header>
      <main className="content">
        {new URLSearchParams(location.search).has('access') && <p className="notice" role="alert">You do not have permission to access that page.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="page-heading"><span className="section-label">{path === '/' ? 'OVERVIEW' : page.title.toUpperCase()}</span><h1>{path === '/' ? `Hello, ${user.nome.split(' ')[0]}.` : page.title}</h1><p>{path === '/' ? 'Welcome to the software request platform.' : path === '/new-request' ? 'Get ready to request a software installation or activation.' : path === '/profile' ? 'View the information linked to your account.' : path === '/help' ? 'Find quick answers about using the platform.' : 'This area is ready for future features.'}</p></div>
        {roleLinks.length > 0 && <nav className="role-nav" aria-label="Areas by role"><span>Other areas</span>{roleLinks.map(href => <a href={href} key={href} aria-current={path === href ? 'page' : undefined}>{routes[href].title}</a>)}</nav>}
        <PageContent path={path} page={page} user={user} />
      </main>
      <footer className="site-footer">
        <span>SIPIAS · Internal software request platform</span>
        <a href="/help" aria-current={path === '/help' ? 'page' : undefined}>Help</a>
      </footer>
    </div>
  )
}

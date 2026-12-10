import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { labels, mainNavPaths, roleNavPaths, routes } from '../routes.js'
import LogoMark from './LogoMark.jsx'
import HelpPage from '../pages/HelpPage/HelpPage.jsx'
import NewRequestPage from '../pages/NewRequestPage/NewRequestPage.jsx'
import OverviewPage from '../pages/OverviewPage/OverviewPage.jsx'
import ProfilePage from '../pages/ProfilePage/ProfilePage.jsx'
import RequestsPage from '../pages/RequestsPage/RequestsPage.jsx'

function PageContent({ path, page, user }) {
  if (path === '/requests') return <RequestsPage />
  if (path === '/new-request') return <NewRequestPage />
  if (path === '/profile') return <ProfilePage user={user} />
  if (path === '/help') return <HelpPage />
  return <OverviewPage path={path} page={page} user={user} />
}

export default function PrivateLayout({ path, page }) {
  const { user, logout } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const navRef = useRef(null)
  const menuRef = useRef(null)
  const menuButtonRef = useRef(null)
  const roleLinks = roleNavPaths.filter(href => routes[href].profiles.includes(user.perfil))

  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector('[aria-current="page"]')
    if (active && nav.scrollWidth > nav.clientWidth) {
      nav.scrollTo({ left: active.offsetLeft - (nav.clientWidth - active.clientWidth) / 2 })
    }
  }, [path])

  useEffect(() => {
    if (!menuOpen) return undefined
    function dismiss(event) {
      if (event.type === 'keydown' && event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      } else if (event.type === 'pointerdown' && !menuRef.current?.contains(event.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
    }
  }, [menuOpen])

  async function signOut() {
    setMenuOpen(false)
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
            <div className="account-menu" ref={menuRef}>
              <button ref={menuButtonRef} className="account-profile" type="button" aria-label="Account menu" aria-expanded={menuOpen} aria-controls={menuOpen ? 'account-dropdown' : undefined} onClick={() => setMenuOpen(open => !open)}>
                <span className="avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span>
                <span className="account-text"><strong>{user.nome}</strong><span>{labels[user.perfil]}</span></span>
                <svg className={`account-chevron${menuOpen ? ' open' : ''}`} aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m4 6 4 4 4-4" /></svg>
              </button>
              {menuOpen && <nav id="account-dropdown" className="account-dropdown" aria-label="Account">
                <a href="/profile" aria-current={path === '/profile' ? 'page' : undefined}>{routes['/profile'].title}</a>
                {roleLinks.map(href => <a href={href} key={href} aria-current={path === href ? 'page' : undefined}>{routes[href].title}</a>)}
                <button type="button" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>
              </nav>}
            </div>
          </div>
        </div>
      </header>
      <main className="content">
        {new URLSearchParams(location.search).has('access') && <p className="notice" role="alert">You do not have permission to access that page.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="page-heading">{path !== '/requests' && path !== '/new-request' && <span className="section-label">{path === '/' ? 'OVERVIEW' : page.title.toUpperCase()}</span>}<h1>{path === '/' ? `Hello, ${user.nome.split(' ')[0]}.` : page.title}</h1>{path !== '/requests' && path !== '/new-request' && <p>{path === '/' ? 'Welcome to the software request platform.' : path === '/profile' ? 'View the information linked to your account.' : path === '/help' ? 'Find quick answers about using the platform.' : 'This area is ready for future features.'}</p>}</div>
        <PageContent path={path} page={page} user={user} />
      </main>
      <footer className="site-footer">
        <span>SIPIAS · Internal software request platform</span>
        <a href="/help" aria-current={path === '/help' ? 'page' : undefined}>Help</a>
      </footer>
    </div>
  )
}

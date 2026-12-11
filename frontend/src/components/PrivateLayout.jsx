import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { labels, mainNavPaths, roleNavPaths, routes } from '../routes.js'
import LogoMark from './LogoMark.jsx'
import HelpPage from '../pages/HelpPage/HelpPage.jsx'
import NewRequestPage from '../pages/NewRequestPage/NewRequestPage.jsx'
import OverviewPage from '../pages/OverviewPage/OverviewPage.jsx'
import ProfilePage from '../pages/ProfilePage/ProfilePage.jsx'
import RequestsPage from '../pages/RequestsPage/RequestsPage.jsx'
import GestaoUtilizadores from '../pages/GestaoUtilizadores/GestaoUtilizadores.jsx'
import ChangePasswordPage from '../pages/ChangePasswordPage/ChangePasswordPage.jsx'
import RequestStatePage from '../pages/RequestStatePage/RequestStatePage.jsx'

function PageContent({ path, page, user, requestId, isStateUpdate }) {
  if (path === '/new-request') return <NewRequestPage />
  if (isStateUpdate) return <RequestStatePage id={requestId} />
  if (path === '/requests' || requestId) return <RequestsPage id={requestId} />
  if (path === '/profile') return <ProfilePage user={user} />
  if (path === '/help') return <HelpPage />
  if (path === '/users') return <GestaoUtilizadores />
  if (path === '/change-password') return <ChangePasswordPage />
  return <OverviewPage path={path} page={page} user={user} />
}

export default function PrivateLayout({ path, page, requestId, isStateUpdate }) {
  const { user, logout } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const navRef = useRef(null)
  const menuRef = useRef(null)
  const menuButtonRef = useRef(null)
  const mainLinks = mainNavPaths.filter(href => routes[href].profiles.includes(user.perfil))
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
          <a className="logo-link" href="/" aria-label="Início" aria-current={path === '/' ? 'page' : undefined}><LogoMark /></a>
          <nav ref={navRef} className="top-nav" aria-label="Navegação principal">{mainLinks.map(href => <a href={href} key={href} aria-current={path === href || (requestId && href === '/requests') ? 'page' : undefined}>{routes[href].title}</a>)}</nav>
          <div className="account">
            <div className="account-menu" ref={menuRef}>
              <button ref={menuButtonRef} className="account-profile" type="button" aria-label="Menu da conta" aria-expanded={menuOpen} aria-controls={menuOpen ? 'account-dropdown' : undefined} onClick={() => setMenuOpen(open => !open)}>
                <span className="avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span>
                <span className="account-text"><strong>{user.nome}</strong><span>{labels[user.perfil]}</span></span>
                <svg className={`account-chevron${menuOpen ? ' open' : ''}`} aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m4 6 4 4 4-4" /></svg>
              </button>
              {menuOpen && <nav id="account-dropdown" className="account-dropdown" aria-label="Conta">
                <a href="/profile" aria-current={path === '/profile' ? 'page' : undefined}>{routes['/profile'].title}</a>
                <a href="/change-password" aria-current={path === '/change-password' ? 'page' : undefined}>{routes['/change-password'].title}</a>
                {roleLinks.map(href => <a href={href} key={href} aria-current={path === href ? 'page' : undefined}>{routes[href].title}</a>)}
                <button type="button" onClick={signOut} disabled={busy}>{busy ? 'A terminar sessão…' : 'Terminar sessão'}</button>
              </nav>}
            </div>
          </div>
        </div>
      </header>
      <main className="content">
        {new URLSearchParams(location.search).has('access') && <p className="notice" role="alert">Não tem permissão para aceder a esta página.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="page-heading">{isStateUpdate ? <span className="section-label">EQUIPA TÉCNICA</span> : path !== '/requests' && path !== '/new-request' && !requestId && <span className="section-label">{path === '/' ? 'VISÃO GERAL' : page.title.toUpperCase()}</span>}<h1>{isStateUpdate ? `Atualizar pedido #${requestId}` : path === '/' ? `Olá, ${user.nome.split(' ')[0]}.` : requestId ? `Pedido #${requestId}` : page.title}</h1>{isStateUpdate ? <p>Consulte o pedido e atualize o seu estado e urgência.</p> : path !== '/requests' && path !== '/new-request' && !requestId && <p>{path === '/' ? 'Bem-vindo à plataforma de pedidos de software.' : path === '/profile' ? 'Consulte as informações associadas à sua conta.' : path === '/help' ? 'Encontre respostas rápidas sobre a plataforma.' : path === '/users' ? 'Consulte, crie, ative ou desative contas e reponha palavras-passe dos utilizadores da plataforma.' : path === '/change-password' ? 'Escolha uma palavra-passe que só você conheça.' : 'Esta área está preparada para futuras funcionalidades.'}</p>}</div>
        <PageContent path={path} page={page} user={user} requestId={requestId} isStateUpdate={isStateUpdate} />
      </main>
      <footer className="site-footer">
        <span>SIPIAS · Plataforma interna de pedidos de software</span>
        <a href="/help" aria-current={path === '/help' ? 'page' : undefined}>Ajuda</a>
      </footer>
    </div>
  )
}

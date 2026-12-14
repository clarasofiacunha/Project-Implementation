import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { legacyRoutes, routes } from '../../routes.js'
import LogoMark from '../../components/LogoMark.jsx'

export default function LoginPage() {
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [errorLeaving, setErrorLeaving] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) window.location.replace('/')
  }, [user])

  useEffect(() => {
    if (!error) return undefined

    const leaveTimer = window.setTimeout(() => setErrorLeaving(true), 3600)
    const closeTimer = window.setTimeout(() => {
      setError('')
      setErrorLeaving(false)
    }, 4000)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(closeTimer)
    }
  }, [error])

  function showError(message) {
    setErrorLeaving(false)
    setError(message)
  }

  async function submit(event) {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      showError('Introduza o seu endereço de e-mail e a sua palavra-passe.')
      return
    }

    setBusy(true)

    try {
      await login(email.trim(), password)

      const next = new URLSearchParams(location.search).get('next')
      const destination = Object.hasOwn(legacyRoutes, next)
        ? legacyRoutes[next]
        : next

      location.replace(
        destination && Object.hasOwn(routes, destination)
          ? destination
          : '/'
      )
    } catch (reason) {
      showError(reason.message || 'Não foi possível iniciar sessão. Tente novamente.')
      setBusy(false)
    }
  }

  if (user) return null

  return (
    <div className="login-page">
      <main className="login-main">
        <div className="login-panel">
          <section className="login-form-area" aria-labelledby="login-title">
            <a className="logo-link" href="/login" aria-label="Página de início de sessão">
              <LogoMark />
            </a>

            <div className="login-copy">
              <span className="section-label">ÁREA DE UTILIZADOR</span>
              <h1 id="login-title">Bem-vindo/a<br />novamente.</h1>
              <p>Inicie sessão na sua conta para acompanhar os pedidos de software.</p>
            </div>

            <form onSubmit={submit}>
              <label htmlFor="email">Endereço de e-mail</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                maxLength="255"
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="nome@empresa.com"
              />

              <label htmlFor="password">Palavra-passe</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="A sua palavra-passe"
              />

              <button className="primary-button" disabled={busy}>
                {busy ? 'A iniciar sessão…' : <>Iniciar sessão <span aria-hidden="true">→</span></>}
              </button>
            </form>
          </section>

          <div className="login-art" aria-hidden="true">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />

            <div className="ticket-scene">
              <div className="ticket-board ticket-board-back">
                <div className="ticket-board-bar">
                  <span className="board-symbol">◇</span>
                  <strong>Pedidos</strong>
                  <span>Os meus pedidos</span>
                  <span>Agendamentos</span>
                </div>
                <div className="ticket-board-body">
                  <div className="ticket-board-title">
                    <span>Pedidos ativos</span>
                    <small>3 pedidos</small>
                  </div>
                  <div className="ticket-metrics">
                    <div><small>Pendentes</small><strong>02</strong></div>
                    <div><small>Em execução</small><strong>01</strong></div>
                  </div>
                  <div className="ticket-preview-line" />
                  <div className="ticket-preview-line short" />
                </div>
              </div>

              <div className="ticket-board ticket-board-front">
                <div className="ticket-board-bar">
                  <span className="board-symbol">◇</span>
                  <strong>Pedidos</strong>
                  <span>Os meus pedidos</span>
                  <span>Agendamentos</span>
                </div>
                <div className="ticket-board-body">
                  <div className="ticket-board-title">
                    <span>Pedidos recentes</span>
                    <small>3 pedidos</small>
                  </div>
                  <div className="ticket-table-heading">
                    <span>ID</span>
                    <span>Software</span>
                    <span>Estado</span>
                  </div>
                  <div className="ticket-row">
                    <span>#103</span>
                    <strong>Zoom Workplace</strong>
                    <em className="state-pendente">Pendente</em>
                  </div>
                  <div className="ticket-row">
                    <span>#102</span>
                    <strong>Power BI Desktop</strong>
                    <em className="state-analise">Em análise</em>
                  </div>
                  <div className="ticket-row">
                    <span>#101</span>
                    <strong>Microsoft 365</strong>
                    <em className="state-concluido">Concluído</em>
                  </div>
                </div>
              </div>
            </div>

            <div className="art-stamp"><LogoMark /></div>
            <p>Peça, agende e acompanhe<br />os seus pedidos de software.</p>
          </div>
        </div>
      </main>

      <footer className="login-footer">
        Plataforma interna de pedidos de software
      </footer>

      {error && (
        <div className={`login-toast${errorLeaving ? ' login-toast-leaving' : ''}`} role="alert" aria-live="assertive">
          <span>{error}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setError('')}>×</button>
        </div>
      )}
    </div>
  )
}

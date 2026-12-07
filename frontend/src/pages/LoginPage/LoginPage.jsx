import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { legacyRoutes, routes } from '../../routes.js'
import LogoMark from '../../components/LogoMark.jsx'

export default function LoginPage() {
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) window.location.replace('/')
  }, [user])

  async function submit(event) {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Enter your email and password.')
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
      setError(reason.message)
      setBusy(false)
    }
  }

  if (user) return null

  return (
    <div className="login-page">
      <main className="login-main">
        <div className="login-panel">
          <section className="login-form-area" aria-labelledby="login-title">
            <a className="logo-link" href="/login" aria-label="Login page">
              <LogoMark />
            </a>

            <div className="login-copy">
              <span className="section-label">MEMBER AREA</span>
              <h1 id="login-title">Welcome<br />back.</h1>
              <p>Sign in to your account to track software requests.</p>
            </div>

            <form onSubmit={submit}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                maxLength="255"
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="name@company.com"
              />

              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="Your password"
              />

              {error && <p className="form-error" role="alert">{error}</p>}

              <button className="primary-button" disabled={busy}>
                {busy ? 'Signing in…' : <>Sign in <span aria-hidden="true">→</span></>}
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
                  <strong>Requests</strong>
                  <span>Overview</span>
                  <span>History</span>
                </div>
                <div className="ticket-board-body">
                  <div className="ticket-board-title">
                    <span>Overview</span>
                    <small>3 active requests</small>
                  </div>
                  <div className="ticket-metrics">
                    <div><small>Pending</small><strong>02</strong></div>
                    <div><small>In review</small><strong>01</strong></div>
                  </div>
                  <div className="ticket-preview-line" />
                  <div className="ticket-preview-line short" />
                </div>
              </div>

              <div className="ticket-board ticket-board-front">
                <div className="ticket-board-bar">
                  <span className="board-symbol">◇</span>
                  <strong>Requests</strong>
                  <span>Overview</span>
                  <span>History</span>
                </div>
                <div className="ticket-board-body">
                  <div className="ticket-board-title">
                    <span>Recent tickets</span>
                    <small>3 requests</small>
                  </div>
                  <div className="ticket-table-heading">
                    <span>ID</span>
                    <span>Request</span>
                    <span>Status</span>
                  </div>
                  <div className="ticket-row">
                    <span>#103</span>
                    <strong>Software installation</strong>
                    <em>New</em>
                  </div>
                  <div className="ticket-row">
                    <span>#102</span>
                    <strong>License activation</strong>
                    <em>In review</em>
                  </div>
                  <div className="ticket-row">
                    <span>#101</span>
                    <strong>Software update</strong>
                    <em>Completed</em>
                  </div>
                </div>
              </div>
            </div>

            <div className="art-stamp"><LogoMark /></div>
            <p>A place to<br />organize your work.</p>
          </div>
        </div>
      </main>

      <footer className="login-footer">
        Internal software request platform
      </footer>
    </div>
  )
}

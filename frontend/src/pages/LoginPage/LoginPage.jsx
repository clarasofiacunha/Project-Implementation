import { useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { routes } from '../../routes.js'
import LogoMark from '../../components/LogoMark.jsx'

export default function LoginPage() {
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (user) { window.location.replace('/'); return null }

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) { setError('Preenche o email e a palavra-passe.'); return }
    setBusy(true)
    try {
      await login(email.trim(), password)
      const next = new URLSearchParams(location.search).get('next')
      location.replace(next && routes[next] ? next : '/')
    } catch (reason) { setError(reason.message); setBusy(false) }
  }

  return (
    <div className="login-page">
      <main className="login-main">
        <div className="login-panel">
          <section className="login-form-area" aria-labelledby="login-title">
            <a className="logo-link" href="/login" aria-label="Página de login"><LogoMark /></a>
            <div className="login-copy"><span className="section-label">ÁREA RESERVADA</span><h1 id="login-title">Bom ter-te<br />de volta.</h1><p>Entra na tua conta para acompanhar os pedidos de software.</p></div>
            <form onSubmit={submit}>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" autoComplete="username" maxLength="255" required value={email} onChange={event => setEmail(event.target.value)} placeholder="nome@empresa.pt" />
              <label htmlFor="password">Palavra-passe</label>
              <input id="password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="A tua palavra-passe" />
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="primary-button" disabled={busy}>{busy ? 'A entrar…' : <>Iniciar sessão <span aria-hidden="true">→</span></>}</button>
            </form>
          </section>
          <div className="login-art" aria-hidden="true">
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="ticket-scene">
              <div className="ticket-board ticket-board-back">
                <div className="ticket-board-bar"><span className="board-symbol">◇</span><strong>Pedidos</strong><span>Visão geral</span><span>Histórico</span></div>
                <div className="ticket-board-body"><div className="ticket-board-title"><span>Visão geral</span><small>3 pedidos ativos</small></div><div className="ticket-metrics"><div><small>Pendentes</small><strong>02</strong></div><div><small>Em análise</small><strong>01</strong></div></div><div className="ticket-preview-line" /><div className="ticket-preview-line short" /></div>
              </div>
              <div className="ticket-board ticket-board-front">
                <div className="ticket-board-bar"><span className="board-symbol">◇</span><strong>Pedidos</strong><span>Visão geral</span><span>Histórico</span></div>
                <div className="ticket-board-body">
                  <div className="ticket-board-title"><span>Tickets recentes</span><small>3 pedidos</small></div>
                  <div className="ticket-table-heading"><span>ID</span><span>Pedido</span><span>Estado</span></div>
                  <div className="ticket-row"><span>#103</span><strong>Instalação de software</strong><em>Novo</em></div>
                  <div className="ticket-row"><span>#102</span><strong>Ativação de licença</strong><em>Em análise</em></div>
                  <div className="ticket-row"><span>#101</span><strong>Atualização de software</strong><em>Concluído</em></div>
                </div>
              </div>
            </div>
            <div className="art-stamp"><LogoMark /></div>
            <p>Um espaço para<br />organizar o trabalho.</p>
          </div>
        </div>
      </main>
      <footer className="login-footer">Plataforma interna de pedidos de software</footer>
    </div>
  )
}

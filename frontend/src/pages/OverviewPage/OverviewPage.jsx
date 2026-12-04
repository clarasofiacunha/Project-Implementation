import { labels } from '../../routes.js'

export default function OverviewPage({ path, page, user }) {
  return <div className="content-grid">
    <section className="feature-card"><span className="feature-kicker">PEDIDOS DE SOFTWARE <span aria-hidden="true">↗</span></span><div><h2>{path === '/' ? 'Os teus pedidos' : page.title}</h2><p>{path === '/' ? 'Consulta a área de pedidos e acompanha o trabalho da equipa.' : 'Os dados e as ações desta página serão ligados aos respetivos endpoints quando estiverem disponíveis.'}</p>{path === '/' && <a className="feature-link" href="/pedidos">Abrir pedidos <span aria-hidden="true">→</span></a>}</div></section>
    <section className="account-card"><span className="card-kicker">A TUA CONTA</span><div><span className="large-avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span><h2>{user.nome}</h2><p>{user.email}</p><span className="profile-pill">{labels[user.perfil]}</span></div></section>
  </div>
}

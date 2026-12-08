import { labels } from '../../routes.js'

export default function ProfilePage({ user }) {
  return <div className="utility-grid">
    <section className="utility-card profile-card"><span className="card-kicker">CONTA ATIVA</span><span className="large-avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span><h2>{user.nome}</h2><p>{user.email}</p><span className="profile-pill">{labels[user.perfil]}</span></section>
    <section className="utility-card"><span className="card-kicker">DETALHES DO PERFIL</span><h2>Os seus dados</h2><dl className="profile-details"><div><dt>Nome</dt><dd>{user.nome}</dd></div><div><dt>Endereço de e-mail</dt><dd>{user.email}</dd></div><div><dt>Perfil</dt><dd>{labels[user.perfil]}</dd></div></dl></section>
  </div>
}
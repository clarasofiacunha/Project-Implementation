import { labels } from '../../routes.js'

export default function ProfilePage({ user }) {
  return <div className="profile-overview">
    <section className="profile-identity-card">
      <span className="card-kicker">CONTA ATIVA</span>
      <span className="profile-avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span>
      <h2>{user.nome}</h2>
      <p>{user.email}</p>
      <span className="profile-pill">{labels[user.perfil]}</span>
    </section>
    <div className="profile-content">
      <section className="profile-panel">
        <span className="card-kicker">DADOS PESSOAIS</span>
        <h2>O meu perfil</h2>
        <dl className="profile-details">
          <div><dt>Nome</dt><dd>{user.nome}</dd></div>
          <div><dt>Endereço de e-mail</dt><dd>{user.email}</dd></div>
          <div><dt>Perfil de acesso</dt><dd>{labels[user.perfil]}</dd></div>
        </dl>
      </section>
      <section className="profile-panel profile-security-card">
        <span className="card-kicker">SEGURANÇA</span>
        <h2>Palavra-passe</h2>
        <p>Altere a sua palavra-passe regularmente para manter a conta protegida.</p>
        <a className="users-primary profile-security-action" href="/change-password">Alterar palavra-passe <span aria-hidden="true">→</span></a>
      </section>
    </div>
  </div>
}

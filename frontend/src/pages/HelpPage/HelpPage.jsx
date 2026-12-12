import { useAuth } from '../../auth/AuthContext.jsx'

const roleHelp = [
  { role: 'colaborador', title: 'Sou colaborador', items: ['Criar um pedido de software.', 'Acompanhar o estado dos seus pedidos.', 'Cancelar um pedido enquanto está pendente.'] },
  { role: 'tecnico', title: 'Sou técnico', items: ['Encontrar pedidos por atribuir.', 'Assumir pedidos, atualizar o respetivo estado e registar intervenções e agendamentos.'] },
  { role: 'administrador', title: 'Sou administrador', items: ['Alterar o técnico responsável enquanto o pedido está em análise.', 'Gerir contas de utilizador.', 'Acompanhar a distribuição de trabalho da equipa.'] },
]

export default function HelpPage() {
  const { user } = useAuth()
  const canCreateRequest = user?.perfil === 'colaborador'
  const currentRole = roleHelp.find(item => item.role === user?.perfil)

  return <div className="help-page">
    <section className="help-hero"><span className="card-kicker">CENTRO DE AJUDA</span><h2>Como podemos ajudar?</h2><p>Encontre orientações rápidas para gerir pedidos de software na plataforma.</p></section>
    <section className="help-quick-grid" aria-label="Atalhos de ajuda">
      <a href={canCreateRequest ? '/new-request' : '/requests'}><span>01</span><div><strong>{canCreateRequest ? 'Criar pedido' : 'Gerir pedidos'}</strong><small>{canCreateRequest ? 'Peça software e indique a urgência.' : 'Consulte os pedidos e as ações disponíveis.'}</small></div><b>→</b></a>
      <a href="/requests"><span>02</span><div><strong>Acompanhar pedidos</strong><small>Consulte estados, responsáveis e detalhes.</small></div><b>→</b></a>
      <a href="/profile"><span>03</span><div><strong>Segurança da conta</strong><small>Consulte o perfil e altere a palavra-passe.</small></div><b>→</b></a>
    </section>
    <section className="help-section"><div className="help-section-heading"><span className="card-kicker">O SEU PERFIL</span><h2>O que pode fazer?</h2></div><div className="help-role-grid help-role-current"><article className="current"><span>{currentRole.role.toUpperCase()}</span><h3>{currentRole.title}</h3><ul>{currentRole.items.map(text => <li key={text}>{text}</li>)}</ul></article></div><p className="help-permissions-note">As funcionalidades disponíveis dependem do seu perfil de acesso.</p></section>
    <section className="help-section"><div className="help-section-heading"><span className="card-kicker">PERGUNTAS FREQUENTES</span><h2>Estados e gestão dos pedidos</h2></div><div className="help-list">
      <details><summary>O que significam os estados do pedido?</summary><p>Pendente é um pedido novo; em análise está a ser avaliado; em execução está em tratamento; concluído terminou com sucesso. Pedidos cancelados ou recusados não voltam a ser tratados.</p></details>
      <details><summary>Como é atribuído um pedido a um técnico?</summary><p>Um técnico assume um pedido que ainda não tenha responsável. Depois de assumido, nenhum outro técnico o pode assumir. O administrador só pode alterar o responsável enquanto o pedido estiver em análise.</p></details>
      <details><summary>Porque não consigo alterar um pedido?</summary><p>Os pedidos concluídos, cancelados e recusados ficam bloqueados. Para os restantes, as ações disponíveis dependem do seu perfil e da responsabilidade pelo pedido.</p></details>
      <details><summary>O que acontece quando um pedido é recusado?</summary><p>O técnico ou administrador indica o motivo da recusa, que fica visível nos detalhes do pedido para o colaborador.</p></details>
    </div></section>
  </div>
}

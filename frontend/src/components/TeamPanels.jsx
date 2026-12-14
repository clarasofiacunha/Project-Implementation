const date = value => new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short' }).format(new Date(value))
const states = { pendente: 'Pendente', em_analise: 'Em análise', em_execucao: 'Em execução', concluido: 'Concluído', cancelado: 'Cancelado', recusado: 'Recusado' }

// Painéis da equipa técnica (fila por atribuir, carga por técnico e atividade recente),
// a partir da resposta de GET /api/pedidos/equipa. Usados na página Equipa técnica e na página inicial do administrador.
export default function TeamPanels({ data }) {
  return <>
    <div className="team-dashboard-grid">
      <section className="team-panel"><div className="team-panel-heading"><div><span className="requests-eyebrow">FILA</span><h2>Por atribuir</h2></div><a href="/requests?atribuicao=por_atribuir&estado=pendente">Ver todos</a></div>
        {data.por_atribuir.length === 0 ? <p className="team-empty">Não há pedidos pendentes de atribuição.</p> : <ul className="team-queue">{data.por_atribuir.map(request => <li key={request.id_pedido}><a href={`/requests/${request.id_pedido}`}><span><strong>#{request.id_pedido} · {request.nome_software}</strong><small>{request.nome_colaborador} · {states[request.estado] || request.estado}{request.data_criacao_pedido && <> · {date(request.data_criacao_pedido)}</>}</small></span><b className={`request-urgency request-urgency-${request.urgencia}`}>{request.urgencia}</b></a></li>)}</ul>}
      </section>
      <section className="team-panel"><div className="team-panel-heading"><div><span className="requests-eyebrow">DISTRIBUIÇÃO</span><h2>Carga da equipa</h2></div><a href="/requests">Ver pedidos</a></div>
        {data.equipa.length === 0 ? <p className="team-empty">Não há técnicos ativos.</p> : <div className="team-members">{data.equipa.map(member => <a className="team-member-link" key={member.id_utilizador} href={`/requests?tecnico_id=${member.id_utilizador}&tecnico=${encodeURIComponent(member.nome)}`}><span className="team-member-avatar">{member.nome.charAt(0).toUpperCase()}</span><div><strong>{member.nome}</strong><small>{member.pedidos_ativos} ativos · {member.em_execucao} em execução</small></div><b>{member.pedidos_ativos}</b></a>)}</div>}
      </section>
    </div>
    <section className="team-panel"><div className="team-panel-heading"><div><span className="requests-eyebrow">ATIVIDADE RECENTE</span><h2>Pedidos criados recentemente</h2></div></div>
      <ul className="team-activity">{data.atividade.map(item => <li key={item.id_pedido}><span className="team-activity-dot" /><div><a href={`/requests/${item.id_pedido}`}>Pedido #{item.id_pedido} · {item.nome_software}</a><small>Criado por {item.nome_colaborador} · {states[item.estado] || item.estado}</small></div></li>)}</ul>
    </section>
  </>
}

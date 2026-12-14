import { activeStates, appointmentStates, appointmentTypes, requestStates } from '../labels.js'
import { formatDate, formatDateTime } from '../format.js'

const maxItems = 5

// Painéis da página inicial do colaborador e do técnico: pedidos em curso e próximos agendamentos.
// requests: lista de pedidos que a API devolve ao utilizador; appointments: próximos agendamentos.
export default function PersonalPanels({ user, requests, appointments, onOpenRequest }) {
  const isTechnical = user.perfil === 'tecnico'
  // Colaborador: os seus pedidos ativos, mais recentes primeiro.
  // Técnico: os pedidos ativos atribuídos a si, mais urgentes primeiro.
  const inProgress = requests
    .filter(request => activeStates.includes(request.estado) && (!isTechnical || Number(request.id_tecnico) === Number(user.id_utilizador)))
    .sort((first, second) => (isTechnical ? second.urgencia - first.urgencia : 0) || new Date(second.data_criacao_pedido) - new Date(first.data_criacao_pedido))
  const open = id => event => { event.preventDefault(); onOpenRequest(id) }

  return <div className="team-dashboard-grid">
    <section className="team-panel">
      <div className="team-panel-heading"><div><span className="requests-eyebrow">EM CURSO</span><h2>{isTechnical ? 'Os meus pedidos ativos' : 'Os meus pedidos'}</h2></div>{inProgress.length > 0 && <span className="team-panel-count">{inProgress.length}</span>}</div>
      {inProgress.length === 0
        ? <p className="team-empty">{isTechnical ? 'Não tem pedidos ativos atribuídos.' : 'Não tem pedidos em curso.'}</p>
        : <ul className="team-queue">{inProgress.slice(0, maxItems).map(request => <li key={request.id_pedido}>
          <a href={`/requests/${request.id_pedido}`} onClick={open(request.id_pedido)}>
            <span><strong>#{request.id_pedido} · {request.nome_software}</strong>
              <small>{requestStates[request.estado] || request.estado} · {isTechnical ? request.nome_colaborador : request.nome_tecnico || 'Por atribuir'} · {formatDate(request.data_criacao_pedido)}</small></span>
            <b className={`request-urgency request-urgency-${request.urgencia}`}>{request.urgencia}</b>
          </a>
        </li>)}</ul>}
      {inProgress.length > maxItems && <p className="team-more">E mais {inProgress.length - maxItems} na lista de pedidos.</p>}
    </section>
    <section className="team-panel">
      <div className="team-panel-heading"><div><span className="requests-eyebrow">AGENDA</span><h2>Próximos agendamentos</h2></div>{appointments.length > 0 && <span className="team-panel-count">{appointments.length}</span>}</div>
      {appointments.length === 0
        ? <p className="team-empty">Não há agendamentos marcados.</p>
        : <ul className="team-queue">{appointments.slice(0, maxItems).map(appointment => <li key={appointment.id_agendamento}>
          <a href={`/requests/${appointment.id_pedido}`} onClick={open(appointment.id_pedido)}>
            <span><strong>{appointmentTypes[appointment.tipo] || appointment.tipo} · #{appointment.id_pedido} {appointment.nome_software}</strong>
              <small>{formatDateTime(appointment.data_hora)}{appointment.local ? ` · ${appointment.local}` : ''}{isTechnical && appointment.nome_colaborador ? ` · ${appointment.nome_colaborador}` : ''}</small></span>
            <em className={`request-appointment-state request-appointment-state-${appointment.estado}`}>{appointmentStates[appointment.estado] || appointment.estado}</em>
          </a>
        </li>)}</ul>}
      {appointments.length > maxItems && <p className="team-more">E mais {appointments.length - maxItems} na agenda.</p>}
    </section>
  </div>
}

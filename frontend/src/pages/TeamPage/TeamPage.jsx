import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

const api = import.meta.env.VITE_API_URL || ''
const states = { pendente: 'Pendente', em_analise: 'Em análise', em_execucao: 'Em execução', concluido: 'Concluído', cancelado: 'Cancelado', recusado: 'Recusado' }

export default function TeamPage() {
  const { token } = useAuth()
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${api}/api/pedidos/equipa`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json() })
      .then(response => { setData(response); setStatus('ready') })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [token])

  const total = state => data?.resumo.find(item => item.estado === state)?.total || 0
  if (status === 'loading') return <p className="team-message" role="status">A carregar a equipa técnica…</p>
  if (status === 'error') return <p className="team-message" role="alert">Não foi possível carregar a equipa técnica.</p>

  return <section className="team-dashboard">
    <div className="team-summary" aria-label="Resumo dos pedidos">
      <article><span>Por atribuir</span><strong>{data.por_atribuir.length}</strong></article>
      <article><span>Em análise</span><strong>{total('em_analise')}</strong></article>
      <article><span>Em execução</span><strong>{total('em_execucao')}</strong></article>
      <article><span>Concluídos</span><strong>{total('concluido')}</strong></article>
    </div>
    <div className="team-dashboard-grid">
      <section className="team-panel"><div className="team-panel-heading"><div><span className="requests-eyebrow">DISTRIBUIÇÃO</span><h2>Equipa</h2></div><a href="/requests">Ver pedidos</a></div>
        <div className="team-members">{data.equipa.map(member => <a className="team-member-link" key={member.id_utilizador} href={`/requests?tecnico_id=${member.id_utilizador}&tecnico=${encodeURIComponent(member.nome)}`}><span className="team-member-avatar">{member.nome.charAt(0).toUpperCase()}</span><div><strong>{member.nome}</strong><small>{member.pedidos_ativos} ativos · {member.em_execucao} em execução</small></div><b>{member.pedidos_ativos}</b></a>)}</div>
      </section>
      <section className="team-panel"><div className="team-panel-heading"><div><span className="requests-eyebrow">FILA</span><h2>Por atribuir</h2></div><a href="/requests">Gerir</a></div>
        {data.por_atribuir.length === 0 ? <p className="team-empty">Não há pedidos pendentes de atribuição.</p> : <ul className="team-queue">{data.por_atribuir.map(request => <li key={request.id_pedido}><a href={`/requests/${request.id_pedido}`}><span><strong>#{request.id_pedido} · {request.nome_software}</strong><small>{request.nome_colaborador} · {states[request.estado] || request.estado}</small></span><b className={`request-urgency request-urgency-${request.urgencia}`}>{request.urgencia}</b></a></li>)}</ul>}
      </section>
    </div>
    <section className="team-panel"><div className="team-panel-heading"><div><span className="requests-eyebrow">ATIVIDADE RECENTE</span><h2>Pedidos criados recentemente</h2></div></div>
      <ul className="team-activity">{data.atividade.map(item => <li key={item.id_pedido}><span className="team-activity-dot" /><div><a href={`/requests/${item.id_pedido}`}>Pedido #{item.id_pedido} · {item.nome_software}</a><small>Criado por {item.nome_colaborador} · {states[item.estado] || item.estado}</small></div></li>)}</ul>
    </section>
  </section>
}

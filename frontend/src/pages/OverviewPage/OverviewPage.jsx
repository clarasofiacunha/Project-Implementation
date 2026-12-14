import { useEffect, useState } from 'react'
import { labels } from '../../routes.js'
import { useAuth } from '../../auth/AuthContext.jsx'
import TeamPanels from '../../components/TeamPanels.jsx'
import RequestDetail from '../../components/RequestDetail.jsx'

const api = import.meta.env.VITE_API_URL || ''
const activeStates = ['pendente', 'em_analise', 'em_execucao']

export default function OverviewPage({ user }) {
  const { token } = useAuth()
  const [requests, setRequests] = useState([])
  const [status, setStatus] = useState('loading')
  const [teamRevision, setTeamRevision] = useState(0)
  const [openRequestId, setOpenRequestId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${api}/api/pedidos`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json() })
      .then(data => { setRequests(Array.isArray(data.pedidos) ? data.pedidos : []); setStatus('ready') })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [token, teamRevision])

  // Administrador: fila por atribuir, carga da equipa e atividade recente
  const [team, setTeam] = useState(null)
  useEffect(() => {
    if (user.perfil !== 'administrador') return undefined
    const controller = new AbortController()
    fetch(`${api}/api/pedidos/equipa`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json() })
      .then(setTeam)
      .catch(error => { if (error.name !== 'AbortError') setTeam(false) })
    return () => controller.abort()
  }, [token, user.perfil, teamRevision])

  const count = predicate => requests.filter(predicate).length
  const isTechnical = user.perfil === 'tecnico'
  const isAdmin = user.perfil === 'administrador'
  const metrics = isAdmin
    ? [
        { label: 'Por atribuir', value: count(request => request.id_tecnico == null && activeStates.includes(request.estado)), href: '/requests?atribuicao=por_atribuir&estado=pendente' },
        { label: 'Urgência muito alta', value: count(request => request.urgencia === 5 && activeStates.includes(request.estado)), href: '/requests?urgencia=5&estado=ativos' },
        { label: 'Em execução', value: count(request => request.estado === 'em_execucao'), href: '/requests?estado=em_execucao' },
      ]
    : isTechnical
      ? [
          { label: 'Por atribuir', value: count(request => request.id_tecnico == null && activeStates.includes(request.estado)), href: '/requests?atribuicao=por_atribuir&estado=pendente' },
          { label: 'Os meus ativos', value: count(request => Number(request.id_tecnico) === Number(user.id_utilizador) && activeStates.includes(request.estado)), href: '/my-requests' },
          { label: 'Em execução', value: count(request => request.estado === 'em_execucao'), href: '/requests?estado=em_execucao' },
        ]
      : [
          { label: 'Pendentes', value: count(request => request.estado === 'pendente'), href: '/requests?estado=pendente' },
          { label: 'Em análise', value: count(request => request.estado === 'em_analise'), href: '/requests?estado=em_analise' },
          { label: 'Em execução', value: count(request => request.estado === 'em_execucao'), href: '/requests?estado=em_execucao' },
        ]

  const primary = isAdmin
    ? { title: 'Gerir pedidos', text: 'Atribua responsáveis e acompanhe a operação.', href: '/requests', action: 'Abrir pedidos' }
    : isTechnical
      ? { title: 'Encontrar trabalho', text: 'Consulte os pedidos sem responsável e acompanhe a equipa.', href: '/requests?atribuicao=por_atribuir&estado=pendente', action: 'Ver pedidos por atribuir' }
      : { title: 'Novo pedido de software', text: 'Peça o software de que precisa e acompanhe todo o processo.', href: '/new-request', action: 'Criar pedido' }

  return <div className="home-dashboard">
    <section className="home-primary"><div><span className="feature-kicker">PEDIDOS DE SOFTWARE <span aria-hidden="true">↗</span></span><h2>{primary.title}</h2><p>{primary.text}</p><a className="feature-link" href={primary.href}>{primary.action} <span aria-hidden="true">→</span></a></div></section>
    <section className="home-metrics" aria-label="Resumo de pedidos">{status === 'loading' && <p>A carregar indicadores…</p>}{status === 'error' && <p>Não foi possível carregar os indicadores.</p>}{status === 'ready' && metrics.map(metric => <a key={metric.label} href={metric.href}><span>{metric.label}</span><strong>{metric.value}</strong><small>Ver pedidos →</small></a>)}</section>
    {isAdmin
      ? team === null ? <p className="team-message" role="status">A carregar a equipa técnica…</p>
        : team === false ? <p className="team-message" role="alert">Não foi possível carregar a equipa técnica.</p>
        : <TeamPanels data={team} onOpenRequest={setOpenRequestId} />
      : <div className="home-secondary-grid">
      <section className="home-card"><span className="card-kicker">ACESSOS RÁPIDOS</span><h2>{isTechnical ? 'Operação técnica' : 'Os seus pedidos'}</h2><div className="home-links">{isTechnical ? <><a href="/my-requests">Os meus pedidos <span>→</span></a><a href="/team">Equipa técnica <span>→</span></a></> : <><a href="/requests">Ver os meus pedidos <span>→</span></a><a href="/help">Precisa de ajuda? <span>→</span></a></>}</div></section>
      <section className="home-card home-account"><span className="card-kicker">A SUA CONTA</span><div><span className="large-avatar" aria-hidden="true">{user.nome.charAt(0).toUpperCase()}</span><h2>{user.nome}</h2><p>{user.email}</p><span className="profile-pill">{labels[user.perfil]}</span></div></section>
    </div>}
    {openRequestId && <RequestDetail key={openRequestId} requestId={openRequestId} onClose={() => setOpenRequestId(null)} onChanged={() => setTeamRevision(value => value + 1)} />}
  </div>
}

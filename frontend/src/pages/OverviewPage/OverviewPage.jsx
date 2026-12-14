import { useEffect, useState } from 'react'
import { requestKpis } from '../../requestKpis.js'
import { useAuth } from '../../auth/AuthContext.jsx'
import TeamPanels from '../../components/TeamPanels.jsx'
import PersonalPanels from '../../components/PersonalPanels.jsx'
import RequestDetail from '../../components/RequestDetail.jsx'
import { apiRequest } from '../../services/api.js'


export default function OverviewPage({ user }) {
  const { token } = useAuth()
  const [requests, setRequests] = useState([])
  const [status, setStatus] = useState('loading')
  const [teamRevision, setTeamRevision] = useState(0)
  const [openRequestId, setOpenRequestId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(token, `/api/pedidos`, { signal: controller.signal })
      .then(data => { setRequests(Array.isArray(data.pedidos) ? data.pedidos : []); setStatus('ready') })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [token, teamRevision])

  // Administrador: fila por atribuir, carga da equipa e atividade recente
  const [team, setTeam] = useState(null)
  useEffect(() => {
    if (user.perfil !== 'administrador') return undefined
    const controller = new AbortController()
    apiRequest(token, `/api/pedidos/equipa`, { signal: controller.signal })
      .then(setTeam)
      .catch(error => { if (error.name !== 'AbortError') setTeam(false) })
    return () => controller.abort()
  }, [token, user.perfil, teamRevision])

  const [appointments, setAppointments] = useState([])
  useEffect(() => {
    if (!['colaborador', 'tecnico'].includes(user.perfil)) return undefined
    const controller = new AbortController()
    const path = user.perfil === 'colaborador' ? '/api/agendamentos/meus/avisos' : '/api/agendamentos/meus'
    apiRequest(token, path, { signal: controller.signal })
      .then(data => {
        const now = Date.now()
        setAppointments((Array.isArray(data?.agendamentos) ? data.agendamentos : [])
          .filter(item => ['agendado', 'aceite'].includes(item.estado) && new Date(item.data_hora).getTime() >= now)
          .sort((first, second) => new Date(first.data_hora) - new Date(second.data_hora)))
      })
      .catch(error => { if (error.name !== 'AbortError') setAppointments([]) })
    return () => controller.abort()
  }, [token, user.perfil, teamRevision])

  const isTechnical = user.perfil === 'tecnico'
  const isAdmin = user.perfil === 'administrador'
  const metrics = requestKpis(user, requests)

  const primary = isAdmin
    ? { title: 'Gerir pedidos', text: 'Atribua responsáveis e acompanhe a operação.', href: '/requests', action: 'Abrir pedidos' }
    : isTechnical
      ? { title: 'Encontrar trabalho', text: 'Veja os pedidos pendentes disponíveis e fique com os que vai tratar.', href: '/requests?atribuicao=por_atribuir&estado=pendente', action: 'Ver pedidos disponíveis' }
      : { title: 'Novo pedido de software', text: 'Peça o software de que precisa e acompanhe todo o processo.', href: '/new-request', action: 'Criar pedido' }

  return <div className="home-dashboard">
    <section className="home-primary"><div><span className="feature-kicker">PEDIDOS DE SOFTWARE <span aria-hidden="true">↗</span></span><h2>{primary.title}</h2><p>{primary.text}</p><a className="feature-link" href={primary.href}>{primary.action} <span aria-hidden="true">→</span></a></div></section>
    <section className="home-metrics" aria-label="Resumo de pedidos">{status === 'loading' && <p>A carregar indicadores…</p>}{status === 'error' && <p>Não foi possível carregar os indicadores.</p>}{status === 'ready' && metrics.map(metric => <a key={metric.label} href={metric.href}><span>{metric.label}</span><strong>{metric.value}</strong><small>Ver pedidos →</small></a>)}</section>
    {isAdmin
      ? team === null ? <p className="team-message" role="status">A carregar a equipa técnica…</p>
        : team === false ? <p className="team-message" role="alert">Não foi possível carregar a equipa técnica.</p>
        : <TeamPanels data={team} onOpenRequest={setOpenRequestId} />
      : status === 'ready' && <PersonalPanels user={user} requests={requests} appointments={appointments} onOpenRequest={setOpenRequestId} />}
    {openRequestId && <RequestDetail key={openRequestId} requestId={openRequestId} onClose={() => setOpenRequestId(null)} onChanged={() => setTeamRevision(value => value + 1)} />}
  </div>
}

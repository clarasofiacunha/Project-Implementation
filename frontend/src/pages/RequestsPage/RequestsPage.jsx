import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

const api = import.meta.env.VITE_API_URL || ''
const pageSize = 10
const emptyFilters = { estado: '', urgencia: '', software_id: '' }
const states = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  em_execucao: 'Em execução',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  recusado: 'Recusado',
}
const types = { instalacao: 'Instalação', ativacao: 'Ativação' }
const appointmentTypes = { levantamento: 'Recolha', entrega: 'Devolução' }
const appointmentStates = { agendado: 'Agendado', realizado: 'Realizado', cancelado: 'Cancelado' }

function date(value) {
  return value ? new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short' }).format(new Date(value)) : '—'
}

function dateTime(value) {
  return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}

export default function RequestsPage({ id }) {
  const { token, user } = useAuth()
  const [filters, setFilters] = useState(emptyFilters)
  const [software, setSoftware] = useState([])
  const [softwareError, setSoftwareError] = useState(false)
  const [requests, setRequests] = useState([])
  const [status, setStatus] = useState('loading')
  const [selectedId, setSelectedId] = useState(id ? Number(id) : null)
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [detailStatus, setDetailStatus] = useState('idle')
  const [appointments, setAppointments] = useState([])
  const [appointmentStatus, setAppointmentStatus] = useState('idle')
  const [interventions, setInterventions] = useState([])
  const [interventionStatus, setInterventionStatus] = useState('idle')
  const [showAllInterventions, setShowAllInterventions] = useState(false)
  const [page, setPage] = useState(1)
  const [listRefresh, setListRefresh] = useState(0)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelBusy, setCancelBusy] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [cancelSuccess, setCancelSuccess] = useState(false)
  const detailRef = useRef(null)
  const cancelBusyRef = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${api}/software`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(response => {
        if (!response.ok) throw new Error('Software indisponível')
        return response.json()
      })
      .then(data => {
        if (!Array.isArray(data.software)) throw new Error('Resposta inválida')
        setSoftware(data.software)
      })
      .catch(error => { if (error.name !== 'AbortError') setSoftwareError(true) })
    return () => controller.abort()
  }, [token])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
    fetch(`${api}/api/pedidos${params.size ? `?${params}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(response => {
        if (!response.ok) throw new Error('Pedidos indisponíveis')
        return response.json()
      })
      .then(data => {
        if (!Array.isArray(data.pedidos)) throw new Error('Resposta inválida')
        setRequests(data.pedidos)
        setStatus('ready')
      })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [token, filters, listRefresh])

  const selected = selectedRequest
  const hasFilters = Object.values(filters).some(Boolean)
  const pageCount = Math.ceil(requests.length / pageSize)
  const pageStart = (page - 1) * pageSize
  const visibleRequests = requests.slice(pageStart, pageStart + pageSize)
  const pageNumbers = [page - 1, page, page + 1].filter(number => number >= 1 && number <= pageCount)

  useEffect(() => {
    const dialog = detailRef.current
    if (!selected) {
      if (dialog.open) dialog.close()
      return undefined
    }
    if (!dialog.open) dialog.showModal()
    const rootOverflow = document.documentElement.style.overflow
    const bodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = rootOverflow
      document.body.style.overflow = bodyOverflow
    }
  }, [selected])

  useEffect(() => {
    if (!selectedId) {
      setSelectedRequest(null)
      setDetailStatus('idle')
      return undefined
    }

    const controller = new AbortController()

    setSelectedRequest(null)
    setDetailStatus('loading')

    fetch(`${api}/api/pedidos/${selectedId}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(response => {
        if (!response.ok) throw new Error('Detalhe indisponível')
        return response.json()
      })
      .then(data => {
        if (!data.pedido) throw new Error('Resposta inválida')
        setSelectedRequest(data.pedido)
        setDetailStatus('ready')
      })
      .catch(error => {
        if (error.name !== 'AbortError') setDetailStatus('error')
      })

    return () => controller.abort()
  }, [selectedId, token])

  useEffect(() => {
    if (!selectedId) return undefined
    const controller = new AbortController()
    fetch(`${api}/api/pedidos/${selectedId}/agendamentos`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(response => {
        if (!response.ok) throw new Error('Agendamentos indisponíveis')
        return response.json()
      })
      .then(data => {
        if (!Array.isArray(data.agendamentos)) throw new Error('Resposta inválida')
        setAppointments(data.agendamentos)
        setAppointmentStatus('ready')
      })
      .catch(error => { if (error.name !== 'AbortError') setAppointmentStatus('error') })
    return () => controller.abort()
  }, [selectedId, token])

  useEffect(() => {
    if (!selectedId) return undefined
    const controller = new AbortController()
    fetch(`${api}/api/pedidos/${selectedId}/intervencoes`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(response => {
        if (!response.ok) throw new Error('Intervenções indisponíveis')
        return response.json()
      })
      .then(data => {
        if (!Array.isArray(data.intervencoes)) throw new Error('Resposta inválida')
        setInterventions(data.intervencoes)
        setInterventionStatus('ready')
      })
      .catch(error => { if (error.name !== 'AbortError') setInterventionStatus('error') })
    return () => controller.abort()
  }, [selectedId, token])

  function selectRequest(id) {
    resetCancellation()
    setSelectedRequest(null)
    setDetailStatus('loading')
    setAppointments([])
    setAppointmentStatus('loading')
    setInterventions([])
    setInterventionStatus('loading')
    setShowAllInterventions(false)
    setSelectedId(id)
  }

  function changeFilter(name, value) {
    resetCancellation()
    setSelectedId(null)
    setSelectedRequest(null)
    setDetailStatus('idle')
    setPage(1)
    setStatus('loading')
    setFilters(current => ({ ...current, [name]: value }))
  }

  function clearFilters() {
    resetCancellation()
    setFilters({ ...emptyFilters })
    setStatus('loading')
    setSelectedId(null)
    setSelectedRequest(null)
    setDetailStatus('idle')
    setPage(1)
  }

  function changePage(nextPage) {
    resetCancellation()
    setPage(nextPage)
    setSelectedId(null)
    setSelectedRequest(null)
    setDetailStatus('idle')
  }

  function resetCancellation() {
    setCancelOpen(false)
    setCancelError('')
    setCancelSuccess(false)
  }

  async function cancelRequest() {
    if (!selected || cancelBusyRef.current) return
    const requestId = selected.id_pedido
    cancelBusyRef.current = true
    setCancelBusy(true)
    setCancelError('')
    try {
      const response = await fetch(`${api}/api/pedidos/${requestId}/cancelar`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (!response.ok) {
        if (response.status === 409) {
          setCancelOpen(false)
          const current = await fetch(`${api}/api/pedidos/${requestId}`, { headers: { Authorization: `Bearer ${token}` } })
          if (current.ok) {
            const latest = await current.json()
            if (latest.pedido) setSelectedRequest(previous => previous?.id_pedido === requestId ? latest.pedido : previous)
          }
          setListRefresh(value => value + 1)
        }
        throw new Error(data?.error?.message || 'Não foi possível cancelar o pedido.')
      }
      if (data?.pedido?.estado !== 'cancelado') throw new Error('Resposta inesperada do servidor. Atualize os pedidos antes de tentar novamente.')
      setSelectedRequest(previous => previous?.id_pedido === requestId ? { ...previous, estado: 'cancelado' } : previous)
      setCancelOpen(false)
      setCancelSuccess(true)
      setStatus('loading')
      setListRefresh(value => value + 1)
    } catch (error) {
      setCancelError(error instanceof TypeError ? 'Não foi possível comunicar com o servidor. Tente novamente.' : error instanceof SyntaxError ? 'Resposta inesperada do servidor. Consulte os pedidos antes de tentar novamente.' : error.message || 'Não foi possível cancelar o pedido.')
    } finally {
      cancelBusyRef.current = false
      setCancelBusy(false)
    }
  }

  return <section className="requests-card">
    {id && detailStatus === 'error' && <p className="requests-message" role="alert">Não foi possível carregar o pedido #{id}. <a href="/requests">Voltar aos pedidos</a></p>}
    <div className="requests-intro">
      <h2>Lista de pedidos</h2>
      {status === 'ready' && <span className="requests-count">{requests.length} {requests.length === 1 ? 'pedido' : 'pedidos'}</span>}
    </div>
    <aside className="requests-filters" aria-label="Filtros de pedidos">
      <h3>Filtros</h3><p>A lista atualiza automaticamente.</p>
      <label>Estado
        <select value={filters.estado} onChange={event => changeFilter('estado', event.target.value)}>
          <option value="">Todos</option>
          {Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>Urgência
        <select value={filters.urgencia} onChange={event => changeFilter('urgencia', event.target.value)}>
          <option value="">Todas</option>
          {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label>Software
        <select value={filters.software_id} onChange={event => changeFilter('software_id', event.target.value)} disabled={softwareError}>
          <option value="">Todos</option>
          {software.map(item => <option key={item.id_software} value={item.id_software}>{item.nome}{item.versao ? ` — ${item.versao}` : ''}</option>)}
        </select>
      </label>
      <button className="requests-clear" type="button" onClick={clearFilters} disabled={!hasFilters}>Limpar filtros</button>
    </aside>
    <div className="requests-results">
    {softwareError && <p className="requests-message requests-warning" role="alert">Não foi possível carregar os softwares.</p>}
    {status === 'loading' && <p className="requests-message" role="status">A carregar pedidos…</p>}
    {status === 'error' && <p className="requests-message" role="alert">Não foi possível carregar os pedidos.</p>}
    {status === 'ready' && requests.length === 0 && <p className="requests-message">{hasFilters ? 'Não há pedidos com estes filtros.' : 'Ainda não existem pedidos.'}</p>}
    {status === 'ready' && requests.length > 0 && <div className="requests-list"><div className="requests-table-wrap" key={page}><table className="requests-table" aria-label="Pedidos">
      <thead><tr><th scope="col">N.º</th><th scope="col">Tipo</th><th scope="col">Estado</th><th scope="col">Urgência</th><th scope="col">Software</th><th scope="col">Criação</th></tr></thead>
      <tbody>{visibleRequests.map(request => <tr key={request.id_pedido} className={selectedId === request.id_pedido ? 'selected' : ''} aria-selected={selectedId === request.id_pedido} tabIndex={0} onClick={() => selectRequest(request.id_pedido)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectRequest(request.id_pedido) } }}>
        <td>{request.id_pedido}</td>
        <td>{types[request.tipo] || request.tipo}</td><td><span className={`request-state request-state-${request.estado}`}>{states[request.estado] || request.estado}</span></td><td><span className={`request-urgency request-urgency-${request.urgencia}`}>{request.urgencia}</span></td><td>{request.nome_software}</td><td>{date(request.data_criacao_pedido)}</td>
      </tr>)}</tbody>
    </table></div>
      {pageCount > 1 && <nav className="requests-pagination" aria-label="Paginação de pedidos">
        <span>A mostrar {pageStart + 1}–{Math.min(pageStart + pageSize, requests.length)} de {requests.length}</span>
        <div className="requests-pagination-controls">
          <button className="requests-pagination-arrow" type="button" aria-label="Página anterior" onClick={() => changePage(page - 1)} disabled={page === 1}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m10 3-5 5 5 5" /></svg></button>
          <div className="requests-pagination-pages">{pageNumbers.map(number => <button key={number} type="button" aria-label={`Página ${number}`} aria-current={page === number ? 'page' : undefined} onClick={() => changePage(number)}>{number}</button>)}{pageCount > page + 2 && <span aria-hidden="true">…</span>}{pageCount > page + 1 && <button type="button" aria-label={`Última página, ${pageCount}`} onClick={() => changePage(pageCount)}>{pageCount}</button>}</div>
          <button className="requests-pagination-arrow" type="button" aria-label="Página seguinte" onClick={() => changePage(page + 1)} disabled={page === pageCount}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 3 5 5-5 5" /></svg></button>
        </div>
      </nav>}
    </div>}
    </div>
    <dialog ref={detailRef} className="request-drawer" aria-labelledby="request-drawer-title" onCancel={event => { if (cancelBusy) event.preventDefault() }} onClose={() => {
      if (id) { window.location.assign('/requests'); return }
      resetCancellation()
      setSelectedId(null)
      setSelectedRequest(null)
      setDetailStatus('idle')
    }} onPointerDown={event => {
      const bounds = event.currentTarget.getBoundingClientRect()
      if (!cancelBusy && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) event.currentTarget.close()
    }}>
      {detailStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar detalhes do pedido…</p>}
      {detailStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar os detalhes do pedido.</p>}
      {selected && <>
        <div className="request-drawer-header">
          <div className="request-drawer-heading"><span className="request-drawer-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8 4-8 4-8-4 8-4ZM4 12l8 4 8-4M4 17l8 4 8-4" /></svg></span><div><h2 id="request-drawer-title">Detalhes do pedido</h2><span>Pedido #{selected.id_pedido}</span></div></div>
          <button className="request-drawer-close" type="button" aria-label="Fechar detalhe" disabled={cancelBusy} onClick={() => detailRef.current?.close()}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3 3 13" /></svg></button>
        </div>
        <div className={`request-drawer-summary request-drawer-summary-${selected.estado}`}><div><span className="requests-eyebrow">ESTADO ATUAL</span><strong>{states[selected.estado] || selected.estado}</strong></div><span className={`request-urgency request-urgency-${selected.urgencia}`}>Urgência {selected.urgencia}</span></div>
        {user?.perfil === 'tecnico' && ['pendente', 'em_analise', 'em_execucao'].includes(selected.estado) && <a className="request-state-open" href={`/requests/${selected.id_pedido}/state`}>Atualizar estado do pedido</a>}
        <section className="request-drawer-section">
          <div className="request-drawer-section-heading"><h3>Pedido</h3>{selected.estado === 'pendente' && user?.perfil === 'colaborador' && Number(selected.id_colaborador) === Number(user.id_utilizador) && !cancelOpen && <button className="request-cancel-trigger" type="button" onClick={() => { setCancelError(''); setCancelOpen(true) }}>Cancelar pedido</button>}</div>
          {cancelOpen && <section className="request-cancel-confirmation" aria-labelledby="request-cancel-title">
            <div className="request-cancel-heading"><div><h3 id="request-cancel-title">Cancelar este pedido?</h3><p>O pedido deixará de estar ativo.</p></div><button type="button" aria-label="Fechar confirmação" disabled={cancelBusy} onClick={() => setCancelOpen(false)}>×</button></div>
            <button className="request-cancel-confirm" type="button" disabled={cancelBusy} onClick={cancelRequest}>{cancelBusy ? 'A cancelar…' : 'Confirmar cancelamento'}</button>
          </section>}
          {cancelError && <p className="request-cancel-message request-cancel-error" role="alert">{cancelError}</p>}
          {cancelSuccess && <p className="request-cancel-message" role="status">Pedido cancelado.</p>}
          <dl>
          <div><dt>Software</dt><dd>{selected.nome_software}</dd></div>
          <div><dt>Versão</dt><dd>{selected.versao_pretendida || selected.versao_software || 'Não especificada'}</dd></div>
          <div><dt>Tipo</dt><dd>{types[selected.tipo] || selected.tipo}</dd></div>
          <div><dt>Data de criação</dt><dd>{date(selected.data_criacao_pedido)}</dd></div>
        </dl></section>
        <section className="request-drawer-section"><h3>Pessoas</h3><dl>
          <div><dt>Colaborador</dt><dd>{selected.nome_colaborador}</dd></div>
          <div><dt>Técnico</dt><dd>{selected.nome_tecnico || 'Por atribuir'}</dd></div>
        </dl></section>
        <section className="request-drawer-section"><h3>Intervenções{interventionStatus === 'ready' ? ` (${interventions.length})` : ''}</h3>
          {interventionStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar intervenções…</p>}
          {interventionStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar as intervenções.</p>}
          {interventionStatus === 'ready' && interventions.length === 0 && <p className="request-drawer-note">Sem intervenções para este pedido.</p>}
          {interventionStatus === 'ready' && interventions.length > 0 && <ol className="request-interventions">{interventions.slice(0, showAllInterventions ? undefined : 3).map(item => <li key={item.id_intervencao}><time dateTime={item.data_hora}>{dateTime(item.data_hora)}</time><p>{item.descricao || 'Sem descrição.'}</p></li>)}</ol>}
          {interventionStatus === 'ready' && interventions.length > 3 && <button className="request-interventions-more" type="button" onClick={() => setShowAllInterventions(value => !value)}>{showAllInterventions ? 'Mostrar menos' : `Ver mais ${interventions.length - 3}`}</button>}
        </section>
        <section className="request-drawer-section"><h3>Agendamentos{appointmentStatus === 'ready' ? ` (${appointments.length})` : ''}</h3>
          {appointmentStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar agendamentos…</p>}
          {appointmentStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar os agendamentos.</p>}
          {appointmentStatus === 'ready' && appointments.length === 0 && <p className="request-drawer-note">Sem agendamentos para este pedido.</p>}
          {appointmentStatus === 'ready' && appointments.length > 0 && <ol className="request-appointments">{appointments.map(item => <li key={item.id_agendamento}>
            <div className="request-appointment-heading"><strong>{appointmentTypes[item.tipo] || item.tipo}</strong><span className={`request-appointment-state request-appointment-state-${item.estado}`}>{appointmentStates[item.estado] || item.estado}</span></div>
            <time dateTime={item.data_hora}>{dateTime(item.data_hora)}</time>
            <p>{item.local || 'Local por definir'}</p>
            {item.nome_responsavel && <small>Responsável: {item.nome_responsavel}</small>}
          </li>)}</ol>}
        </section>
      </>}
    </dialog>
  </section>
}

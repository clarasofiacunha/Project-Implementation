import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import RequestDetail from '../../components/RequestDetail.jsx'
import { date, states, types } from './requestLabels.js'

const api = import.meta.env.VITE_API_URL || ''
const pageSize = 10
const emptyFilters = { estado: '', urgencia: '', software_id: '', colaborador: '', atribuicao: '', tecnico_id: '' }
const activeStates = ['pendente', 'em_analise', 'em_execucao']
const activeStateOrder = { em_execucao: 0, em_analise: 1, pendente: 2 }


function searchName(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-PT')
}


export default function RequestsPage({ id, onlyMine = false }) {
  const { token, user } = useAuth()
  const [filters, setFilters] = useState(() => {
    const params = new URLSearchParams(location.search)
    const queryFilters = Object.fromEntries(Object.keys(emptyFilters)
      .map(name => [name, params.get(name) || ''])
      .filter(([name, value]) => value && !(user?.perfil === 'administrador' && name === 'colaborador')))
    return { ...emptyFilters, ...(onlyMine ? { responsavel: 'meu', estado: 'ativos' } : {}), ...queryFilters }
  })
  const [software, setSoftware] = useState([])
  const [softwareError, setSoftwareError] = useState(false)
  const [requests, setRequests] = useState([])
  // Todos os pedidos, sem filtros: os cartões do topo mostram sempre o panorama geral
  const [allRequests, setAllRequests] = useState([])
  const [peopleSearch, setPeopleSearch] = useState(() => user?.perfil === 'administrador' ? new URLSearchParams(location.search).get('colaborador') || '' : '')
  const [status, setStatus] = useState('loading')
  const [selectedId, setSelectedId] = useState(() => id ? Number(id) : null)
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [filterToast, setFilterToast] = useState('')
  const [filterToastLeaving, setFilterToastLeaving] = useState(false)

  useEffect(() => {
    setSelectedId(id ? Number(id) : null)
  }, [id])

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
    const params = new URLSearchParams(Object.entries(filters).filter(([name, value]) => value && !(name === 'estado' && value === 'ativos') && !(onlyMine && name === 'responsavel' && filters.atribuicao === 'por_atribuir')))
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
        const filteredRequests = filters.atribuicao === 'por_atribuir'
          ? data.pedidos.filter(request => request.id_tecnico == null && activeStates.includes(request.estado))
          : filters.estado === 'ativos'
            ? data.pedidos
              .filter(request => activeStates.includes(request.estado))
              .sort((first, second) => activeStateOrder[first.estado] - activeStateOrder[second.estado] || second.urgencia - first.urgencia || new Date(second.data_criacao_pedido) - new Date(first.data_criacao_pedido))
            : data.pedidos
        setRequests(filteredRequests)
        setStatus('ready')
      })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [token, filters, revision, onlyMine])

  // Sem filtros, a lista já tem todos os pedidos; só é preciso pedir a lista completa quando há filtros
  const unfiltered = Object.values(filters).every(value => !value)

  useEffect(() => {
    if (onlyMine || unfiltered) return undefined
    const controller = new AbortController()
    fetch(`${api}/api/pedidos`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Pedidos indisponíveis')
        return response.json()
      })
      .then(data => { if (Array.isArray(data.pedidos)) setAllRequests(data.pedidos) })
      .catch(() => {})
    return () => controller.abort()
  }, [token, revision, onlyMine, unfiltered])

  const hasFilters = Boolean(peopleSearch.trim()) || Object.entries(filters).some(([name, value]) => name !== 'responsavel' && !(onlyMine && name === 'estado' && value === 'ativos') && Boolean(value))
  const showsTechnician = !onlyMine && ['administrador', 'tecnico'].includes(user?.perfil)
  const technicianFilterName = new URLSearchParams(location.search).get('tecnico')
  const displayedRequests = user?.perfil === 'administrador' && peopleSearch.trim()
    ? requests.filter(request => [request.nome_tecnico, request.nome_colaborador].some(name => searchName(name || '').includes(searchName(peopleSearch.trim()))))
    : requests
  const totalBy = predicate => (unfiltered ? requests : allRequests).filter(predicate).length
  // Iguais aos indicadores da página inicial: totais gerais, só informativos
  const kpis = user?.perfil === 'administrador'
    ? [
        { label: 'Por atribuir', value: totalBy(request => request.id_tecnico == null && activeStates.includes(request.estado)) },
        { label: 'Urgência muito alta', value: totalBy(request => request.urgencia === 5 && activeStates.includes(request.estado)) },
        { label: 'Em execução', value: totalBy(request => request.estado === 'em_execucao') },
      ]
    : user?.perfil === 'tecnico'
      ? [
          { label: 'Por atribuir', value: totalBy(request => request.id_tecnico == null && activeStates.includes(request.estado)) },
          { label: 'Os meus ativos', value: totalBy(request => Number(request.id_tecnico) === Number(user.id_utilizador) && activeStates.includes(request.estado)) },
          { label: 'Em execução', value: totalBy(request => request.estado === 'em_execucao') },
        ]
      : [
          { label: 'Pendentes', value: totalBy(request => request.estado === 'pendente') },
          { label: 'Em análise', value: totalBy(request => request.estado === 'em_analise') },
          { label: 'Em execução', value: totalBy(request => request.estado === 'em_execucao') },
        ]
  const pageCount = Math.ceil(displayedRequests.length / pageSize)
  const pageStart = (page - 1) * pageSize
  const visibleRequests = displayedRequests.slice(pageStart, pageStart + pageSize)
  const pageNumbers = [page - 1, page, page + 1].filter(number => number >= 1 && number <= pageCount)


  useEffect(() => {
    if (!filters.tecnico_id) return undefined
    setFilterToastLeaving(false)
    setFilterToast(`A mostrar pedidos atribuídos a ${technicianFilterName || 'técnico selecionado'}.`)
    const leaveTimer = window.setTimeout(() => setFilterToastLeaving(true), 3600)
    const closeTimer = window.setTimeout(() => {
      setFilterToast('')
      setFilterToastLeaving(false)
    }, 4000)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(closeTimer)
    }
  }, [filters.tecnico_id, technicianFilterName])


  function selectRequest(id) {
    setSelectedId(id)
    if (location.pathname !== `/requests/${id}`) {
      window.history.pushState(onlyMine ? { from: '/my-requests' } : {}, '', `/requests/${id}${location.search}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }


  function closeDetail() {
    setSelectedId(null)
    if (/^\/requests\/[1-9]\d*$/.test(location.pathname)) {
      window.history.pushState({}, '', `${onlyMine ? '/my-requests' : '/requests'}${location.search}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  function changeFilter(name, value) {
    setSelectedId(null)
    setPage(1)
    setStatus('loading')
    setFilters(current => ({ ...current, [name]: value }))
  }

  function changePeopleSearch(value) {
    setSelectedId(null)
    setPage(1)
    setPeopleSearch(value)
  }

  function clearFilters() {
    window.history.replaceState({}, '', location.pathname)
    setFilters(onlyMine ? { ...emptyFilters, responsavel: 'meu', estado: 'ativos' } : { ...emptyFilters })
    setPeopleSearch('')
    setStatus('loading')
    setSelectedId(null)
    setPage(1)
  }

  function changePage(nextPage) {
    setPage(nextPage)
    setSelectedId(null)
  }

  return <>
    {!onlyMine && status === 'ready' && <div className="requests-kpis requests-kpis-page" aria-label="Indicadores dos pedidos">{kpis.map(kpi => <article key={kpi.label}><span>{kpi.label}</span><strong>{kpi.value}</strong></article>)}</div>}
    <section className="requests-card">
    <div className="requests-intro">
      <h2>{onlyMine ? 'Os meus pedidos' : 'Lista de pedidos'}</h2>
      {status === 'ready' && <span className="requests-count">{displayedRequests.length} {displayedRequests.length === 1 ? 'pedido' : 'pedidos'}</span>}
    </div>
    <aside className="requests-filters" aria-label="Filtros de pedidos">
      <h3>Filtros</h3>
      <label>Estado
        <select value={filters.estado} onChange={event => changeFilter('estado', event.target.value)}>
          {onlyMine && <option value="ativos">Ativos</option>}
          <option value="">Todos</option>
          {!onlyMine && <option value="ativos">Ativos</option>}
          {Object.entries(states).filter(([value]) => !onlyMine || activeStates.includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {user?.perfil === 'tecnico' && <label>Atribuição
        <select value={filters.atribuicao} onChange={event => changeFilter('atribuicao', event.target.value)}>
          <option value="">{onlyMine ? 'Os meus pedidos' : 'Todos os pedidos'}</option>
          <option value="por_atribuir">Por atribuir</option>
          {!onlyMine && <option value="outros">Atribuídos a outro técnico</option>}
        </select>
      </label>}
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
      {user?.perfil === 'tecnico' && <label>Colaborador
        <input type="search" value={filters.colaborador} placeholder="Pesquisar por nome" onChange={event => changeFilter('colaborador', event.target.value)} />
      </label>}
      {user?.perfil === 'administrador' && <label>Técnico ou colaborador
        <input type="search" value={peopleSearch} placeholder="Pesquisar por nome" onChange={event => changePeopleSearch(event.target.value)} />
      </label>}
      <button className="requests-clear" type="button" onClick={clearFilters} disabled={!hasFilters}>Limpar filtros</button>
    </aside>
    <div className="requests-results">
    {softwareError && <p className="requests-message requests-warning" role="alert">Não foi possível carregar os softwares.</p>}
    {status === 'loading' && <p className="requests-message" role="status">A carregar pedidos…</p>}
    {status === 'error' && <p className="requests-message" role="alert">Não foi possível carregar os pedidos.</p>}
    {status === 'ready' && displayedRequests.length === 0 && <p className="requests-message">{hasFilters ? 'Não há pedidos com estes filtros.' : 'Ainda não existem pedidos.'}</p>}
    {status === 'ready' && displayedRequests.length > 0 && <div className="requests-list"><div className="requests-table-wrap" key={page}><table className="requests-table" aria-label="Pedidos">
      <thead><tr><th scope="col">N.º</th><th scope="col">Tipo</th><th scope="col">Estado</th><th scope="col">Urgência</th><th scope="col">Software</th>{showsTechnician && <th scope="col">Técnico</th>}<th scope="col">Criação</th></tr></thead>
      <tbody>{visibleRequests.map(request => <tr key={request.id_pedido} className={selectedId === request.id_pedido ? 'selected' : ''} aria-selected={selectedId === request.id_pedido} tabIndex={0} onClick={() => selectRequest(request.id_pedido)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectRequest(request.id_pedido) } }}>
        <td>{request.id_pedido}</td>
        <td>{types[request.tipo] || request.tipo}</td><td><span className={`request-state request-state-${request.estado}`}>{states[request.estado] || request.estado}</span></td><td><span className={`request-urgency request-urgency-${request.urgencia}`}>{request.urgencia}</span></td><td>{request.nome_software}</td>{showsTechnician && <td>{request.nome_tecnico || 'Por atribuir'}</td>}<td>{date(request.data_criacao_pedido)}</td>
      </tr>)}</tbody>
    </table></div>
      {pageCount > 1 && <nav className="requests-pagination" aria-label="Paginação de pedidos">
        <span>A mostrar {pageStart + 1}–{Math.min(pageStart + pageSize, displayedRequests.length)} de {displayedRequests.length}</span>
        <div className="requests-pagination-controls">
          <button className="requests-pagination-arrow" type="button" aria-label="Página anterior" onClick={() => changePage(page - 1)} disabled={page === 1}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m10 3-5 5 5 5" /></svg></button>
          <div className="requests-pagination-pages">{pageNumbers.map(number => <button key={number} type="button" aria-label={`Página ${number}`} aria-current={page === number ? 'page' : undefined} onClick={() => changePage(number)}>{number}</button>)}{pageCount > page + 2 && <span aria-hidden="true">…</span>}{pageCount > page + 1 && <button type="button" aria-label={`Última página, ${pageCount}`} onClick={() => changePage(pageCount)}>{pageCount}</button>}</div>
          <button className="requests-pagination-arrow" type="button" aria-label="Página seguinte" onClick={() => changePage(page + 1)} disabled={page === pageCount}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 3 5 5-5 5" /></svg></button>
        </div>
      </nav>}
    </div>}
    </div>
    {selectedId && <RequestDetail key={selectedId} requestId={selectedId} onClose={closeDetail} onChanged={() => setRevision(value => value + 1)} />}
    </section>
    {filterToast && <p className={`request-action-message${filterToastLeaving ? ' request-action-message-leaving' : ''}`} role="status">{filterToast}</p>}
  </>
}

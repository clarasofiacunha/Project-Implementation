import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import RequestDetail from '../../components/RequestDetail.jsx'
import PersonCombobox from '../../components/PersonCombobox.jsx'
import DateRangeSlider from '../../components/DateRangeSlider.jsx'
import SegmentedControl from '../../components/SegmentedControl.jsx'
import { activeStates, requestStates as states, requestTypes as types } from '../../labels.js'
import { dayNumber, formatDate as date } from '../../format.js'
import { requestKpis } from '../../requestKpis.js'
import { apiRequest } from '../../services/api.js'
import FiltersBar from '../../components/FiltersBar.jsx'

const pageSize = 10
const emptyFilters = { estado: '', tipo: '', urgencia: '', software_id: '', atribuicao: '', tecnico_id: '' }
const activeStateOrder = { em_execucao: 0, em_analise: 1, pendente: 2 }



// Ordenações da lista (por defeito, os mais recentes primeiro)
const sortOptions = [
  { value: 'recentes', label: 'Mais recentes' },
  { value: 'antigos', label: 'Mais antigos' },
  { value: 'urgencia', label: 'Urgência (mais alta primeiro)' },
  { value: 'estado', label: 'Estado do pedido' },
  { value: 'software', label: 'Software (A–Z)' },
  { value: 'tecnico', label: 'Técnico (A–Z)', staffOnly: true },
]
const stateOrder = { pendente: 0, em_analise: 1, em_execucao: 2, concluido: 3, cancelado: 4, recusado: 5 }
const byDateDesc = (first, second) => new Date(second.data_criacao_pedido) - new Date(first.data_criacao_pedido)
const byName = field => (first, second) => (first[field] || '\uffff').localeCompare(second[field] || '\uffff', 'pt-PT')
const comparators = {
  recentes: byDateDesc,
  antigos: (first, second) => byDateDesc(second, first),
  urgencia: (first, second) => second.urgencia - first.urgencia || byDateDesc(first, second),
  estado: (first, second) => stateOrder[first.estado] - stateOrder[second.estado] || second.urgencia - first.urgencia || byDateDesc(first, second),
  software: (first, second) => byName('nome_software')(first, second) || byDateDesc(first, second),
  // Pedidos sem técnico ficam no fim
  tecnico: (first, second) => byName('nome_tecnico')(first, second) || byDateDesc(first, second),
}

// Pessoas distintas de uma lista de pedidos, por ordem alfabética
function uniquePeople(requests, idField, nameField) {
  const people = new Map()
  for (const request of requests) {
    if (request[idField] != null && request[nameField]) people.set(String(request[idField]), request[nameField])
  }
  return [...people].map(([id, nome]) => ({ id, nome })).sort((first, second) => first.nome.localeCompare(second.nome, 'pt-PT'))
}

export default function RequestsPage({ id, onlyMine = false }) {
  const { token, user } = useAuth()
  const [filters, setFilters] = useState(() => {
    const params = new URLSearchParams(location.search)
    const queryFilters = Object.fromEntries(Object.keys(emptyFilters)
      .map(name => [name, params.get(name) || ''])
      .filter(([, value]) => value))
    return { ...emptyFilters, ...(onlyMine ? { responsavel: 'meu', estado: 'ativos' } : {}), ...queryFilters }
  })
  const [software, setSoftware] = useState([])
  const [softwareError, setSoftwareError] = useState(false)
  const [requests, setRequests] = useState([])
  // Todos os pedidos, sem filtros: os cartões do topo mostram sempre o panorama geral
  const [allRequests, setAllRequests] = useState([])
  const [collaboratorId, setCollaboratorId] = useState(() => new URLSearchParams(location.search).get('colaborador_id') || '')
  const [sortBy, setSortBy] = useState('recentes')
  // Intervalo de datas de criação [desde, até] em dias; null = todas as datas
  const [dateRange, setDateRange] = useState(null)
  const [status, setStatus] = useState('loading')
  const [selectedId, setSelectedId] = useState(() => id ? Number(id) : null)
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    setSelectedId(id ? Number(id) : null)
  }, [id])

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(token, `/software`, { signal: controller.signal, errorMessage: 'Software indisponível' })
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
    apiRequest(token, `/api/pedidos${params.size ? `?${params}` : ''}`, { signal: controller.signal, errorMessage: 'Pedidos indisponíveis' })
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
    apiRequest(token, `/api/pedidos`, { signal: controller.signal, errorMessage: 'Pedidos indisponíveis' })
      .then(data => { if (Array.isArray(data.pedidos)) setAllRequests(data.pedidos) })
      .catch(() => {})
    return () => controller.abort()
  }, [token, revision, onlyMine, unfiltered])

  const hasFilters = Boolean(collaboratorId) || Boolean(dateRange) || Object.entries(filters).some(([name, value]) => name !== 'responsavel' && !(onlyMine && name === 'estado' && value === 'ativos') && Boolean(value))
  const showsTechnician = !onlyMine && ['administrador', 'tecnico'].includes(user?.perfil)
  // Pessoas e datas para os filtros: todos os pedidos (não só os filtrados), por ordem alfabética
  const peopleSource = onlyMine || unfiltered ? requests : allRequests
  const creationDays = peopleSource.map(request => dayNumber(request.data_criacao_pedido))
  const dayBounds = creationDays.length ? [Math.min(...creationDays), Math.max(...creationDays)] : null
  const shownRange = dayBounds && (dateRange
    ? [Math.max(dateRange[0], dayBounds[0]), Math.min(dateRange[1], dayBounds[1])]
    : dayBounds)
  const displayedRequests = requests.filter(request =>
    (!collaboratorId || String(request.id_colaborador) === collaboratorId) &&
    (!dateRange || (dayNumber(request.data_criacao_pedido) >= dateRange[0] && dayNumber(request.data_criacao_pedido) <= dateRange[1])))
  const technicianOptions = uniquePeople(peopleSource, 'id_tecnico', 'nome_tecnico')
  const collaboratorOptions = uniquePeople(peopleSource, 'id_colaborador', 'nome_colaborador')
  const technicianValue = filters.atribuicao === 'por_atribuir' && user?.perfil === 'administrador' ? 'nenhum' : filters.tecnico_id
  // Iguais aos indicadores da página inicial: totais gerais, só informativos
  const kpis = requestKpis(user, unfiltered ? requests : allRequests)
  const sortedRequests = comparators[sortBy] ? [...displayedRequests].sort(comparators[sortBy]) : displayedRequests
  const pageCount = Math.ceil(sortedRequests.length / pageSize)
  const pageStart = (page - 1) * pageSize
  const visibleRequests = sortedRequests.slice(pageStart, pageStart + pageSize)
  const pageNumbers = [page - 1, page, page + 1].filter(number => number >= 1 && number <= pageCount)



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

  function changeSort(value) {
    setSelectedId(null)
    setPage(1)
    setSortBy(value)
  }

  function changeDateRange(range) {
    setSelectedId(null)
    setPage(1)
    // O intervalo completo é o mesmo que não filtrar
    setDateRange(dayBounds && range[0] <= dayBounds[0] && range[1] >= dayBounds[1] ? null : range)
  }

  function changeCollaborator(value) {
    setSelectedId(null)
    setPage(1)
    setCollaboratorId(value)
  }

  // Técnico (administrador): um técnico, "Por atribuir" ou todos
  function changeTechnician(value) {
    setSelectedId(null)
    setPage(1)
    setStatus('loading')
    setFilters(current => ({ ...current, tecnico_id: value && value !== 'nenhum' ? value : '', atribuicao: value === 'nenhum' ? 'por_atribuir' : '' }))
  }

  function clearFilters() {
    window.history.replaceState({}, '', location.pathname)
    setFilters(onlyMine ? { ...emptyFilters, responsavel: 'meu', estado: 'ativos' } : { ...emptyFilters })
    setCollaboratorId('')
    setDateRange(null)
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
    <section className="requests-card requests-card-stacked">
    <div className="requests-intro">
      <h2>{onlyMine ? 'Os meus pedidos' : 'Lista de pedidos'}</h2>
      {status === 'ready' && <span className="requests-count">{displayedRequests.length} {displayedRequests.length === 1 ? 'pedido' : 'pedidos'}</span>}
    </div>
    <FiltersBar label="Filtros de pedidos" onClear={clearFilters} canClear={hasFilters}>
      <label>Ordenar por
        <select value={sortBy} onChange={event => changeSort(event.target.value)}>
          {sortOptions.filter(option => !option.staffOnly || showsTechnician).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <div className="requests-filter-group">
        <span id="requests-filter-tipo">Tipo</span>
        <SegmentedControl name="filtro-tipo" labelledBy="requests-filter-tipo" value={filters.tipo} onChange={value => changeFilter('tipo', value)}
          options={[{ value: '', label: 'Todos' }, ...Object.entries(types).map(([value, label]) => ({ value, label }))]} />
      </div>
      <label>Estado
        <select value={filters.estado} onChange={event => changeFilter('estado', event.target.value)}>
          {onlyMine && <option value="ativos">Ativos</option>}
          <option value="">Todos</option>
          {!onlyMine && <option value="ativos">Ativos</option>}
          {Object.entries(states).filter(([value]) => !onlyMine || activeStates.includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {user?.perfil === 'tecnico' && onlyMine && <label>Atribuição
        <select value={filters.atribuicao} onChange={event => changeFilter('atribuicao', event.target.value)}>
          <option value="">Os meus pedidos</option>
          <option value="por_atribuir">Por atribuir</option>
        </select>
      </label>}
      {user?.perfil === 'tecnico' && !onlyMine && <div className="requests-filter-group">
        <span id="requests-filter-atribuicao">Pedidos</span>
        {/* O técnico só vê os seus pedidos e os pendentes disponíveis (sem técnico) */}
        <SegmentedControl name="filtro-atribuicao" labelledBy="requests-filter-atribuicao" value={filters.atribuicao} onChange={value => changeFilter('atribuicao', value)}
          options={[{ value: '', label: 'Todos' }, { value: 'meus', label: 'Os meus' }, { value: 'por_atribuir', label: 'Disponíveis' }]} />
      </div>}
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
      {user?.perfil === 'administrador' && <label>Técnico
        <select value={technicianValue} onChange={event => changeTechnician(event.target.value)}>
          <option value="">Todos</option>
          <option value="nenhum">Por atribuir</option>
          {technicianOptions.map(person => <option key={person.id} value={person.id}>{person.nome}</option>)}
        </select>
      </label>}
      {['administrador', 'tecnico'].includes(user?.perfil) && <label>Colaborador
        <PersonCombobox options={collaboratorOptions} value={collaboratorId} onChange={changeCollaborator} />
      </label>}
      {shownRange && <div className="requests-date-filter">
        <span>Data de criação</span>
        <DateRangeSlider min={dayBounds[0]} max={dayBounds[1]} value={shownRange} onChange={changeDateRange} />
      </div>}
    </FiltersBar>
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
  </>
}

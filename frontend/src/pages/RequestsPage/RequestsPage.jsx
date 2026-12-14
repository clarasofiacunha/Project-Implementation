import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

const api = import.meta.env.VITE_API_URL || ''
const pageSize = 10
const emptyFilters = { estado: '', urgencia: '', software_id: '', colaborador: '', atribuicao: '', tecnico_id: '' }
const activeStates = ['pendente', 'em_analise', 'em_execucao']
const activeStateOrder = { em_execucao: 0, em_analise: 1, pendente: 2 }
const states = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  em_execucao: 'Em execução',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  recusado: 'Recusado',
}
const types = { instalacao: 'Instalação', ativacao: 'Ativação' }
const appointmentTypes = { levantamento: 'Levantamento', entrega: 'Entrega' }
const appointmentStates = { agendado: 'A aguardar resposta', aceite: 'Aceite', recusado: 'Recusado', realizado: 'Realizado', cancelado: 'Cancelado' }
const nextStates = { pendente: ['em_analise'], em_analise: ['em_execucao', 'recusado'], em_execucao: ['concluido'] }
const managementTitles = { estado: 'Alterar estado', intervencao: 'Nova intervenção', editarIntervencao: 'Editar intervenção', agendamento: 'Novo agendamento', editarAgendamento: 'Editar agendamento' }
const softwareIcons = { 'Microsoft 365': 'microsoft365', 'Visual Studio Code': 'vscode', 'Power BI Desktop': 'powerbi', 'Adobe Acrobat Reader': 'acrobat', 'Zoom Workplace': 'zoom', Jira: 'jira', Confluence: 'confluence', 'GitHub Desktop': 'github', Figma: 'figma', Notion: 'notion', Slack: 'slack', 'Docker Desktop': 'docker' }

function date(value) {
  return value ? new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short' }).format(new Date(value)) : '—'
}

function dateTime(value) {
  return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}

function duration(milliseconds) {
  if (milliseconds == null) return 'Por determinar'
  const minutes = Math.round(Number(milliseconds) / 60000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  return [days && `${days} d`, hours && `${hours} h`, (rest || (!days && !hours)) && `${rest} min`].filter(Boolean).join(' ')
}

function searchName(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-PT')
}

function resolutionLabel(request) {
  if (request.duracao_resolucao_ms != null) return duration(request.duracao_resolucao_ms)
  if (request.estado === 'concluido') return 'Sem data de conclusão'
  if (['cancelado', 'recusado'].includes(request.estado)) return 'Não aplicável'
  return 'A decorrer'
}

function dateValue(value) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

function dateFromValue(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function displayDate(value) {
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

function parseDate(value) {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!match) return null
  const [, day, month, year] = match
  const parsed = new Date(Number(year), Number(month) - 1, Number(day))
  return parsed.getFullYear() === Number(year) && parsed.getMonth() === Number(month) - 1 && parsed.getDate() === Number(day) ? dateValue(parsed) : null
}

function parseTime(value) {
  const match = value.trim().match(/^(\d{2}):(\d{2})$/)
  if (!match) return null
  const [, hour, minute] = match
  return Number(hour) < 24 && Number(minute) < 60 ? `${hour}:${minute}` : null
}

function AppointmentTime({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef(null)
  const [hour = '00', minute = '00'] = (value || '00:00').split(':')

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [])

  function commitInput(event) {
    const parsed = parseTime(event.currentTarget.value)
    event.currentTarget.value = parsed || value || ''
    if (parsed) onChange(parsed)
  }

  function selectHour(nextHour) {
    onChange(`${nextHour}:${minute}`)
  }

  function selectMinute(nextMinute) {
    onChange(`${hour}:${nextMinute}`)
  }

  return <div className="appointment-time" ref={rootRef}>
    <div className="appointment-time-control">
      <input key={value || 'empty'} type="text" inputMode="numeric" placeholder="hh:mm" defaultValue={value} aria-label="Hora do agendamento" onBlur={commitInput} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } }} />
      <button className="appointment-time-toggle" type="button" aria-label="Abrir seletor de hora" aria-haspopup="dialog" aria-expanded={isOpen} onClick={() => setIsOpen(open => !open)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></svg></button>
    </div>
    {isOpen && <div className="appointment-time-popover" role="dialog" aria-label="Escolher hora">
      <div><strong>Hora</strong><div className="appointment-time-options appointment-hour-options">{Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0')).map(option => <button className={option === hour ? 'selected' : ''} type="button" key={option} onClick={() => selectHour(option)}>{option}</button>)}</div></div>
      <div><strong>Min.</strong><div className="appointment-time-options appointment-minute-options">{['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map(option => <button className={option === minute ? 'selected' : ''} type="button" key={option} onClick={() => selectMinute(option)}>{option}</button>)}</div></div>
      <button className="appointment-time-close" type="button" onClick={() => setIsOpen(false)}>Concluído</button>
    </div>}
  </div>
}

function AppointmentCalendar({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef(null)
  const [currentDate] = useState(() => new Date())
  const [month, setMonth] = useState(() => value ? dateFromValue(value) : new Date())
  const today = dateValue(currentDate)
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - ((firstDay.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
  const monthLabel = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' }).format(month)

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [])

  function choose(day) {
    onChange(dateValue(day))
    setMonth(new Date(day.getFullYear(), day.getMonth(), 1))
    setIsOpen(false)
  }

  function commitInput(event) {
    const parsed = parseDate(event.currentTarget.value)
    if (!parsed) {
      event.currentTarget.value = value ? displayDate(value) : ''
      return
    }
    onChange(parsed)
    setMonth(dateFromValue(parsed))
  }

  return <div className="appointment-calendar" ref={rootRef}>
    <div className="appointment-date-control">
      <input key={value || 'empty'} type="text" inputMode="numeric" placeholder="dd/mm/aaaa" defaultValue={value ? displayDate(value) : ''} aria-label="Data do agendamento" onBlur={commitInput} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } }} />
      <button className="appointment-date-toggle" type="button" aria-label="Abrir calendário" aria-haspopup="dialog" aria-expanded={isOpen} onClick={() => setIsOpen(open => !open)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></svg></button>
    </div>
    {isOpen && <div className="appointment-calendar-popover" role="dialog" aria-label="Escolher data">
      <div className="appointment-calendar-header">
        <button type="button" aria-label="Mês anterior" onClick={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() - 1, 1))}>‹</button>
        <strong>{monthLabel}</strong>
        <button type="button" aria-label="Mês seguinte" onClick={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() + 1, 1))}>›</button>
      </div>
      <div className="appointment-calendar-weekdays" aria-hidden="true">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
      <div className="appointment-calendar-days">{days.map(day => {
        const dayValue = dateValue(day)
        const outside = day.getMonth() !== month.getMonth()
        return <button key={dayValue} className={`${outside ? 'outside ' : ''}${dayValue === value ? 'selected ' : ''}${dayValue === today ? 'today' : ''}`} type="button" onClick={() => choose(day)}>{day.getDate()}</button>
      })}</div>
      <button className="appointment-calendar-today" type="button" onClick={() => choose(currentDate)}>Hoje</button>
    </div>}
  </div>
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
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [detailStatus, setDetailStatus] = useState('idle')
  const [appointments, setAppointments] = useState([])
  const [appointmentStatus, setAppointmentStatus] = useState('idle')
  const [interventions, setInterventions] = useState([])
  const [interventionStatus, setInterventionStatus] = useState('idle')
  const [showAllInterventions, setShowAllInterventions] = useState(false)
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [cancelBusy, setCancelBusy] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [action, setAction] = useState('')
  const [actionMessage, setActionMessage] = useState(null)
  const [actionMessageLeaving, setActionMessageLeaving] = useState(false)
  const [managementTab, setManagementTab] = useState('estado')
  const [nextState, setNextState] = useState('')
  const [urgency, setUrgency] = useState('')
  const [refusalReason, setRefusalReason] = useState('')
  const [interventionDescription, setInterventionDescription] = useState('')
  const [editingIntervention, setEditingIntervention] = useState(null)
  const [appointmentType, setAppointmentType] = useState('levantamento')
  const [appointmentDay, setAppointmentDay] = useState('')
  const [appointmentTime, setAppointmentTime] = useState('')
  const [appointmentPlace, setAppointmentPlace] = useState('')
  const [editingAppointment, setEditingAppointment] = useState(null)
  const [technicians, setTechnicians] = useState([])
  const [techniciansStatus, setTechniciansStatus] = useState('idle')
  const [assignedTechnician, setAssignedTechnician] = useState('')
  const [filterToast, setFilterToast] = useState('')
  const [filterToastLeaving, setFilterToastLeaving] = useState(false)
  const detailRef = useRef(null)
  const managementRef = useRef(null)
  const cancelDialogRef = useRef(null)
  const technicianDialogRef = useRef(null)
  const cancelBusyRef = useRef(false)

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

  const selected = selectedRequest
  const canManage = ['tecnico', 'administrador'].includes(user?.perfil) && selected && !['concluido', 'cancelado', 'recusado'].includes(selected.estado)
  const canAssume = user?.perfil === 'tecnico' && canManage && selected.id_tecnico == null
  const canUpdateState = canManage && (Number(selected.id_tecnico) === Number(user?.id_utilizador) || (user?.perfil === 'administrador' && selected.estado === 'em_analise'))
  const canAssignTechnician = user?.perfil === 'administrador' && selected && ((selected.estado === 'pendente' && selected.id_tecnico == null) || selected.estado === 'em_analise')
  const canAddIntervention = user?.perfil === 'tecnico' && canManage && Number(selected.id_tecnico) === Number(user.id_utilizador)
  const pickupAppointment = appointments.find(item => item.tipo === 'levantamento')
  const deliveryAppointment = appointments.find(item => item.tipo === 'entrega')
  const canAddAppointment = user?.perfil === 'tecnico' && canManage && Number(selected.id_tecnico) === Number(user.id_utilizador) && selected.estado === 'em_execucao' && (!pickupAppointment || (pickupAppointment.estado === 'realizado' && !deliveryAppointment))
  const canEditAppointment = user?.perfil === 'tecnico' && canManage && Number(selected.id_tecnico) === Number(user.id_utilizador)
  const canRespondToAppointment = user?.perfil === 'colaborador' && selected && !['cancelado', 'recusado'].includes(selected.estado) && Number(selected.id_colaborador) === Number(user.id_utilizador)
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
      setAppointments([])
      setAppointmentStatus('idle')
      setInterventions([])
      setInterventionStatus('idle')
      return undefined
    }

    const controller = new AbortController()

    setSelectedRequest(current => current?.id_pedido === selectedId ? current : null)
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
        if (!data.pedido || !Array.isArray(data.intervencoes) || !Array.isArray(data.agendamentos)) throw new Error('Resposta inválida')
        setSelectedRequest(data.pedido)
        setInterventions(data.intervencoes)
        setAppointments(data.agendamentos)
        setDetailStatus('ready')
        setInterventionStatus('ready')
        setAppointmentStatus('ready')
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          setDetailStatus('error')
          setInterventionStatus('error')
          setAppointmentStatus('error')
        }
      })

    return () => controller.abort()
  }, [selectedId, token, revision])

  useEffect(() => {
    if (!actionMessage) return undefined
    const leaveTimer = window.setTimeout(() => setActionMessageLeaving(true), 3600)
    const closeTimer = window.setTimeout(() => {
      setActionMessage(null)
      setActionMessageLeaving(false)
    }, 4000)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(closeTimer)
    }
  }, [actionMessage])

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

  function showActionMessage(message) {
    setActionMessageLeaving(false)
    setActionMessage(message)
  }

  function selectRequest(id) {
    if (managementRef.current?.open) managementRef.current.close()
    if (cancelDialogRef.current?.open) cancelDialogRef.current.close()
    if (technicianDialogRef.current?.open) technicianDialogRef.current.close()
    setCancelError('')
    setActionMessage(null)
    setNextState('')
    setUrgency('')
    setRefusalReason('')
    setInterventionDescription('')
    setEditingIntervention(null)
    setAppointmentDay('')
    setAppointmentTime('')
    setAppointmentPlace('')
    setEditingAppointment(null)
    setSelectedRequest(null)
    setDetailStatus('loading')
    setAppointments([])
    setAppointmentStatus('loading')
    setInterventions([])
    setInterventionStatus('loading')
    setShowAllInterventions(false)
    setSelectedId(id)
    if (location.pathname !== `/requests/${id}`) {
      window.history.pushState(onlyMine ? { from: '/my-requests' } : {}, '', `/requests/${id}${location.search}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  async function cancelRequest() {
    if (!selected || cancelBusyRef.current) return
    cancelBusyRef.current = true
    setCancelBusy(true)
    setCancelError('')
    try {
      const response = await fetch(`${api}/api/pedidos/${selected.id_pedido}/cancelar`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error?.message || 'Não foi possível cancelar o pedido.')
      setSelectedRequest(current => current ? { ...current, estado: 'cancelado' } : current)
      cancelDialogRef.current?.close()
      showActionMessage({ type: 'success', text: data.mensagem || 'Pedido cancelado com sucesso.' })
      setRevision(value => value + 1)
    } catch (error) {
      setCancelError(error.message || 'Não foi possível cancelar o pedido.')
    } finally {
      cancelBusyRef.current = false
      setCancelBusy(false)
    }
  }

  function openCancelConfirmation() {
    setCancelError('')
    cancelDialogRef.current?.showModal()
  }

  async function openTechnicianAssignment() {
    if (!selected || action) return
    setAssignedTechnician(selected.id_tecnico ? String(selected.id_tecnico) : '')
    setTechniciansStatus('loading')
    technicianDialogRef.current?.showModal()
    try {
      const response = await fetch(`${api}/api/utilizadores?perfil=tecnico&ativo=true`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (!response.ok || !Array.isArray(data)) throw new Error('Não foi possível carregar os técnicos ativos.')
      setTechnicians(data)
      setTechniciansStatus('ready')
    } catch {
      setTechnicians([])
      setTechniciansStatus('error')
    }
  }

  async function assignTechnician(event) {
    event.preventDefault()
    if (!selected || !assignedTechnician || action) return
    setAction('tecnico')
    try {
      const response = await fetch(`${api}/api/pedidos/${selected.id_pedido}/tecnico`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ idTecnico: Number(assignedTechnician) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error?.message || 'Não foi possível alterar o técnico.')
      technicianDialogRef.current?.close()
      showActionMessage({ type: 'success', text: data.mensagem || 'Técnico atribuído com sucesso.' })
      setRevision(value => value + 1)
    } catch (error) {
      showActionMessage({ type: 'error', text: error.message || 'Não foi possível alterar o técnico.' })
    } finally {
      setAction('')
    }
  }

  async function assumeRequest() {
    if (!selected || action) return
    setAction('assumir')
    setActionMessage(null)
    try {
      const response = await fetch(`${api}/api/pedidos/${selected.id_pedido}/responsavel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      })
      const contentType = response.headers.get('content-type') || ''
      const data = contentType.includes('application/json') ? await response.json() : null
      if (!response.ok) throw new Error(data?.error?.message || 'A ação não está disponível na API atual. Reinicie ou reconstrua o backend.')
      showActionMessage({ type: 'success', text: data.mensagem || 'Pedido assumido com sucesso.' })
      setRevision(value => value + 1)
    } catch (error) {
      showActionMessage({ type: 'error', text: error.message || 'Não foi possível assumir o pedido.' })
    } finally {
      setAction('')
    }
  }

  async function respondToAppointment(appointment, estado) {
    if (action) return
    setAction(`agendamento-${appointment.id_agendamento}`)
    setActionMessage(null)
    try {
      const response = await fetch(`${api}/api/agendamentos/${appointment.id_agendamento}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || 'Não foi possível responder ao agendamento.')
      showActionMessage({ type: 'success', text: estado === 'aceite' ? 'Agendamento aceite.' : 'Agendamento recusado.' })
      setRevision(value => value + 1)
      window.dispatchEvent(new Event('appointment-notices:update'))
    } catch (error) {
      showActionMessage({ type: 'error', text: error.message || 'Não foi possível responder ao agendamento.' })
    } finally {
      setAction('')
    }
  }

  async function submitAction(event, kind) {
    event.preventDefault()
    if (!selectedId || action) return
    if (['agendamento', 'editarAgendamento'].includes(kind) && (!appointmentDay || !appointmentTime)) {
      showActionMessage({ type: 'error', text: 'Escolha a data e a hora do agendamento.' })
      return
    }
    if (['agendamento', 'editarAgendamento'].includes(kind) && !appointmentPlace.trim()) {
      showActionMessage({ type: 'error', text: 'Indique o local do agendamento.' })
      return
    }
    if (['agendamento', 'editarAgendamento'].includes(kind) && new Date(`${appointmentDay}T${appointmentTime}`).getTime() <= Date.now()) {
      showActionMessage({ type: 'error', text: 'Escolha uma data e hora futuras para o agendamento.' })
      return
    }
    const id = selectedId
    const paths = { estado: '/estado', intervencao: '/intervencoes', editarIntervencao: `/intervencoes/${editingIntervention?.id_intervencao}`, agendamento: '/agendamentos', editarAgendamento: null }
    const body = kind === 'estado'
      ? { estado: nextState, urgencia: Number(urgency || selected.urgencia), ...(nextState === 'recusado' ? { motivoRecusa: refusalReason.trim() } : {}) }
      : kind === 'editarIntervencao'
        ? { descricao: editingIntervention?.descricao?.trim() || null }
        : kind === 'intervencao'
        ? { descricao: interventionDescription.trim() || null }
        : kind === 'editarAgendamento'
          ? { dataHora: new Date(`${appointmentDay}T${appointmentTime}`).toISOString(), local: appointmentPlace.trim() }
          : { tipo: appointmentType, dataHora: new Date(`${appointmentDay}T${appointmentTime}`).toISOString(), local: appointmentPlace.trim() }
    setAction(kind)
    setActionMessage(null)
    try {
      const endpoint = kind === 'editarAgendamento' ? `${api}/api/agendamentos/${editingAppointment?.id_agendamento}/detalhes` : `${api}/api/pedidos/${id}${paths[kind]}`
      const response = await fetch(endpoint, {
        method: ['estado', 'editarIntervencao', 'editarAgendamento'].includes(kind) ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error?.message || 'Não foi possível guardar a alteração.')
      if (kind === 'estado') { setNextState(''); setRefusalReason(''); setUrgency('') }
      if (['intervencao', 'editarIntervencao'].includes(kind)) { setInterventionDescription(''); setEditingIntervention(null) }
      if (['agendamento', 'editarAgendamento'].includes(kind)) { setAppointmentDay(''); setAppointmentTime(''); setAppointmentPlace(''); setEditingAppointment(null) }
      showActionMessage({ type: 'success', text: data.mensagem || 'Alteração guardada.' })
      managementRef.current?.close()
      setRevision(value => value + 1)
    } catch (error) {
      showActionMessage({ type: 'error', text: error.message || 'Não foi possível guardar a alteração.' })
    } finally {
      setAction('')
    }
  }

  function openManagement(kind) {
    if (kind === 'agendamento') setAppointmentType(pickupAppointment ? 'entrega' : 'levantamento')
    setManagementTab(kind)
    setActionMessage(null)
    managementRef.current?.showModal()
  }

  function openInterventionEditor(intervention) {
    if (!canAddIntervention) return
    setEditingIntervention({ ...intervention, descricao: intervention.descricao || '' })
    openManagement('editarIntervencao')
  }

  function openAppointmentEditor(appointment) {
    if (!canEditAppointment || !['agendado', 'aceite', 'recusado'].includes(appointment.estado)) return
    const when = new Date(appointment.data_hora)
    setEditingAppointment(appointment)
    setAppointmentDay(dateValue(when))
    setAppointmentTime(when.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', hour12: false }))
    setAppointmentPlace(appointment.local || '')
    openManagement('editarAgendamento')
  }

  function changeFilter(name, value) {
    setSelectedId(null)
    setSelectedRequest(null)
    setDetailStatus('idle')
    setPage(1)
    setStatus('loading')
    setFilters(current => ({ ...current, [name]: value }))
  }

  function changePeopleSearch(value) {
    setSelectedId(null)
    setSelectedRequest(null)
    setDetailStatus('idle')
    setPage(1)
    setPeopleSearch(value)
  }

  function clearFilters() {
    window.history.replaceState({}, '', location.pathname)
    setFilters(onlyMine ? { ...emptyFilters, responsavel: 'meu', estado: 'ativos' } : { ...emptyFilters })
    setPeopleSearch('')
    setStatus('loading')
    setSelectedId(null)
    setSelectedRequest(null)
    setDetailStatus('idle')
    setPage(1)
  }

  function changePage(nextPage) {
    setPage(nextPage)
    setSelectedId(null)
    setSelectedRequest(null)
    setDetailStatus('idle')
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
    <dialog ref={detailRef} className="request-drawer" aria-labelledby="request-drawer-title" onClose={() => {
      if (managementRef.current?.open) managementRef.current.close()
      if (cancelDialogRef.current?.open) cancelDialogRef.current.close()
      setSelectedId(null)
      setSelectedRequest(null)
      setDetailStatus('idle')
      if (/^\/requests\/[1-9]\d*$/.test(location.pathname)) {
        window.history.pushState({}, '', `${onlyMine ? '/my-requests' : '/requests'}${location.search}`)
        window.dispatchEvent(new PopStateEvent('popstate'))
      }
    }} onPointerDown={event => {
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close()
    }}>
      {detailStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar detalhes do pedido…</p>}
      {detailStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar os detalhes do pedido.</p>}
      {selected && <>
        <div className="request-drawer-header">
          <div className="request-drawer-heading"><span className="request-drawer-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8 4-8 4-8-4 8-4ZM4 12l8 4 8-4M4 17l8 4 8-4" /></svg></span><div><h2 id="request-drawer-title">Detalhes do pedido</h2><span>Pedido #{selected.id_pedido}</span></div></div>
          <button className="request-drawer-close" type="button" aria-label="Fechar detalhe" onClick={() => detailRef.current?.close()}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3 3 13" /></svg></button>
        </div>
        <div className={`request-drawer-summary request-drawer-summary-${selected.estado}`}><div><span className="requests-eyebrow">ESTADO ATUAL</span><strong>{states[selected.estado] || selected.estado}</strong></div><span className={`request-urgency request-urgency-${selected.urgencia}`}>Urgência {selected.urgencia}</span></div>
        <section className="request-drawer-section"><div className="request-section-heading"><h3>Pedido</h3><div>{canAssume && <button type="button" disabled={Boolean(action)} onClick={assumeRequest}>Assumir pedido</button>}{canUpdateState && <button type="button" onClick={() => openManagement('estado')}>Alterar estado</button>}{selected.estado === 'pendente' && user?.perfil === 'colaborador' && Number(selected.id_colaborador) === Number(user.id_utilizador) && <button type="button" disabled={cancelBusy} onClick={openCancelConfirmation}>Cancelar pedido</button>}</div></div><dl className="request-facts">
          <div className="request-fact request-fact-software"><dt>Software</dt><dd><span className="request-software-icon" aria-hidden="true">{softwareIcons[selected.nome_software] ? <img src={`/images/${softwareIcons[selected.nome_software]}.png`} alt="" /> : selected.nome_software.slice(0, 2).toUpperCase()}</span><span className="request-software-info"><strong>{selected.nome_software}</strong><small>Versão {selected.versao_software || 'não indicada'}</small></span></dd></div>
          <div className="request-fact request-fact-state"><dt>Estado</dt><dd><span className={`request-state request-state-${selected.estado}`}>{states[selected.estado] || selected.estado}</span></dd></div>
          <div className="request-fact request-fact-urgency"><dt>Urgência</dt><dd><strong>{selected.urgencia}<small> / 5</small></strong><span className={`request-urgency-track request-urgency-track-${selected.urgencia}`} role="img" aria-label={`Urgência ${selected.urgencia} de 5`}><span style={{ width: `${Number(selected.urgencia) * 20}%` }} /></span></dd></div>
          <div className="request-fact"><dt>Tipo</dt><dd>{types[selected.tipo] || selected.tipo}</dd></div>
          <div className="request-fact request-fact-wide"><dt>Descrição</dt><dd className={!selected.descricao ? 'request-fact-muted' : undefined}>{selected.descricao || 'Sem descrição.'}</dd></div>
          <div className="request-fact"><dt>Criado em</dt><dd>{date(selected.data_criacao_pedido)}</dd></div>
          <div className="request-fact"><dt>Resolução</dt><dd className={selected.duracao_resolucao_ms == null ? 'request-fact-muted' : undefined}>{resolutionLabel(selected)}</dd></div>
          {selected.motivo_recusa && <div className="request-fact request-fact-wide"><dt>Motivo da recusa</dt><dd>{selected.motivo_recusa}</dd></div>}
        </dl></section>
        <section className="request-drawer-section"><div className="request-section-heading"><h3>Pessoas</h3>{canAssignTechnician && <button type="button" disabled={Boolean(action)} onClick={openTechnicianAssignment}>{selected.id_tecnico == null ? 'Atribuir técnico' : 'Alterar técnico'}</button>}</div><dl>
          <div><dt>Colaborador</dt><dd>{selected.nome_colaborador}</dd></div>
          <div><dt>Setor</dt><dd>{selected.setor_colaborador || 'Não indicado'}</dd></div>
          <div><dt>Técnico</dt><dd>{selected.nome_tecnico || 'Por atribuir'}</dd></div>
        </dl></section>
        {actionMessage && <p className={`request-action-message${actionMessageLeaving ? ' request-action-message-leaving' : ''}`} role={actionMessage.type === 'error' ? 'alert' : 'status'}>{actionMessage.text}</p>}
        <section className="request-drawer-section"><div className="request-section-heading"><h3>Intervenções{interventionStatus === 'ready' ? ` (${interventions.length})` : ''}</h3>{canAddIntervention && <button type="button" onClick={() => openManagement('intervencao')}>+ Nova intervenção</button>}</div>
          {interventionStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar intervenções…</p>}
          {interventionStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar as intervenções.</p>}
          {interventionStatus === 'ready' && interventions.length === 0 && <p className="request-drawer-note">Sem intervenções para este pedido.</p>}
          {interventionStatus === 'ready' && interventions.length > 0 && <ol className="request-interventions">{interventions.slice(0, showAllInterventions ? undefined : 3).map(item => <li key={item.id_intervencao} className={canAddIntervention ? 'request-intervention-editable' : undefined} onClick={() => openInterventionEditor(item)} onKeyDown={event => { if (canAddIntervention && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openInterventionEditor(item) } }} tabIndex={canAddIntervention ? 0 : undefined} role={canAddIntervention ? 'button' : undefined} aria-label={canAddIntervention ? 'Editar intervenção' : undefined}><time dateTime={item.data_hora}>{dateTime(item.data_hora)}</time><p>{item.descricao || 'Sem descrição.'}</p>{item.data_edicao && <small>Editado em {dateTime(item.data_edicao)}</small>}</li>)}</ol>}
          {interventionStatus === 'ready' && interventions.length > 3 && <button className="request-interventions-more" type="button" onClick={() => setShowAllInterventions(value => !value)}>{showAllInterventions ? 'Mostrar menos' : `Ver mais ${interventions.length - 3}`}</button>}
        </section>
        <section className="request-drawer-section"><div className="request-section-heading"><h3>Agendamentos{appointmentStatus === 'ready' ? ` (${appointments.length})` : ''}</h3>{canAddAppointment && <button type="button" onClick={() => openManagement('agendamento')}>+ Novo agendamento</button>}</div>
          {appointmentStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar agendamentos…</p>}
          {appointmentStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar os agendamentos.</p>}
          {appointmentStatus === 'ready' && appointments.length === 0 && <p className="request-drawer-note">Sem agendamentos para este pedido.</p>}
          {appointmentStatus === 'ready' && appointments.length > 0 && <ol className="request-appointments">{appointments.map(item => <li key={item.id_agendamento} className={`request-appointment-${item.tipo}${canEditAppointment && ['agendado', 'aceite', 'recusado'].includes(item.estado) ? ' request-appointment-editable' : ''}`} onClick={() => openAppointmentEditor(item)}>
            <div className="request-appointment-heading"><strong>{appointmentTypes[item.tipo] || item.tipo}</strong><span className={`request-appointment-state request-appointment-state-${item.estado}`}>{appointmentStates[item.estado] || item.estado}</span></div>
            <time dateTime={item.data_hora}>{dateTime(item.data_hora)}</time>
            <p>{item.local || 'Local por definir'}</p>
            {item.nome_responsavel && <small>Responsável: {item.nome_responsavel}</small>}
            {canRespondToAppointment && item.estado === 'agendado' && <div className="request-appointment-actions-footer"><span className="request-appointment-actions"><button type="button" aria-label="Aceitar agendamento" title="Aceitar" disabled={Boolean(action)} onClick={() => respondToAppointment(item, 'aceite')}>{action === `agendamento-${item.id_agendamento}` ? '…' : '✓'}</button><button type="button" className="request-action-danger" aria-label="Recusar agendamento" title="Recusar" disabled={Boolean(action)} onClick={() => respondToAppointment(item, 'recusado')}>×</button></span></div>}
          </li>)}</ol>}
        </section>
      </>}
    </dialog>
    <dialog ref={technicianDialogRef} className="request-management-dialog" aria-labelledby="technician-assignment-title" onCancel={event => { if (action) event.preventDefault() }}>
      <div className="request-management-header"><div><span className="requests-eyebrow">PEDIDO #{selected?.id_pedido}</span><h2 id="technician-assignment-title">{selected?.id_tecnico == null ? 'Atribuir técnico' : 'Alterar técnico'}</h2></div><button type="button" aria-label="Fechar janela" disabled={Boolean(action)} onClick={() => technicianDialogRef.current?.close()}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3 3 13" /></svg></button></div>
      <form className="request-action-form" onSubmit={assignTechnician}>
        <label>Técnico responsável
          <select value={assignedTechnician} disabled={techniciansStatus !== 'ready' || Boolean(action)} onChange={event => setAssignedTechnician(event.target.value)}>
            <option value="">Selecionar técnico</option>
            {technicians.map(technician => <option key={technician.id_utilizador} value={technician.id_utilizador}>{technician.nome}</option>)}
          </select>
        </label>
        {techniciansStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar técnicos…</p>}
        {techniciansStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar os técnicos ativos.</p>}
        <button type="submit" disabled={!assignedTechnician || techniciansStatus !== 'ready' || Boolean(action)}>{action === 'tecnico' ? 'A guardar…' : selected?.id_tecnico == null ? 'Atribuir técnico' : 'Guardar técnico'}</button>
      </form>
    </dialog>
    <dialog ref={cancelDialogRef} className="request-management-dialog request-cancel-dialog" aria-labelledby="cancel-request-title" onCancel={event => { if (cancelBusy) event.preventDefault() }}>
      <div className="request-management-header"><div><span className="requests-eyebrow">PEDIDO #{selected?.id_pedido}</span><h2 id="cancel-request-title">Cancelar pedido?</h2></div><button type="button" aria-label="Fechar janela" disabled={cancelBusy} onClick={() => cancelDialogRef.current?.close()}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3 3 13" /></svg></button></div>
      <p className="request-cancel-dialog-copy">O pedido será cancelado e não poderá voltar a ser tratado.</p>
      {cancelError && <p className="request-action-message" role="alert">{cancelError}</p>}
      <div className="request-cancel-actions"><button type="button" disabled={cancelBusy} onClick={() => cancelDialogRef.current?.close()}>Manter pedido</button><button className="request-action-danger" type="button" disabled={cancelBusy} onClick={cancelRequest}>{cancelBusy ? 'A cancelar…' : 'Cancelar pedido'}</button></div>
    </dialog>
    <dialog ref={managementRef} className="request-management-dialog" aria-labelledby="request-management-title" onCancel={event => { if (action) event.preventDefault() }} onPointerDown={event => {
      if (action) return
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
        if (document.querySelector('.appointment-calendar-popover, .appointment-time-popover')) return
        event.currentTarget.close()
      }
    }}>
      {canManage && <>
        <div className="request-management-header"><div><span className="requests-eyebrow">PEDIDO #{selected.id_pedido}</span><h2 id="request-management-title">{managementTitles[managementTab]}</h2></div><button type="button" aria-label="Fechar janela" disabled={Boolean(action)} onClick={() => managementRef.current?.close()}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3 3 13" /></svg></button></div>
        {managementTab === 'estado' && <form className="request-action-form" onSubmit={event => submitAction(event, 'estado')}>
          <label>Novo estado<select required value={nextState} onChange={event => setNextState(event.target.value)}><option value="">Selecionar estado</option>{nextStates[selected.estado].map(state => <option key={state} value={state}>{states[state]}</option>)}</select></label>
          <label>Urgência<select value={urgency || String(selected.urgencia)} onChange={event => setUrgency(event.target.value)}>{[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
          {nextState === 'recusado' && <label>Motivo da recusa<textarea required maxLength={500} value={refusalReason} onChange={event => setRefusalReason(event.target.value)} /></label>}
          <button className={nextState === 'recusado' ? 'request-action-danger' : undefined} type="submit" disabled={Boolean(action)}>{nextState === 'recusado' ? 'Recusar pedido' : 'Atualizar estado'}</button>
        </form>}
        {managementTab === 'intervencao' && canAddIntervention && <form className="request-action-form" onSubmit={event => submitAction(event, 'intervencao')}>
          <label>Nova intervenção<textarea value={interventionDescription} onChange={event => setInterventionDescription(event.target.value)} placeholder="Descreve a intervenção" /></label>
          <button type="submit" disabled={Boolean(action)}>Registar intervenção</button>
        </form>}
        {managementTab === 'editarIntervencao' && canAddIntervention && <form className="request-action-form" onSubmit={event => submitAction(event, 'editarIntervencao')}>
          <label>Mensagem da intervenção<textarea key={editingIntervention?.id_intervencao ?? 'editar'} value={editingIntervention?.descricao ?? ''} onChange={event => setEditingIntervention(current => current ? { ...current, descricao: event.target.value } : current)} placeholder="Descreve a intervenção" autoFocus /></label>
          <button type="submit" disabled={Boolean(action)}>Guardar alteração</button>
        </form>}
        {managementTab === 'agendamento' && canAddAppointment && <form className="request-action-form" onSubmit={event => submitAction(event, 'agendamento')}>
          <label>Tipo<select value={appointmentType} disabled>{Object.entries(appointmentTypes).filter(([value]) => value === appointmentType).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div className="request-date-time">
            <div>
              <label>Data<AppointmentCalendar value={appointmentDay} onChange={setAppointmentDay} /></label>
              <label>Hora<AppointmentTime value={appointmentTime} onChange={setAppointmentTime} /></label>
            </div>
          </div>
          <label>Local<input type="text" required maxLength={255} value={appointmentPlace} onChange={event => setAppointmentPlace(event.target.value)} /></label>
          <button type="submit" disabled={Boolean(action)}>Criar agendamento</button>
        </form>}
        {managementTab === 'editarAgendamento' && canEditAppointment && <form className="request-action-form" onSubmit={event => submitAction(event, 'editarAgendamento')}>
          <label>Tipo<input value={appointmentTypes[editingAppointment?.tipo] || ''} disabled /></label>
          <div className="request-date-time"><div><label>Data<AppointmentCalendar value={appointmentDay} onChange={setAppointmentDay} /></label><label>Hora<AppointmentTime value={appointmentTime} onChange={setAppointmentTime} /></label></div></div>
          <label>Local<input type="text" required maxLength={255} value={appointmentPlace} onChange={event => setAppointmentPlace(event.target.value)} /></label>
          <button type="submit" disabled={Boolean(action)}>Guardar alteração</button>
        </form>}
        {actionMessage?.type === 'error' && <p className={`request-action-message${actionMessageLeaving ? ' request-action-message-leaving' : ''}`} role="alert">{actionMessage.text}</p>}
      </>}
    </dialog>
    </section>
    {filterToast && <p className={`request-action-message${filterToastLeaving ? ' request-action-message-leaving' : ''}`} role="status">{filterToast}</p>}
  </>
}

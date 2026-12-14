import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { appointmentStates, appointmentTypes, requestStates as states, requestTypes as types } from '../labels.js'
import { formatDate as date, formatDateTime as dateTime, formatMonthYear } from '../format.js'
import CloseIcon from './CloseIcon.jsx'
import { apiRequest } from '../services/api.js'

const nextStates = { pendente: ['em_analise'], em_analise: ['em_execucao', 'recusado'], em_execucao: ['concluido'] }
const managementTitles = { estado: 'Alterar estado', intervencao: 'Nova intervenção', editarIntervencao: 'Editar intervenção', agendamento: 'Novo agendamento', editarAgendamento: 'Editar agendamento' }
const softwareIcons = { 'Microsoft 365': 'microsoft365', 'Visual Studio Code': 'vscode', 'Power BI Desktop': 'powerbi', 'Adobe Acrobat Reader': 'acrobat', 'Zoom Workplace': 'zoom', Jira: 'jira', Confluence: 'confluence', 'GitHub Desktop': 'github', Figma: 'figma', Notion: 'notion', Slack: 'slack', 'Docker Desktop': 'docker' }

function duration(milliseconds) {
  if (milliseconds == null) return 'Por determinar'
  const minutes = Math.round(Number(milliseconds) / 60000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  return [days && `${days} d`, hours && `${hours} h`, (rest || (!days && !hours)) && `${rest} min`].filter(Boolean).join(' ')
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
  const monthLabel = formatMonthYear(month)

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

// Detalhe de um pedido (painel lateral) com todas as ações: assumir, alterar estado, atribuir técnico,
// intervenções, agendamentos e cancelamento. Usado na página de pedidos e na página inicial do administrador.
// onClose: o painel foi fechado. onChanged: uma ação alterou o pedido (para quem mostra listas atualizar).
export default function RequestDetail({ requestId, onClose, onChanged }) {
  const { token, user } = useAuth()
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [detailStatus, setDetailStatus] = useState('idle')
  const [appointments, setAppointments] = useState([])
  const [appointmentStatus, setAppointmentStatus] = useState('idle')
  const [interventions, setInterventions] = useState([])
  const [interventionStatus, setInterventionStatus] = useState('idle')
  const [showAllInterventions, setShowAllInterventions] = useState(false)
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
  // Alterações ao agendamento à espera de confirmação (lista "antes → depois")
  const [pendingAppointmentEdit, setPendingAppointmentEdit] = useState(null)
  const [technicians, setTechnicians] = useState([])
  const [techniciansStatus, setTechniciansStatus] = useState('idle')
  const [assignedTechnician, setAssignedTechnician] = useState('')
  const detailRef = useRef(null)
  const managementRef = useRef(null)
  const cancelDialogRef = useRef(null)
  const technicianDialogRef = useRef(null)
  const cancelBusyRef = useRef(false)

  const selected = selectedRequest
  const canManage = ['tecnico', 'administrador'].includes(user?.perfil) && selected && !['concluido', 'cancelado', 'recusado'].includes(selected.estado)
  const canAssume = user?.perfil === 'tecnico' && canManage && selected.id_tecnico == null
  const canUpdateState = canManage && (Number(selected.id_tecnico) === Number(user?.id_utilizador) || (user?.perfil === 'administrador' && selected.estado === 'em_analise'))
  const canAssignTechnician = user?.perfil === 'administrador' && selected && ((selected.estado === 'pendente' && selected.id_tecnico == null) || selected.estado === 'em_analise')
  const canAddIntervention = user?.perfil === 'tecnico' && canManage && Number(selected.id_tecnico) === Number(user.id_utilizador)
  // A entrega só pode ser marcada depois de um levantamento que não foi cancelado nem recusado
  const hasPickup = appointments.some(item => item.tipo === 'levantamento' && !['cancelado', 'recusado'].includes(item.estado))
  const canAddAppointment = user?.perfil === 'tecnico' && canManage && Number(selected.id_tecnico) === Number(user.id_utilizador) && selected.estado === 'em_execucao'
  const canEditAppointment = user?.perfil === 'tecnico' && canManage && Number(selected.id_tecnico) === Number(user.id_utilizador)
  const canRespondToAppointment = user?.perfil === 'colaborador' && selected && !['cancelado', 'recusado'].includes(selected.estado) && Number(selected.id_colaborador) === Number(user.id_utilizador)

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
    if (!requestId) {
      setSelectedRequest(null)
      setDetailStatus('idle')
      setAppointments([])
      setAppointmentStatus('idle')
      setInterventions([])
      setInterventionStatus('idle')
      return undefined
    }

    const controller = new AbortController()

    setSelectedRequest(current => current?.id_pedido === requestId ? current : null)
    setDetailStatus('loading')

    apiRequest(token, `/api/pedidos/${requestId}`, { signal: controller.signal, errorMessage: 'Detalhe indisponível' })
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
  }, [requestId, token, revision])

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

  function showActionMessage(message) {
    setActionMessageLeaving(false)
    setActionMessage(message)
  }

  function refresh() {
    setRevision(value => value + 1)
    onChanged?.()
  }

  async function cancelRequest() {
    if (!selected || cancelBusyRef.current) return
    cancelBusyRef.current = true
    setCancelBusy(true)
    setCancelError('')
    try {
      const data = await apiRequest(token, `/api/pedidos/${selected.id_pedido}/cancelar`, { method: 'PATCH', errorMessage: 'Não foi possível cancelar o pedido.' })
      setSelectedRequest(current => current ? { ...current, estado: 'cancelado' } : current)
      cancelDialogRef.current?.close()
      showActionMessage({ type: 'success', text: data.mensagem || 'Pedido cancelado com sucesso.' })
      refresh()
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
      const data = await apiRequest(token, '/api/utilizadores?perfil=tecnico&ativo=true')
      if (!Array.isArray(data)) throw new Error('Não foi possível carregar os técnicos ativos.')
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
      const data = await apiRequest(token, `/api/pedidos/${selected.id_pedido}/tecnico`, { method: 'PATCH', body: { idTecnico: Number(assignedTechnician) }, errorMessage: 'Não foi possível alterar o técnico.' })
      technicianDialogRef.current?.close()
      showActionMessage({ type: 'success', text: data.mensagem || 'Técnico atribuído com sucesso.' })
      refresh()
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
      const data = await apiRequest(token, `/api/pedidos/${selected.id_pedido}/responsavel`, { method: 'PATCH', errorMessage: 'A ação não está disponível na API atual. Reinicie ou reconstrua o backend.' })
      showActionMessage({ type: 'success', text: data?.mensagem || 'O pedido passou a estar atribuído a si.' })
      refresh()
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
      await apiRequest(token, `/api/agendamentos/${appointment.id_agendamento}`, { method: 'PATCH', body: { estado }, errorMessage: 'Não foi possível responder ao agendamento.' })
      showActionMessage({ type: 'success', text: estado === 'aceite' ? 'Agendamento aceite.' : 'Agendamento recusado.' })
      refresh()
      window.dispatchEvent(new Event('appointment-notices:update'))
    } catch (error) {
      showActionMessage({ type: 'error', text: error.message || 'Não foi possível responder ao agendamento.' })
    } finally {
      setAction('')
    }
  }

  async function submitAction(event, kind, confirmed = false) {
    event?.preventDefault()
    if (!requestId || action) return
    if (kind === 'intervencao' && !interventionDescription.trim()) {
      showActionMessage({ type: 'error', text: 'Escreva a descrição da intervenção.' })
      return
    }
    if (kind === 'editarIntervencao' && !editingIntervention?.descricao?.trim()) {
      showActionMessage({ type: 'error', text: 'Escreva a descrição da intervenção.' })
      return
    }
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
    if (kind === 'editarAgendamento' && !confirmed) {
      const nextWhen = new Date(`${appointmentDay}T${appointmentTime}`)
      const changes = []
      if (nextWhen.getTime() !== new Date(editingAppointment?.data_hora).getTime()) changes.push({ field: 'data', label: 'Data e hora', from: dateTime(editingAppointment?.data_hora), to: dateTime(nextWhen) })
      if (appointmentPlace.trim() !== (editingAppointment?.local || '').trim()) changes.push({ field: 'local', label: 'Local', from: editingAppointment?.local || '—', to: appointmentPlace.trim() })
      if (!changes.length) {
        showActionMessage({ type: 'error', text: 'Não alterou nada no agendamento.' })
        return
      }
      setActionMessage(null)
      setPendingAppointmentEdit(changes)
      return
    }
    setPendingAppointmentEdit(null)
    const id = requestId
    const paths = { estado: '/estado', intervencao: '/intervencoes', editarIntervencao: `/intervencoes/${editingIntervention?.id_intervencao}`, agendamento: '/agendamentos', editarAgendamento: null }
    const body = kind === 'estado'
      ? { estado: nextState, urgencia: Number(urgency || selected.urgencia), ...(nextState === 'recusado' ? { motivoRecusa: refusalReason.trim() } : {}) }
      : kind === 'editarIntervencao'
        ? { descricao: editingIntervention.descricao.trim() }
        : kind === 'intervencao'
        ? { descricao: interventionDescription.trim() }
        : kind === 'editarAgendamento'
          ? { dataHora: new Date(`${appointmentDay}T${appointmentTime}`).toISOString(), local: appointmentPlace.trim() }
          : { tipo: appointmentType, dataHora: new Date(`${appointmentDay}T${appointmentTime}`).toISOString(), local: appointmentPlace.trim() }
    setAction(kind)
    setActionMessage(null)
    try {
      const endpoint = kind === 'editarAgendamento' ? `/api/agendamentos/${editingAppointment?.id_agendamento}/detalhes` : `/api/pedidos/${id}${paths[kind]}`
      const data = await apiRequest(token, endpoint, { method: ['estado', 'editarIntervencao', 'editarAgendamento'].includes(kind) ? 'PATCH' : 'POST', body, errorMessage: 'Não foi possível guardar a alteração.' })
      if (kind === 'estado') { setNextState(''); setRefusalReason(''); setUrgency('') }
      if (['intervencao', 'editarIntervencao'].includes(kind)) { setInterventionDescription(''); setEditingIntervention(null) }
      if (['agendamento', 'editarAgendamento'].includes(kind)) { setAppointmentDay(''); setAppointmentTime(''); setAppointmentPlace(''); setEditingAppointment(null) }
      showActionMessage({ type: 'success', text: data.mensagem || 'Alteração guardada.' })
      managementRef.current?.close()
      refresh()
    } catch (error) {
      showActionMessage({ type: 'error', text: error.message || 'Não foi possível guardar a alteração.' })
    } finally {
      setAction('')
    }
  }

  function openManagement(kind) {
    if (kind === 'agendamento') setAppointmentType(hasPickup ? 'entrega' : 'levantamento')
    setManagementTab(kind)
    setActionMessage(null)
    setPendingAppointmentEdit(null)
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

  return <>
    <dialog ref={detailRef} className="request-drawer" aria-labelledby="request-drawer-title" onClose={() => {
      if (managementRef.current?.open) managementRef.current.close()
      if (cancelDialogRef.current?.open) cancelDialogRef.current.close()
      if (technicianDialogRef.current?.open) technicianDialogRef.current.close()
      onClose?.()
    }} onPointerDown={event => {
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close()
    }}>
      {detailStatus === 'loading' && <p className="request-drawer-note" role="status">A carregar detalhes do pedido…</p>}
      {detailStatus === 'error' && <p className="request-drawer-note" role="alert">Não foi possível carregar os detalhes do pedido.</p>}
      {selected && <>
        <div className="request-drawer-header">
          <div className="request-drawer-heading"><span className="request-drawer-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8 4-8 4-8-4 8-4ZM4 12l8 4 8-4M4 17l8 4 8-4" /></svg></span><div><h2 id="request-drawer-title">Detalhes do pedido</h2><span>Pedido #{selected.id_pedido}</span></div></div>
          <button className="request-drawer-close" type="button" aria-label="Fechar detalhe" onClick={() => detailRef.current?.close()}><CloseIcon /></button>
        </div>
        <div className={`request-drawer-summary request-drawer-summary-${selected.estado}`}><div><span className="requests-eyebrow">ESTADO ATUAL</span><strong>{states[selected.estado] || selected.estado}</strong></div><span className={`request-urgency request-urgency-${selected.urgencia}`}>Urgência {selected.urgencia}</span></div>
        {canAssume && <div className="request-claim"><div><strong>Este pedido está disponível</strong><span>Ainda não tem técnico. Fique com ele para o analisar e tratar.</span></div><button type="button" disabled={Boolean(action)} onClick={assumeRequest}>{action === 'assumir' ? 'A atribuir…' : 'Ficar com este pedido'}</button></div>}
        <section className="request-drawer-section"><div className="request-section-heading"><h3>Pedido</h3><div>{canUpdateState && <button type="button" onClick={() => openManagement('estado')}>Alterar estado</button>}{selected.estado === 'pendente' && user?.perfil === 'colaborador' && Number(selected.id_colaborador) === Number(user.id_utilizador) && <button type="button" disabled={cancelBusy} onClick={openCancelConfirmation}>Cancelar pedido</button>}</div></div><dl className="request-facts">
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
      <div className="request-management-header"><div><span className="requests-eyebrow">PEDIDO #{selected?.id_pedido}</span><h2 id="technician-assignment-title">{selected?.id_tecnico == null ? 'Atribuir técnico' : 'Alterar técnico'}</h2></div><button type="button" aria-label="Fechar janela" disabled={Boolean(action)} onClick={() => technicianDialogRef.current?.close()}><CloseIcon /></button></div>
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
      <div className="request-management-header"><div><span className="requests-eyebrow">PEDIDO #{selected?.id_pedido}</span><h2 id="cancel-request-title">Cancelar pedido?</h2></div><button type="button" aria-label="Fechar janela" disabled={cancelBusy} onClick={() => cancelDialogRef.current?.close()}><CloseIcon /></button></div>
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
        <div className="request-management-header"><div><span className="requests-eyebrow">PEDIDO #{selected.id_pedido}</span><h2 id="request-management-title">{managementTitles[managementTab]}</h2></div><button type="button" aria-label="Fechar janela" disabled={Boolean(action)} onClick={() => managementRef.current?.close()}><CloseIcon /></button></div>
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
          <label>Tipo<select value={appointmentType} onChange={event => setAppointmentType(event.target.value)}>
            <option value="levantamento">{appointmentTypes.levantamento}</option>
            <option value="entrega" disabled={!hasPickup}>{appointmentTypes.entrega}{hasPickup ? '' : ' (depois do levantamento)'}</option>
          </select></label>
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
          <label>Tipo<select value={editingAppointment?.tipo || ''} disabled>{Object.entries(appointmentTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div className="request-date-time"><div><label>Data<AppointmentCalendar value={appointmentDay} onChange={setAppointmentDay} /></label><label>Hora<AppointmentTime value={appointmentTime} onChange={setAppointmentTime} /></label></div></div>
          <label>Local<input type="text" required maxLength={255} value={appointmentPlace} onChange={event => setAppointmentPlace(event.target.value)} /></label>
          <button type="submit" disabled={Boolean(action)}>Guardar alteração</button>
        </form>}
        {pendingAppointmentEdit && <><button className="request-confirmation-backdrop" type="button" aria-label="Fechar confirmação" disabled={Boolean(action)} onClick={() => setPendingAppointmentEdit(null)} /><section className="request-confirmation" role="alertdialog" aria-modal="true" tabIndex={-1} ref={element => element?.focus()} aria-labelledby="appointment-confirm-title" aria-describedby="appointment-confirm-description">
          <div className="request-confirmation-main">
            <span className="request-confirmation-icon" aria-hidden="true">!</span>
            <div className="request-confirmation-copy"><span className="request-confirmation-kicker">CONFIRMAÇÃO</span><h3 id="appointment-confirm-title">Alterar o agendamento de {(appointmentTypes[editingAppointment?.tipo] || 'agendamento').toLowerCase()}?</h3>
              <ul id="appointment-confirm-description" className="users-confirm-changes">{pendingAppointmentEdit.map(change => <li key={change.field}><strong>{change.label}:</strong> {change.from} → {change.to}</li>)}</ul></div>
            <button type="button" className="request-confirmation-close" aria-label="Fechar confirmação" disabled={Boolean(action)} onClick={() => setPendingAppointmentEdit(null)}><CloseIcon /></button>
          </div>
          <div className="request-confirmation-actions"><button type="button" disabled={Boolean(action)} onClick={() => submitAction(null, 'editarAgendamento', true)}>{action === 'editarAgendamento' ? 'A guardar…' : 'Sim, alterar'}</button></div>
        </section></>}
        {actionMessage?.type === 'error' && <p className={`request-action-message${actionMessageLeaving ? ' request-action-message-leaving' : ''}`} role="alert">{actionMessage.text}</p>}
      </>}
    </dialog>
  </>
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

const api = import.meta.env.VITE_API_URL || ''
const statusLabels = {
  agendado: 'A aguardar resposta',
  aceite: 'Aceite',
  recusado: 'Recusado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
}

const timeFormatter = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' })
const monthFormatter = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' })
const fullDateFormatter = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const weekdayLabels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

function startOfWeek(value) {
  const date = new Date(value)
  date.setHours(0, 0, 0, 0)
  const day = date.getDay() || 7
  date.setDate(date.getDate() - day + 1)
  return date
}

function addDays(value, days) {
  const date = new Date(value)
  date.setDate(date.getDate() + days)
  return date
}

function dayKey(value) {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function startOfMonth(value) {
  const date = new Date(value)
  date.setDate(1)
  date.setHours(0, 0, 0, 0)
  return date
}

function addMonths(value, months) {
  const date = new Date(value)
  date.setMonth(date.getMonth() + months, 1)
  return date
}

function firstName(name) {
  return typeof name === 'string' ? name.trim().split(/\s+/)[0] : ''
}

function calendarEventLabel(appointment) {
  if (['recusado', 'cancelado'].includes(appointment.estado)) return 'Recusado'
  if (appointment.estado === 'realizado') return 'Realizado'
  return appointment.tipo === 'levantamento' ? 'Levantamento' : 'Entrega'
}

export default function SchedulePage() {
  const { token, user } = useAuth()
  const [appointments, setAppointments] = useState([])
  const [status, setStatus] = useState('loading')
  const [technicians, setTechnicians] = useState([])
  const [selectedTechnician, setSelectedTechnician] = useState('')
  const [monthStart, setMonthStart] = useState(() => startOfMonth(new Date()))
  const [selectedDay, setSelectedDay] = useState(null)
  const drawerRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const technicianQuery = user?.perfil === 'administrador' && selectedTechnician ? `?tecnico_id=${selectedTechnician}` : ''
    fetch(`${api}/api/agendamentos/meus${technicianQuery}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json() })
      .then(data => { setAppointments(Array.isArray(data.agendamentos) ? data.agendamentos : []); setStatus('ready') })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [token, user?.perfil, selectedTechnician])

  useEffect(() => {
    if (user?.perfil !== 'administrador') return undefined
    const controller = new AbortController()
    fetch(`${api}/api/utilizadores?perfil=tecnico&ativo=true`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json() })
      .then(data => setTechnicians(Array.isArray(data) ? data : []))
      .catch(() => { if (!controller.signal.aborted) setTechnicians([]) })
    return () => controller.abort()
  }, [token, user?.perfil])

  const days = useMemo(() => {
    const firstDay = startOfWeek(monthStart)
    const lastDayOfMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0)
    const lastDay = addDays(startOfWeek(lastDayOfMonth), 6)
    const result = []
    for (let day = firstDay; day <= lastDay; day = addDays(day, 1)) result.push(day)
    return result
  }, [monthStart])
  const appointmentsByDay = useMemo(() => appointments.reduce((result, appointment) => {
    const key = dayKey(appointment.data_hora)
    result[key] = [...(result[key] || []), appointment]
    return result
  }, {}), [appointments])
  const today = dayKey(new Date())

  useEffect(() => {
    if (selectedDay && !drawerRef.current?.open) drawerRef.current?.showModal()
  }, [selectedDay])

  const selectedAppointments = selectedDay ? appointmentsByDay[selectedDay] || [] : []
  const selectedDayDate = selectedDay ? new Date(`${selectedDay}T00:00:00`) : null

  return <section className="schedule-page">
    <div className="schedule-toolbar">
      <div className="schedule-week-controls" aria-label="Navegação do calendário">
        <button type="button" onClick={() => setMonthStart(current => addMonths(current, -1))} aria-label="Mês anterior">‹</button>
        <strong>{monthFormatter.format(monthStart)}</strong>
        <button type="button" onClick={() => setMonthStart(current => addMonths(current, 1))} aria-label="Mês seguinte">›</button>
      </div>
      {user?.perfil === 'administrador' && <label className="schedule-technician-filter">Técnico
        <select value={selectedTechnician} onChange={event => setSelectedTechnician(event.target.value)}>
          <option value="">Todos os técnicos</option>
          {technicians.map(technician => <option key={technician.id_utilizador} value={technician.id_utilizador}>{technician.nome}</option>)}
        </select>
      </label>}
      <button className="schedule-today" type="button" onClick={() => setMonthStart(startOfMonth(new Date()))}>Hoje</button>
    </div>
    {status === 'loading' && <p className="schedule-message" role="status">A carregar agendamentos…</p>}
    {status === 'error' && <p className="schedule-message" role="alert">Não foi possível carregar os seus agendamentos.</p>}
    {status === 'ready' && <div className="schedule-calendar" role="region" aria-label="Calendário mensal de agendamentos">
      <div className="schedule-weekdays" aria-hidden="true">{weekdayLabels.map(label => <span key={label}>{label}</span>)}</div>
      <div className="schedule-month-grid">{days.map(day => {
        const key = dayKey(day)
        const appointmentsForDay = appointmentsByDay[key] || []
        const outsideMonth = day.getMonth() !== monthStart.getMonth()
        return <article className={`schedule-day${outsideMonth ? ' schedule-day-outside' : ''}${key === today ? ' schedule-day-today' : ''}`} key={key} role="button" tabIndex={0} onClick={() => setSelectedDay(key)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedDay(key) } }} aria-label={`Ver agendamentos de ${fullDateFormatter.format(day)}`}>
          <header><span>{day.getDate()}</span>{key === today && <small>Hoje</small>}</header>
          <div className="schedule-day-events">
            {appointmentsForDay.slice(0, 3).map(appointment => <span className={`schedule-event schedule-event-${appointment.tipo} schedule-event-${appointment.estado}`} key={appointment.id_agendamento} title={`${timeFormatter.format(new Date(appointment.data_hora))} · ${appointment.tipo === 'levantamento' ? 'Levantamento' : 'Entrega'} · ${appointment.nome_colaborador} · ${appointment.nome_software}${appointment.local ? ` · ${appointment.local}` : ''} · ${statusLabels[appointment.estado] || appointment.estado}`}>
              <time dateTime={appointment.data_hora}>{timeFormatter.format(new Date(appointment.data_hora))}</time><span className="schedule-event-copy"><b className="schedule-event-type">{calendarEventLabel(appointment)}</b> · {firstName(appointment.nome_colaborador)}</span>
            </span>)}
            {appointmentsForDay.length > 3 && <span className="schedule-more-events">+{appointmentsForDay.length - 3} agendamentos</span>}
          </div>
        </article>
      })}</div>
    </div>}
    {status === 'ready' && appointments.length === 0 && <p className="schedule-message">Ainda não tem agendamentos atribuídos.</p>}
    {status === 'ready' && appointments.length > 0 && days.every(day => (appointmentsByDay[dayKey(day)] || []).length === 0) && <p className="schedule-message">Não existem agendamentos neste mês.</p>}
    <dialog ref={drawerRef} className="schedule-drawer" aria-labelledby="schedule-drawer-title" onClose={() => setSelectedDay(null)} onPointerDown={event => {
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close()
    }}>
      <header className="schedule-drawer-header"><div><span className="requests-eyebrow">AGENDAMENTOS</span><h2 id="schedule-drawer-title">{selectedDayDate ? fullDateFormatter.format(selectedDayDate) : 'Agendamentos'}</h2><p>{selectedAppointments.length} {selectedAppointments.length === 1 ? 'agendamento' : 'agendamentos'} neste dia</p></div><button type="button" aria-label="Fechar agendamentos" onClick={() => drawerRef.current?.close()}>×</button></header>
      <ol className="schedule-drawer-list">{selectedAppointments.map(appointment => <li className={`schedule-drawer-item-${appointment.tipo}`} key={appointment.id_agendamento}>
        <a className="schedule-drawer-card" href={`/requests/${appointment.id_pedido}`} aria-label={`Ver pedido #${appointment.id_pedido}`}>
          <div><time dateTime={appointment.data_hora}>{timeFormatter.format(new Date(appointment.data_hora))}</time><strong>{calendarEventLabel(appointment)}</strong>{!['realizado', 'recusado', 'cancelado'].includes(appointment.estado) && <span className={`schedule-drawer-status schedule-drawer-status-${appointment.estado}`}>{statusLabels[appointment.estado] || appointment.estado}</span>}</div>
          <p>{appointment.nome_colaborador}</p><small>{appointment.nome_software}</small>{appointment.local && <small>{appointment.local}</small>}{user?.perfil === 'administrador' && appointment.nome_tecnico && <small>Técnico: {appointment.nome_tecnico}</small>}
        </a>
      </li>)}</ol>
    </dialog>
  </section>
}

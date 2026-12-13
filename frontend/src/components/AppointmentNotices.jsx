import { useEffect, useState } from 'react'

const api = import.meta.env.VITE_API_URL || ''
const timeFormatter = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' })

function dayKey(value) {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function appointmentLabel(appointment) {
  return `${appointment.tipo === 'levantamento' ? 'levantamento' : 'entrega'} às ${timeFormatter.format(new Date(appointment.data_hora))}`
}

export default function AppointmentNotices({ token, profile, pageKey }) {
  const [appointments, setAppointments] = useState([])
  const [referenceDate, setReferenceDate] = useState(null)
  const [dismissedAppointments, setDismissedAppointments] = useState([])
  const [reminderOffset, setReminderOffset] = useState(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem('appointment-notices-position') || '{}')
      return saved.token === token && Number.isInteger(saved.offset) ? saved.offset : 0
    } catch {
      return 0
    }
  })
  const [shouldAnimate, setShouldAnimate] = useState(false)

  useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem('appointment-notices-dismissed') || '{}')
      setDismissedAppointments(saved.token === token && Array.isArray(saved.ids) ? saved.ids : [])
    } catch {
      setDismissedAppointments([])
    }
  }, [token])

  useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem('appointment-notices-position') || '{}')
      setReminderOffset(saved.token === token && Number.isInteger(saved.offset) ? saved.offset : 0)
    } catch {
      setReminderOffset(0)
    }
  }, [token])

  useEffect(() => {
    setShouldAnimate(false)
  }, [pageKey])

  useEffect(() => {
    if (profile !== 'colaborador') return undefined
    let active = true
    function loadAppointments() {
      fetch(`${api}/api/agendamentos/meus/avisos`, { headers: { Authorization: `Bearer ${token}` } })
        .then(response => { if (!response.ok) throw new Error(); return response.json() })
        .then(data => {
          if (!active) return
          setAppointments(Array.isArray(data.agendamentos) ? data.agendamentos : [])
          setReferenceDate(new Date())
        })
        .catch(() => { if (active) setAppointments([]) })
    }
    loadAppointments()
    window.addEventListener('appointment-notices:update', loadAppointments)
    return () => {
      active = false
      window.removeEventListener('appointment-notices:update', loadAppointments)
    }
  }, [token, profile])

  useEffect(() => {
    if (profile !== 'colaborador') return undefined
    const interval = window.setInterval(() => setReferenceDate(new Date()), 60000)
    return () => window.clearInterval(interval)
  }, [profile])

  if (profile !== 'colaborador' || !referenceDate) return null

  const today = dayKey(referenceDate)
  const pending = appointments.filter(appointment => appointment.estado === 'agendado')
  const reminders = appointments.filter(appointment => {
    const millisecondsUntilAppointment = new Date(appointment.data_hora).getTime() - referenceDate.getTime()
    return appointment.estado === 'aceite' && millisecondsUntilAppointment >= 0 && millisecondsUntilAppointment <= 24 * 60 * 60 * 1000
  })
  const visibleReminders = reminders.filter(appointment => !dismissedAppointments.includes(appointment.id_agendamento))
  const notices = [
    ...(pending.length ? [{ type: 'pending', appointments: pending }] : []),
    ...visibleReminders.map(appointment => ({ type: 'reminder', appointment }))
  ]
  const activeNoticeIndex = notices.length ? reminderOffset % notices.length : 0
  const activeNotice = notices[activeNoticeIndex]
  const previousNotice = notices.length > 1 ? notices[(activeNoticeIndex - 1 + notices.length) % notices.length] : null
  const nextNotice = notices.length > 1 ? notices[(activeNoticeIndex + 1) % notices.length] : null

  if (notices.length === 0) return null

  function dismiss(appointmentId) {
    setDismissedAppointments(current => {
      const next = [...current, appointmentId]
      window.sessionStorage.setItem('appointment-notices-dismissed', JSON.stringify({ token, ids: next }))
      return next
    })
  }

  function moveNotice(direction) {
    setShouldAnimate(true)
    setReminderOffset(current => {
      const next = (current + direction + notices.length) % notices.length
      window.sessionStorage.setItem('appointment-notices-position', JSON.stringify({ token, offset: next }))
      return next
    })
  }

  function openRequest(event, requestId) {
    event.preventDefault()
    event.stopPropagation()
    window.history.pushState({}, '', `/requests/${requestId}`)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  function noticeText(notice) {
    if (notice.type === 'pending') return notice.appointments.length === 1 ? 'Tem um agendamento a aguardar confirmação.' : `Tem ${notice.appointments.length} agendamentos a aguardar confirmação.`
    return `Tem um ${appointmentLabel(notice.appointment)} ${dayKey(notice.appointment.data_hora) === today ? 'hoje' : 'nas próximas 24 horas'}.`
  }

  function primaryNotice(notice) {
    if (notice.type === 'pending') {
      return notice.appointments.length === 1
        ? <a className="appointment-notice appointment-notice-pending" href={`/requests/${notice.appointments[0].id_pedido}`} onClick={event => openRequest(event, notice.appointments[0].id_pedido)}>{noticeText(notice)}</a>
        : <div className="appointment-notice appointment-notice-pending">{noticeText(notice)}<div className="appointment-notice-links">{notice.appointments.map(appointment => <a key={appointment.id_agendamento} href={`/requests/${appointment.id_pedido}`} onClick={event => openRequest(event, appointment.id_pedido)}>Pedido #{appointment.id_pedido} · {appointment.tipo === 'levantamento' ? 'Levantamento' : 'Entrega'}</a>)}</div></div>
    }

    return <><a className="appointment-notice" href={`/requests/${notice.appointment.id_pedido}`} onClick={event => openRequest(event, notice.appointment.id_pedido)}>{noticeText(notice)}</a><button className="appointment-notice-dismiss" type="button" aria-label={`Fechar lembrete do pedido #${notice.appointment.id_pedido}`} onClick={() => dismiss(notice.appointment.id_agendamento)}>×</button></>
  }

  return <section className="appointment-notices" aria-label="Avisos de agendamentos">
    <div className={`appointment-reminder-deck${notices.length === 1 ? ' appointment-reminder-deck-compact' : ''}${shouldAnimate ? '' : ' appointment-reminder-deck-static'}`} aria-label="Avisos de agendamentos">{previousNotice && <button className="appointment-notice-reminder appointment-notice-background appointment-notice-background-top" type="button" aria-label="Mostrar este aviso" onClick={() => moveNotice(-1)} key={`top-${activeNoticeIndex}-${previousNotice.type}`}><span className={`appointment-notice${previousNotice.type === 'pending' ? ' appointment-notice-pending' : ''}`}>{noticeText(previousNotice)}</span></button>}<div className="appointment-notice-reminder appointment-notice-featured" onClick={event => event.stopPropagation()} key={`main-${activeNoticeIndex}-${activeNotice.type}`}>{primaryNotice(activeNotice)}</div>{notices.length > 2 && nextNotice && <button className="appointment-notice-reminder appointment-notice-background appointment-notice-background-bottom" type="button" aria-label="Mostrar este aviso" onClick={() => moveNotice(1)} key={`bottom-${activeNoticeIndex}-${nextNotice.type}`}><span className={`appointment-notice${nextNotice.type === 'pending' ? ' appointment-notice-pending' : ''}`}>{noticeText(nextNotice)}</span></button>}</div>
  </section>
}

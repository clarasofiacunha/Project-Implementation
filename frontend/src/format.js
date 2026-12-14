// Formatos de data e hora usados na interface (pt-PT).

const dateFormatter = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short' })
const dateTimeFormatter = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short' })
const timeFormatter = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' })

// 13/12/26
export function formatDate(value) {
  return value ? dateFormatter.format(new Date(value)) : '—'
}

// 13/12/26, 09:30
export function formatDateTime(value) {
  return dateTimeFormatter.format(new Date(value))
}

// 09:30
export function formatTime(value) {
  return timeFormatter.format(new Date(value))
}

const DAY = 24 * 60 * 60 * 1000

// Dia de calendário (hora local, sem horas) como número de dias desde 1970 — para comparar e filtrar por data
export function dayNumber(value) {
  const date = new Date(value)
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY)
}

// Converte o número do dia de volta para uma data (meia-noite, hora local)
export function dayDate(day) {
  const utc = new Date(day * DAY)
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
}

const monthYearFormatter = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' })

// "Dezembro de 2026" (só a primeira letra em maiúscula)
export function formatMonthYear(value) {
  const text = monthYearFormatter.format(new Date(value))
  return text.charAt(0).toLocaleUpperCase('pt-PT') + text.slice(1)
}

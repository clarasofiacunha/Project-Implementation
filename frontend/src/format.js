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

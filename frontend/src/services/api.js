// Pedidos à API do backend com o token da sessão.
// Devolve o JSON da resposta; em caso de erro lança ApiError com a mensagem do backend (ou a indicada).

export const apiUrl = import.meta.env.VITE_API_URL || ''

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

// O backend devolve os erros como { error: { code, message } }; o formato antigo { error: 'mensagem' } continua a ser aceite.
export function apiErrorMessage(data) {
  if (typeof data?.error === 'string') return data.error
  if (typeof data?.error?.message === 'string') return data.error.message
  return ''
}

export async function apiRequest(token, path, { method, body, signal, errorMessage = 'Ocorreu um erro inesperado. Tente novamente.' } = {}) {
  const options = { headers: { Authorization: `Bearer ${token}` } }
  if (method) options.method = method
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }
  if (signal) options.signal = signal

  const response = await fetch(`${apiUrl}${path}`, options)
  let data = null
  try { data = await response.json() } catch { /* resposta sem JSON */ }

  if (!response.ok) throw new ApiError(apiErrorMessage(data) || errorMessage, response.status, data)
  return data
}

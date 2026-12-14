const api = import.meta.env.VITE_API_URL || ''
const base = `${api}/api/utilizadores`

export class UserServiceError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

const fallbackMessages = {
  400: 'Os dados enviados são inválidos.',
  401: 'A sessão expirou. Inicie sessão novamente.',
  403: 'Não tem permissão para gerir utilizadores.',
  404: 'Utilizador não encontrado.',
  409: 'Já existe um utilizador com este email.',
}

// O backend devolve erros como { error: 'mensagem' } (rotas de utilizadores)
// ou { error: { code, message } } (autenticação e permissões).
function errorMessage(status, data) {
  if (status === 401) return fallbackMessages[401]
  if (typeof data?.error === 'string') return data.error
  if (typeof data?.error?.message === 'string') return data.error.message
  return fallbackMessages[status] || 'Ocorreu um erro inesperado. Tente novamente.'
}

async function request(token, path, { method = 'GET', body, signal } = {}) {
  const headers = { Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new UserServiceError('Não foi possível comunicar com o servidor.', 0)
  }

  let data = null
  try { data = await response.json() } catch { /* resposta sem JSON */ }

  if (!response.ok) throw new UserServiceError(errorMessage(response.status, data), response.status)
  if (data === null) throw new UserServiceError('Resposta inesperada do servidor.', response.status)
  return data
}

export async function listUsers(token, { perfil, ativo } = {}, signal) {
  const params = new URLSearchParams()
  if (perfil) params.set('perfil', perfil)
  if (ativo === 'true' || ativo === 'false') params.set('ativo', ativo)
  const data = await request(token, params.size ? `?${params}` : '', { signal })
  if (!Array.isArray(data)) throw new UserServiceError('Resposta inesperada do servidor.', 200)
  return data
}

export function createUser(token, { nome, email, cargo, palavraPasse, perfil }) {
  return request(token, '', {
    method: 'POST',
    body: { nome, email, palavra_passe: palavraPasse, perfil, ...(cargo ? { cargo } : {}) },
  })
}

export function setUserStatus(token, id, ativo) {
  return request(token, `/${id}/estado`, { method: 'PATCH', body: { ativo } })
}

export function updateUser(token, id, { nome, email, cargo, perfil }) {
  return request(token, `/${id}`, {
    method: 'PATCH',
    body: { nome, email, cargo, perfil },
  })
}

export function resetUserPassword(token, id, novaPalavraPasse) {
  return request(token, `/${id}/palavra-passe`, {
    method: 'PATCH',
    body: { nova_palavra_passe: novaPalavraPasse },
  })
}

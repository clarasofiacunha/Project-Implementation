import { ApiError, apiErrorMessage, apiRequest } from './api.js'

const base = '/api/utilizadores'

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

function errorMessage(status, data) {
  if (status === 401) return fallbackMessages[401]
  return apiErrorMessage(data) || fallbackMessages[status] || 'Ocorreu um erro inesperado. Tente novamente.'
}

async function request(token, path, { method = 'GET', body, signal } = {}) {
  let data
  try {
    data = await apiRequest(token, `${base}${path}`, { method, body, signal })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    if (error instanceof ApiError) throw new UserServiceError(errorMessage(error.status, error.data), error.status)
    throw new UserServiceError('Não foi possível comunicar com o servidor.', 0)
  }
  if (data === null) throw new UserServiceError('Resposta inesperada do servidor.', 200)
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

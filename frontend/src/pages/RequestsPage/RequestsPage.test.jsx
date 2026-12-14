import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const authState = vi.hoisted(() => ({ user: null }))

vi.mock('../../auth/AuthContext.jsx', () => ({
  useAuth: () => ({ token: 'token-de-teste', user: authState.user }),
}))

import RequestsPage from './RequestsPage.jsx'

const request = {
  id_pedido: 1,
  id_colaborador: 7,
  id_tecnico: 42,
  nome_colaborador: 'Colaborador Teste',
  nome_tecnico: 'Técnico Teste',
  nome_software: 'Microsoft 365',
  versao_software: '1.0',
  tipo: 'instalacao',
  urgencia: 3,
  estado: 'em_analise',
  descricao: 'Descrição do pedido',
  data_criacao_pedido: '2026-12-01T10:00:00.000Z',
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockApi(detail, onRequest = () => json({})) {
  global.fetch = vi.fn((url, options = {}) => {
    if (url.endsWith('/software')) return Promise.resolve(json({ software: [] }))
    if (url === '/api/pedidos' || url.startsWith('/api/pedidos?')) return Promise.resolve(json({ pedidos: [detail] }))
    if (url === `/api/pedidos/${detail.id_pedido}`) {
      return Promise.resolve(json({ pedido: detail, intervencoes: [], agendamentos: [] }))
    }
    return Promise.resolve(onRequest(url, options))
  })
}

async function openRequest() {
  await screen.findByText('Microsoft 365')
  fireEvent.click(within(screen.getByRole('table', { name: 'Pedidos' })).getByText('Microsoft 365'))
  // O texto já existe antes de a janela abrir (showModal corre num efeito); esperar pela janela aberta
  await screen.findByRole('heading', { name: 'Detalhes do pedido' })
}

describe('RequestsPage', () => {
  beforeEach(() => {
    authState.user = { id_utilizador: 42, perfil: 'tecnico', nome: 'Técnico Teste' }
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
    window.history.replaceState({}, '', '/')
  })

  test('só cancela o pedido depois da confirmação', async () => {
    authState.user = { id_utilizador: 7, perfil: 'colaborador', nome: 'Colaborador Teste' }
    const pending = { ...request, estado: 'pendente', id_tecnico: null }
    mockApi(pending, (url, options) => {
      expect(url).toBe('/api/pedidos/1/cancelar')
      expect(options.method).toBe('PATCH')
      return json({ mensagem: 'Pedido cancelado com sucesso.' })
    })

    render(<RequestsPage />)
    await openRequest()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar pedido' }))

    expect(screen.getByRole('heading', { name: 'Cancelar pedido?' })).toBeInTheDocument()
    expect(global.fetch).not.toHaveBeenCalledWith('/api/pedidos/1/cancelar', expect.anything())

    fireEvent.click(screen.getAllByRole('button', { name: 'Cancelar pedido' }).at(-1))

    await waitFor(() => expect(screen.getByText('Pedido cancelado com sucesso.')).toBeInTheDocument())
  })

  test('envia a recusa com motivo pela atualização de estado', async () => {
    mockApi(request, (url, options) => {
      expect(url).toBe('/api/pedidos/1/estado')
      expect(options.method).toBe('PATCH')
      expect(JSON.parse(options.body)).toMatchObject({ estado: 'recusado', motivoRecusa: 'Sem licença' })
      return json({ mensagem: 'Estado do pedido atualizado com sucesso.' })
    })

    render(<RequestsPage />)
    await openRequest()
    fireEvent.click(screen.getByRole('button', { name: 'Alterar estado' }))
    fireEvent.change(screen.getByLabelText('Novo estado'), { target: { value: 'recusado' } })
    fireEvent.change(screen.getByLabelText('Motivo da recusa'), { target: { value: 'Sem licença' } })
    fireEvent.click(screen.getByRole('button', { name: 'Recusar pedido' }))

    await waitFor(() => expect(screen.getByText('Estado do pedido atualizado com sucesso.')).toBeInTheDocument())
  })

  test('não permite assumir um pedido atribuído a outro técnico', async () => {
    const assignedToAnother = { ...request, id_tecnico: 17, nome_tecnico: 'Outra Técnica' }
    mockApi(assignedToAnother, (url, options) => {
      expect(url).toBe('/api/pedidos/1/responsavel')
      expect(options.method).toBe('PATCH')
      return json({ mensagem: 'Pedido assumido com sucesso.' })
    })

    render(<RequestsPage />)
    await openRequest()
    expect(screen.queryByRole('button', { name: 'Assumir pedido' })).not.toBeInTheDocument()
  })

  test('permite ao administrador pesquisar técnico ou colaborador no mesmo filtro', async () => {
    authState.user = { id_utilizador: 1, perfil: 'administrador', nome: 'Admin Teste' }
    global.fetch = vi.fn(url => {
      if (url.endsWith('/software')) return Promise.resolve(json({ software: [] }))
      if (url === '/api/pedidos') return Promise.resolve(json({ pedidos: [
        { ...request, id_pedido: 1, nome_tecnico: 'Sofia Mendes', nome_colaborador: 'Ana Costa' },
        { ...request, id_pedido: 2, nome_tecnico: 'João Silva', nome_colaborador: 'Bruno Ferreira' },
      ] }))
      return Promise.resolve(json({}))
    })

    render(<RequestsPage />)
    const table = await screen.findByRole('table', { name: 'Pedidos' })
    const search = screen.getByLabelText('Técnico ou colaborador')
    fireEvent.change(search, { target: { value: 'joao' } })

    expect(within(table).getByText('João Silva')).toBeInTheDocument()
    expect(within(table).queryByText('Sofia Mendes')).not.toBeInTheDocument()
    expect(screen.getByText('1 pedido')).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'ana' } })
    expect(within(table).getByText('Sofia Mendes')).toBeInTheDocument()
    expect(within(table).queryByText('João Silva')).not.toBeInTheDocument()
    expect(global.fetch).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Pedidos' })).getByText('João Silva')).toBeInTheDocument())
  })

  test('não mostra o filtro de colaborador ao próprio colaborador', async () => {
    authState.user = { id_utilizador: 7, perfil: 'colaborador', nome: 'Colaborador Teste' }
    mockApi(request)

    render(<RequestsPage />)

    expect(screen.queryByLabelText('Colaborador')).not.toBeInTheDocument()
  })

  test('mostra os pedidos atribuídos ao técnico na lista própria sem a coluna de técnico', async () => {
    mockApi(request)
    window.history.replaceState({}, '', '/my-requests')

    render(<RequestsPage onlyMine />)

    await screen.findByText('Microsoft 365')
    expect(screen.queryByRole('columnheader', { name: 'Técnico' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Atribuição')).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Atribuídos a outro técnico' })).not.toBeInTheDocument()
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/pedidos?responsavel=meu',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-de-teste' } }),
    )

    fireEvent.click(within(screen.getByRole('table', { name: 'Pedidos' })).getByText('Microsoft 365'))
    await screen.findByText('Pedido #1')
    expect(window.history.state).toMatchObject({ from: '/my-requests' })
  })

  test('mostra pedidos por atribuir na lista do técnico sem limitar aos seus pedidos', async () => {
    mockApi({ ...request, estado: 'pendente', id_tecnico: null, nome_tecnico: null })
    window.history.replaceState({}, '', '/my-requests')

    render(<RequestsPage onlyMine />)
    await screen.findByRole('table', { name: 'Pedidos' })
    fireEvent.change(screen.getByLabelText('Atribuição'), { target: { value: 'por_atribuir' } })

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      '/api/pedidos?atribuicao=por_atribuir',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-de-teste' } }),
    ))
    expect(await screen.findByRole('table', { name: 'Pedidos' })).toBeInTheDocument()
  })

  test('permite ao técnico filtrar pedidos por atribuição', async () => {
    mockApi(request)

    render(<RequestsPage />)
    await screen.findByText('Microsoft 365')
    expect(screen.getByRole('option', { name: 'Atribuídos a outro técnico' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Atribuição'), { target: { value: 'por_atribuir' } })

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      '/api/pedidos?atribuicao=por_atribuir',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-de-teste' } }),
    ))
  })

  test('permite ao administrador atribuir o pedido a um técnico ativo', async () => {
    authState.user = { id_utilizador: 1, perfil: 'administrador', nome: 'Admin Teste' }
    mockApi(request, (url, options) => {
      if (url === '/api/utilizadores?perfil=tecnico&ativo=true') {
        return json([{ id_utilizador: 17, nome: 'Técnica Nova', perfil: 'tecnico', ativo: true }])
      }
      expect(url).toBe('/api/pedidos/1/tecnico')
      expect(options.method).toBe('PATCH')
      expect(JSON.parse(options.body)).toEqual({ idTecnico: 17 })
      return json({ mensagem: 'Técnico atribuído com sucesso.' })
    })

    render(<RequestsPage />)
    await openRequest()
    expect(screen.getByRole('button', { name: 'Alterar estado' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Alterar técnico' }))
    await screen.findByRole('option', { name: 'Técnica Nova' })
    fireEvent.change(screen.getByLabelText('Técnico responsável'), { target: { value: '17' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar técnico' }))

    await waitFor(() => expect(screen.getByText('Técnico atribuído com sucesso.')).toBeInTheDocument())
  })

  test('mostra atribuição ao administrador num pedido pendente sem técnico', async () => {
    authState.user = { id_utilizador: 1, perfil: 'administrador', nome: 'Admin Teste' }
    const pending = { ...request, estado: 'pendente', id_tecnico: null, nome_tecnico: null }
    mockApi(pending, (url, options) => {
      if (url === '/api/utilizadores?perfil=tecnico&ativo=true') {
        return json([{ id_utilizador: 17, nome: 'Técnica Nova', perfil: 'tecnico', ativo: true }])
      }
      expect(url).toBe('/api/pedidos/1/tecnico')
      expect(options.method).toBe('PATCH')
      expect(JSON.parse(options.body)).toEqual({ idTecnico: 17 })
      return json({ mensagem: 'Técnico atribuído com sucesso.' })
    })

    render(<RequestsPage />)
    await openRequest()
    expect(screen.queryByRole('button', { name: 'Alterar estado' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Atribuir técnico' }))
    await screen.findByRole('option', { name: 'Técnica Nova' })
    fireEvent.change(screen.getByLabelText('Técnico responsável'), { target: { value: '17' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Atribuir técnico' }).at(-1))

    await waitFor(() => expect(screen.getByText('Técnico atribuído com sucesso.')).toBeInTheDocument())
  })
})

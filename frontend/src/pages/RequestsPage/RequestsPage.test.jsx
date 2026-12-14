import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const authState = vi.hoisted(() => ({ user: null }))

vi.mock('../../auth/AuthContext.jsx', () => ({
  useAuth: () => ({ token: 'token-de-teste', user: authState.user }),
}))

import RequestsPage from './RequestsPage.jsx'
import { dayNumber } from '../../format.js'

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

  test('não regista uma intervenção sem texto e mostra o erro', async () => {
    const onRequest = vi.fn(() => json({}))
    mockApi({ ...request, estado: 'em_execucao' }, onRequest)

    render(<RequestsPage />)
    await openRequest()
    fireEvent.click(screen.getByRole('button', { name: '+ Nova intervenção' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Nova intervenção' }), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registar intervenção' }))

    const dialog = screen.getByRole('dialog', { name: 'Nova intervenção' })
    expect(await within(dialog).findByText('Escreva a descrição da intervenção.')).toBeInTheDocument()
    expect(onRequest).not.toHaveBeenCalled()
  })

  test('o tipo do novo agendamento é uma lista com levantamento e entrega', async () => {
    mockApi({ ...request, estado: 'em_execucao' })

    render(<RequestsPage />)
    await openRequest()
    fireEvent.click(screen.getByRole('button', { name: '+ Novo agendamento' }))
    const tipo = screen.getByRole('combobox', { name: 'Tipo' })
    expect(tipo).toBeEnabled()
    expect(tipo).toHaveValue('levantamento')
    expect(screen.getByRole('option', { name: 'Levantamento' })).toBeEnabled()
    // Sem levantamento realizado a entrega aparece mas não pode ser escolhida
    expect(screen.getByRole('option', { name: 'Entrega (depois do levantamento)' })).toBeDisabled()
  })

  test('depois de marcar o levantamento continua a poder criar agendamentos, incluindo a entrega', async () => {
    const appointment = { id_agendamento: 5, id_pedido: 1, tipo: 'levantamento', estado: 'agendado', data_hora: '2027-01-10T10:00:00.000Z', local: 'Sala 1' }
    mockApi({ ...request, estado: 'em_execucao' })
    const baseFetch = global.fetch
    global.fetch = vi.fn((url, options) => url === '/api/pedidos/1'
      ? Promise.resolve(json({ pedido: { ...request, estado: 'em_execucao' }, intervencoes: [], agendamentos: [appointment] }))
      : baseFetch(url, options))

    render(<RequestsPage />)
    await openRequest()
    fireEvent.click(await screen.findByRole('button', { name: '+ Novo agendamento' }))
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveValue('entrega')
    expect(screen.getByRole('option', { name: 'Levantamento' })).toBeEnabled()
    expect(screen.getByRole('option', { name: 'Entrega' })).toBeEnabled()
  })

  test('só altera o agendamento depois da confirmação', async () => {
    const appointment = { id_agendamento: 5, id_pedido: 1, tipo: 'levantamento', estado: 'agendado', data_hora: '2027-01-10T10:00:00.000Z', local: 'Sala 1' }
    const onRequest = vi.fn(() => json({ mensagem: 'Agendamento atualizado.' }))
    mockApi({ ...request, estado: 'em_execucao' }, onRequest)
    const baseFetch = global.fetch
    global.fetch = vi.fn((url, options) => url === '/api/pedidos/1'
      ? Promise.resolve(json({ pedido: { ...request, estado: 'em_execucao' }, intervencoes: [], agendamentos: [appointment] }))
      : baseFetch(url, options))

    render(<RequestsPage />)
    await openRequest()
    fireEvent.click(await screen.findByText(/Sala 1/))
    fireEvent.change(screen.getByLabelText('Local'), { target: { value: 'Sala 2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar alteração' }))

    const confirmation = await screen.findByRole('alertdialog')
    expect(confirmation).toHaveTextContent('Local: Sala 1 → Sala 2')
    expect(onRequest).not.toHaveBeenCalled()

    fireEvent.click(within(confirmation).getByRole('button', { name: 'Sim, alterar' }))
    await waitFor(() => expect(onRequest).toHaveBeenCalledWith('/api/agendamentos/5/detalhes', expect.objectContaining({ method: 'PATCH' })))
    expect(JSON.parse(onRequest.mock.calls[0][1].body)).toMatchObject({ local: 'Sala 2' })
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
    expect(screen.queryByRole('button', { name: 'Ficar com este pedido' })).not.toBeInTheDocument()
  })

  test('o administrador filtra por técnico e por colaborador em campos separados', async () => {
    authState.user = { id_utilizador: 1, perfil: 'administrador', nome: 'Admin Teste' }
    const pedidos = [
      { ...request, id_pedido: 1, id_tecnico: 21, nome_tecnico: 'Sofia Mendes', id_colaborador: 31, nome_colaborador: 'Mariana Costa' },
      { ...request, id_pedido: 2, id_tecnico: 22, nome_tecnico: 'Daniel Ferreira', id_colaborador: 32, nome_colaborador: 'Ana Silva' },
    ]
    global.fetch = vi.fn(url => {
      if (url.endsWith('/software')) return Promise.resolve(json({ software: [] }))
      if (url.startsWith('/api/pedidos')) return Promise.resolve(json({ pedidos }))
      return Promise.resolve(json({}))
    })

    render(<RequestsPage />)
    await screen.findByRole('table', { name: 'Pedidos' })

    // Técnico: lista por ordem alfabética, com a opção "Por atribuir"
    const technician = screen.getByLabelText('Técnico')
    expect(within(technician).getAllByRole('option').map(option => option.textContent)).toEqual(['Todos', 'Por atribuir', 'Daniel Ferreira', 'Sofia Mendes'])
    fireEvent.change(technician, { target: { value: '21' } })
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/api/pedidos?tecnico_id=21', expect.anything()))
    fireEvent.change(technician, { target: { value: '' } })
    await screen.findByText('2 pedidos')

    // Colaborador: ao escrever a lista filtra; os nomes que começam pelo texto aparecem primeiro
    const collaborator = screen.getByLabelText('Colaborador')
    fireEvent.focus(collaborator)
    fireEvent.change(collaborator, { target: { value: 'ana' } })
    const listbox = screen.getByRole('listbox')
    expect(within(listbox).getAllByRole('option').map(option => option.textContent)).toEqual(['Todos', 'Ana Silva', 'Mariana Costa'])

    // Escolher um nome filtra por esse colaborador (não pelo texto "ana", que também apanhava a Mariana)
    fireEvent.mouseDown(within(listbox).getByRole('option', { name: 'Ana Silva' }))
    await screen.findByText('1 pedido')
    expect(collaborator).toHaveValue('Ana Silva')

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    await screen.findByText('2 pedidos')
  })
  test('filtra os pedidos pela data de criação com o slider', async () => {
    authState.user = { id_utilizador: 7, perfil: 'colaborador', nome: 'Colaborador Teste' }
    const pedidos = [
      { ...request, id_pedido: 1, nome_software: 'Slack', data_criacao_pedido: '2026-12-01T10:00:00.000Z' },
      { ...request, id_pedido: 2, nome_software: 'Jira', data_criacao_pedido: '2026-12-10T10:00:00.000Z' },
    ]
    global.fetch = vi.fn(url => {
      if (url.endsWith('/software')) return Promise.resolve(json({ software: [] }))
      if (url.startsWith('/api/pedidos')) return Promise.resolve(json({ pedidos }))
      return Promise.resolve(json({}))
    })

    render(<RequestsPage />)
    await screen.findByText('2 pedidos')

    // Mover o cursor "Desde" para o dia do pedido mais recente deixa só esse pedido
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: String(dayNumber('2026-12-10T10:00:00.000Z')) } })
    await screen.findByText('1 pedido')
    expect(screen.getByText('Jira')).toBeInTheDocument()
    expect(screen.queryByText('Slack')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    await screen.findByText('2 pedidos')
  })

  test('ordena a lista e filtra por tipo', async () => {
    authState.user = { id_utilizador: 7, perfil: 'colaborador', nome: 'Colaborador Teste' }
    const pedidos = [
      { ...request, id_pedido: 1, urgencia: 2, estado: 'concluido', nome_software: 'Slack', data_criacao_pedido: '2026-12-05T10:00:00.000Z' },
      { ...request, id_pedido: 2, urgencia: 5, estado: 'pendente', nome_software: 'Zoom Workplace', data_criacao_pedido: '2026-12-01T10:00:00.000Z' },
      { ...request, id_pedido: 3, urgencia: 3, estado: 'em_execucao', nome_software: 'Figma', data_criacao_pedido: '2026-12-09T10:00:00.000Z' },
    ]
    global.fetch = vi.fn(url => {
      if (url.endsWith('/software')) return Promise.resolve(json({ software: [] }))
      if (url.startsWith('/api/pedidos')) return Promise.resolve(json({ pedidos }))
      return Promise.resolve(json({}))
    })
    const order = () => within(screen.getByRole('table', { name: 'Pedidos' })).getAllByRole('row').slice(1).map(row => row.firstChild.textContent)

    render(<RequestsPage />)
    await screen.findByText('3 pedidos')
    const sort = screen.getByLabelText('Ordenar por')

    fireEvent.change(sort, { target: { value: 'recentes' } })
    expect(order()).toEqual(['3', '1', '2'])
    fireEvent.change(sort, { target: { value: 'antigos' } })
    expect(order()).toEqual(['2', '1', '3'])
    fireEvent.change(sort, { target: { value: 'estado' } })
    expect(order()).toEqual(['2', '3', '1'])
    fireEvent.change(sort, { target: { value: 'software' } })
    expect(order()).toEqual(['3', '1', '2'])

    // Tipo é enviado à API como os outros filtros
    fireEvent.click(screen.getByRole('radio', { name: 'Ativação' }))
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/api/pedidos?tipo=ativacao', expect.anything()))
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

  test('o técnico escolhe entre todos, os seus pedidos e os disponíveis', async () => {
    mockApi(request)

    render(<RequestsPage />)
    await screen.findByText('Microsoft 365')
    expect(screen.queryByRole('option', { name: 'Atribuídos a outro técnico' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Disponíveis' }))
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      '/api/pedidos?atribuicao=por_atribuir',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-de-teste' } }),
    ))
    fireEvent.click(screen.getByRole('radio', { name: 'Os meus' }))
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      '/api/pedidos?atribuicao=meus',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-de-teste' } }),
    ))
  })
  test('o administrador só troca o técnico em pedidos pendentes sem técnico ou em análise', async () => {
    authState.user = { id_utilizador: 1, perfil: 'administrador', nome: 'Admin Teste' }
    for (const estado of ['em_execucao', 'concluido', 'cancelado', 'recusado']) {
      mockApi({ ...request, estado })
      render(<RequestsPage />)
      await openRequest()
      expect(screen.queryByRole('button', { name: 'Alterar técnico' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Atribuir técnico' })).not.toBeInTheDocument()
      cleanup()
    }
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

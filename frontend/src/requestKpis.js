import { activeStates } from './labels.js'

const isActive = request => activeStates.includes(request.estado)

// Indicadores do topo por perfil, iguais na página inicial e na página de pedidos.
// Cada indicador tem o nome, o total (sobre a lista recebida) e a lista filtrada que abre.
export function requestKpis(user, requests) {
  const count = predicate => requests.filter(predicate).length
  const unassigned = { label: 'Por atribuir', value: count(request => request.id_tecnico == null && isActive(request)), href: '/requests?atribuicao=por_atribuir&estado=pendente' }
  const inProgress = { label: 'Em execução', value: count(request => request.estado === 'em_execucao'), href: '/requests?estado=em_execucao' }

  if (user?.perfil === 'administrador') return [
    unassigned,
    { label: 'Urgência muito alta', value: count(request => request.urgencia === 5 && isActive(request)), href: '/requests?urgencia=5&estado=ativos' },
    inProgress,
  ]
  if (user?.perfil === 'tecnico') return [
    unassigned,
    { label: 'Os meus ativos', value: count(request => Number(request.id_tecnico) === Number(user.id_utilizador) && isActive(request)), href: '/requests?atribuicao=meus&estado=ativos' },
    inProgress,
  ]
  return [
    { label: 'Pendentes', value: count(request => request.estado === 'pendente'), href: '/requests?estado=pendente' },
    { label: 'Em análise', value: count(request => request.estado === 'em_analise'), href: '/requests?estado=em_analise' },
    inProgress,
  ]
}

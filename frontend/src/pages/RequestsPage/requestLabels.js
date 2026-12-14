// Nomes e formatos partilhados pela lista de pedidos e pelo detalhe do pedido.
export const states = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  em_execucao: 'Em execução',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  recusado: 'Recusado',
}
export const types = { instalacao: 'Instalação', ativacao: 'Ativação' }

export function date(value) {
  return value ? new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short' }).format(new Date(value)) : '—'
}

// Nomes mostrados na interface para os valores guardados na base de dados.
// Usar sempre estes mapas em vez de escrever os nomes em cada página.

export const requestStates = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  em_execucao: 'Em execução',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  recusado: 'Recusado',
}

// Estados em que o pedido ainda está a ser tratado
export const activeStates = ['pendente', 'em_analise', 'em_execucao']

export const requestTypes = { instalacao: 'Instalação', ativacao: 'Ativação' }

// Índice 0 = urgência 1 … índice 4 = urgência 5
export const urgencyLabels = ['Muito baixa', 'Baixa', 'Normal', 'Alta', 'Muito alta']

export const appointmentTypes = { levantamento: 'Levantamento', entrega: 'Entrega' }

export const appointmentStates = {
  agendado: 'A aguardar resposta',
  aceite: 'Aceite',
  recusado: 'Recusado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
}

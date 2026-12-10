const TRANSICOES_PERMITIDAS = Object.freeze({
    pendente: Object.freeze(['em_analise', 'cancelado']),
    em_analise: Object.freeze(['em_execucao', 'recusado']),
    em_execucao: Object.freeze(['concluido'])
});

const ESTADOS_PEDIDO = Object.freeze([
    'pendente',
    'em_analise',
    'em_execucao',
    'concluido',
    'cancelado',
    'recusado'
]);

function validarTransicaoPedido(
    estadoAtual,
    estadoPretendido,
    {
        motivoRecusa,
        agora = () => new Date(),
        permitirCancelamento = true
    } = {}
) {
    if (!ESTADOS_PEDIDO.includes(estadoAtual)) {
        return {
            valida: false,
            erro: {
                code: 'INVALID_CURRENT_STATE',
                message: 'O estado atual do pedido é inválido.'
            }
        };
    }

    if (!ESTADOS_PEDIDO.includes(estadoPretendido)) {
        return {
            valida: false,
            erro: {
                code: 'INVALID_TARGET_STATE',
                message: 'O estado pretendido é inválido.'
            }
        };
    }

    if (
        !TRANSICOES_PERMITIDAS[estadoAtual]?.includes(estadoPretendido) ||
        (!permitirCancelamento && estadoPretendido === 'cancelado')
    ) {
        return {
            valida: false,
            erro: {
                code: 'INVALID_TRANSITION',
                message: 'A transição de estado solicitada não é permitida.'
            }
        };
    }

    if (
        estadoPretendido === 'recusado' &&
        (typeof motivoRecusa !== 'string' || motivoRecusa.trim() === '')
    ) {
        return {
            valida: false,
            erro: {
                code: 'MOTIVO_RECUSA_REQUIRED',
                message: 'É obrigatório indicar o motivo da recusa.'
            }
        };
    }

    const alteracoes = {
        estado: estadoPretendido,
        motivo_recusa: estadoPretendido === 'recusado'
            ? motivoRecusa.trim()
            : null
    };

    if (estadoPretendido === 'concluido') {
        alteracoes.data_conclusao = agora();
    }

    return { valida: true, alteracoes };
}

module.exports = {
    ESTADOS_PEDIDO,
    TRANSICOES_PERMITIDAS,
    validarTransicaoPedido
};

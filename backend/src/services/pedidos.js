const ESTADOS_PEDIDO_ATIVO = Object.freeze([
    'pendente',
    'em_analise',
    'em_execucao'
]);

// Estados finais: o pedido já não pode ser tratado
const ESTADOS_PEDIDO_TERMINAL = Object.freeze([
    'concluido',
    'cancelado',
    'recusado'
]);

async function obterPedidoAtivo(client, idColaborador, idSoftware) {
    const { rows } = await client.query(
        `
        SELECT id_pedido, estado
        FROM pedido
        WHERE id_colaborador = $1
          AND id_software = $2
          AND estado = ANY($3::estado_pedido[])
        ORDER BY data_criacao_pedido DESC
        LIMIT 1
        `,
        [
            idColaborador,
            idSoftware,
            ESTADOS_PEDIDO_ATIVO
        ]
    );

    return rows[0] || null;
}

module.exports = {
    ESTADOS_PEDIDO_ATIVO,
    ESTADOS_PEDIDO_TERMINAL,
    obterPedidoAtivo
};

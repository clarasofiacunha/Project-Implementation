
async function criarSoftware(
    client,
    nome = 'Software Teste',
    versao = '1.0'
) {
    const { rows: [software] } = await client.query(`
        INSERT INTO software (nome, versao)
        VALUES ($1, $2)
        RETURNING id_software
    `, [nome, versao]);

    return software.id_software;
}
async function criarPedido(
    client,
    colaboradorId,
    softwareId,
    estado = 'pendente',
    tecnicoId = null
) {
    const dataCriacao = new Date(Date.now() - 60_000);
    const dataConclusao = estado === 'concluido'
        ? new Date()
        : null;

    const { rows: [pedido] } = await client.query(`
        INSERT INTO pedido (
            id_colaborador,
            id_tecnico,
            id_software,
            tipo,
            urgencia,
            estado,
            data_criacao_pedido,
            data_conclusao,
            motivo_recusa
        )
        VALUES ($1, $7, $2, 'instalacao', 3, $3, $4, $5, $6)
        RETURNING id_pedido
    `, [
        colaboradorId,
        softwareId,
        estado,
        dataCriacao,
        dataConclusao,
        estado === 'recusado' ? 'Motivo de teste' : null,
        tecnicoId
    ]);

    return pedido;
}

async function criarPedidoDetalhado(client, dados) {
    const {
        colaboradorId,
        tecnicoId = null,
        softwareId,
        urgencia = 3,
        estado = 'pendente',
        dataCriacao,
        dataConclusao = null,
        motivoRecusa = null
    } = dados;

    const { rows: [pedido] } = await client.query(`
        INSERT INTO pedido (
            id_colaborador,
            id_tecnico,
            id_software,
            tipo,
            urgencia,
            estado,
            data_criacao_pedido,
            data_conclusao,
            motivo_recusa
        )
        VALUES ($1, $2, $3, 'instalacao', $4, $5, $6, $7, $8)
        RETURNING *
    `, [
        colaboradorId,
        tecnicoId,
        softwareId,
        urgencia,
        estado,
        dataCriacao,
        dataConclusao,
        motivoRecusa
    ]);

    return pedido;
}

async function criarAgendamento(
    client,
    pedidoId,
    dataHora,
    local
) {
    const { rows: [agendamento] } = await client.query(`
        INSERT INTO agendamento (
            id_pedido,
            id_responsavel,
            tipo,
            data_hora,
            local,
            estado
        )
        VALUES ($1, NULL, 'levantamento', $2, $3, 'agendado')
        RETURNING *
    `, [pedidoId, dataHora, local]);

    return agendamento;
}

async function criarAgendamentoDetalhado(client, dados) {
    const {
        pedidoId,
        responsavelId = null,
        tipo,
        dataHora,
        local,
        estado = 'agendado'
    } = dados;

    const { rows: [agendamento] } = await client.query(`
        INSERT INTO agendamento (
            id_pedido,
            id_responsavel,
            tipo,
            data_hora,
            local,
            estado
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
    `, [
        pedidoId,
        responsavelId,
        tipo,
        dataHora,
        local,
        estado
    ]);

    return agendamento;
}

async function criarIntervencao(
    client,
    pedidoId,
    descricao = 'Intervenção de teste'
) {
    const { rows: [intervencao] } = await client.query(`
        INSERT INTO intervencao (id_pedido, descricao)
        VALUES ($1, $2)
        RETURNING *
    `, [pedidoId, descricao]);

    return intervencao;
}

async function criarIntervencaoComData(
    client,
    pedidoId,
    dataHora,
    descricao
) {
    const { rows: [intervencao] } = await client.query(`
        INSERT INTO intervencao (
            id_pedido,
            data_hora,
            descricao
        )
        VALUES ($1, $2, $3)
        RETURNING *
    `, [pedidoId, dataHora, descricao]);

    return intervencao;
}

module.exports = {
    criarSoftware,
    criarPedido,
    criarPedidoDetalhado,
    criarAgendamento,
    criarAgendamentoDetalhado,
    criarIntervencao,
    criarIntervencaoComData
};

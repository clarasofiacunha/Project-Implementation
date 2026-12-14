
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { createTestDatabase } = require('./helpers/database');

const {
    authConfig,
    criarToken,
    criarUtilizador,
    criarSessao
} = require('./helpers/auth');

const {
    criarSoftware,
    criarPedido,
    criarAgendamentoDetalhado
} = require('./helpers/factories');

const { iniciarServidor } = require('./helpers/server');

test('rotas de agendamentos permitem criar e consultar agendamentos', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    // Utilizadores
    const colaborador = await criarUtilizador(
        client,
        'Colaborador Teste',
        'colaborador-agendamentos@example.test',
        'colaborador'
    );

    const tecnico = await criarUtilizador(
        client,
        'Técnico Teste',
        'tecnico-agendamentos@example.test',
        'tecnico'
    );

    const colaboradorSession = await criarSessao(
        client,
        colaborador.id_utilizador
    );

    const tecnicoSession = await criarSessao(
        client,
        tecnico.id_utilizador
    );

    const tokenColaborador = criarToken(
        colaborador.id_utilizador,
        colaboradorSession
    );

    const tokenTecnico = criarToken(
        tecnico.id_utilizador,
        tecnicoSession
    );

    // Pedidos
    const softwareId = await criarSoftware(client);

    const pedido = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'em_execucao',
        tecnico.id_utilizador
    );

    const pedidoEmAnalise = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'em_analise',
        tecnico.id_utilizador
    );

    const pedidoConcluido = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'concluido',
        tecnico.id_utilizador
    );

    const pedidoCancelado = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'cancelado',
        tecnico.id_utilizador
    );

    const pedidoRecusado = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'recusado',
        tecnico.id_utilizador
    );

    // Agendamento existente: o levantamento já foi realizado
    await criarAgendamentoDetalhado(client, {
        pedidoId: pedido.id_pedido,
        responsavelId: tecnico.id_utilizador,
        tipo: 'levantamento',
        dataHora: '2027-01-10T10:00:00Z',
        local: 'Sala A',
        estado: 'realizado'
    });

    const { request } = await iniciarServidor(t, client, authConfig);

    // 1. Criação de agendamento
    await t.test('técnico consegue criar um agendamento', async () => {
        const response = await request(
            'POST',
            `/api/pedidos/${pedido.id_pedido}/agendamentos`,
            {
                token: tokenTecnico,
                body: {
                    tipo: 'entrega',
                    dataHora: '2027-01-15T10:00:00Z',
                    local: 'Sala C'
                }
            }
        );

        assert.equal(response.status, 201);
        assert.equal(
            response.body.mensagem,
            'Agendamento criado com sucesso.'
        );

        const agendamento = response.body.agendamento;

        assert.equal(agendamento.id_pedido, pedido.id_pedido);
        assert.equal(
            agendamento.id_responsavel,
            tecnico.id_utilizador
        );
        assert.equal(agendamento.nome_responsavel, tecnico.nome);
        assert.equal(agendamento.tipo, 'entrega');
        assert.equal(agendamento.local, 'Sala C');
        assert.equal(agendamento.estado, 'agendado');
    });

    // 2. Permissões
    await t.test('colaborador não pode criar agendamentos', async () => {
        const response = await request(
            'POST',
            `/api/pedidos/${pedido.id_pedido}/agendamentos`,
            {
                token: tokenColaborador,
                body: {
                    tipo: 'levantamento',
                    dataHora: '2027-01-20T10:00:00Z',
                    local: 'Sala A'
                }
            }
        );

        assert.equal(response.status, 403);
    });

    // 3. Pedido inexistente
    await t.test('devolve 404 quando o pedido não existe', async () => {
        const response = await request(
            'POST',
            '/api/pedidos/2147483647/agendamentos',
            {
                token: tokenTecnico,
                body: {
                    tipo: 'levantamento',
                    dataHora: '2027-01-20T10:00:00Z',
                    local: 'Sala A'
                }
            }
        );

        assert.equal(response.status, 404);
    });

    // 4. Pedidos em estados terminais
    await t.test(
        'não permite agendar pedidos concluídos, cancelados ou recusados',
        async () => {
            const pedidosTerminados = [
                pedidoConcluido,
                pedidoCancelado,
                pedidoRecusado
            ];

            for (const pedidoTerminado of pedidosTerminados) {
                const response = await request(
                    'POST',
                    `/api/pedidos/${pedidoTerminado.id_pedido}/agendamentos`,
                    {
                        token: tokenTecnico,
                        body: {
                            tipo: 'levantamento',
                            dataHora: '2027-01-20T10:00:00Z',
                            local: 'Sala A'
                        }
                    }
                );

                assert.equal(response.status, 409);
            }
        }
    );

    // 4b. Só em execução
    await t.test('não permite agendar pedidos que ainda não estão em execução', async () => {
        const response = await request(
            'POST',
            `/api/pedidos/${pedidoEmAnalise.id_pedido}/agendamentos`,
            {
                token: tokenTecnico,
                body: {
                    tipo: 'levantamento',
                    dataHora: '2027-01-20T10:00:00Z',
                    local: 'Sala A'
                }
            }
        );

        assert.equal(response.status, 409);
        assert.equal(response.body.error.code, 'PEDIDO_CANNOT_BE_SCHEDULED');
    });

    // 4c. Depois de marcar o levantamento continua a ser possível criar mais agendamentos
    await t.test('permite criar mais agendamentos depois de marcar o levantamento', async () => {
        const novoPedido = await criarPedido(
            client,
            colaborador.id_utilizador,
            softwareId,
            'em_execucao',
            tecnico.id_utilizador
        );
        const criar = (tipo, dataHora) => request(
            'POST',
            `/api/pedidos/${novoPedido.id_pedido}/agendamentos`,
            { token: tokenTecnico, body: { tipo, dataHora, local: 'Sala B' } }
        );

        const entregaSemLevantamento = await criar('entrega', '2027-02-01T10:00:00Z');
        assert.equal(entregaSemLevantamento.status, 409);
        assert.equal(entregaSemLevantamento.body.error.code, 'PICKUP_REQUIRED');

        assert.equal((await criar('levantamento', '2027-02-01T10:00:00Z')).status, 201);
        assert.equal((await criar('levantamento', '2027-02-02T10:00:00Z')).status, 201);
        assert.equal((await criar('entrega', '2027-02-03T10:00:00Z')).status, 201);
        assert.equal((await criar('entrega', '2027-02-04T10:00:00Z')).status, 201);
    });

    // 5. Consulta dos agendamentos
    await t.test(
        'técnico consegue consultar os agendamentos por ordem cronológica',
        async () => {
            const response = await request(
                'GET',
                `/api/pedidos/${pedido.id_pedido}/agendamentos`,
                { token: tokenTecnico }
            );

            assert.equal(response.status, 200);
            assert.equal(response.body.agendamentos.length, 2);

            const datas = response.body.agendamentos.map(
                item => new Date(item.data_hora).toISOString()
            );

            assert.deepEqual(datas, [
                '2027-01-10T10:00:00.000Z',
                '2027-01-15T10:00:00.000Z'
            ]);

            assert.ok(response.body.agendamentos.every(
                item => item.id_pedido === pedido.id_pedido
            ));
        }
    );

    // 5b. Próximos agendamentos do colaborador (página inicial e avisos)
    await t.test('colaborador vê os seus próximos agendamentos com o local', async () => {
        const response = await request(
            'GET',
            '/api/agendamentos/meus/avisos',
            { token: tokenColaborador }
        );

        assert.equal(response.status, 200);
        const entrega = response.body.agendamentos.find(item => item.tipo === 'entrega');
        assert.ok(entrega);
        assert.equal(entrega.local, 'Sala C');
        assert.equal(entrega.id_pedido, pedido.id_pedido);
        // O levantamento já realizado não aparece
        assert.ok(response.body.agendamentos.every(item => ['agendado', 'aceite'].includes(item.estado)));
    });

    // 6. Lista vazia
    await t.test(
        'devolve uma lista vazia quando o pedido não tem agendamentos',
        async () => {
            const pedidoSemAgendamentos = await criarPedido(
                client,
                colaborador.id_utilizador,
                softwareId
            );

            const response = await request(
                'GET',
                `/api/pedidos/${pedidoSemAgendamentos.id_pedido}/agendamentos`,
                { token: tokenTecnico }
            );

            assert.equal(response.status, 200);
            assert.deepEqual(response.body, {
                agendamentos: []
            });
        }
    );
});

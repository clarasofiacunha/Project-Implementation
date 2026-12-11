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
    criarPedidoDetalhado,
    criarIntervencaoComData,
    criarAgendamentoDetalhado
} = require('./helpers/factories');

const { iniciarServidor } = require('./helpers/server');

const unauthorized = {
    error: {
        code: 'UNAUTHORIZED',
        message: 'Autenticação inválida.'
    }
};

test(
    'GET /pedidos/:id devolve os detalhes do pedido e respeita as permissões',
    {
        skip: !process.env.TEST_DATABASE_URL &&
            !process.env.REQUIRE_TEST_DATABASE
    },
    async t => {
        const { client, migrate } = await createTestDatabase(t);
        await migrate();

        // Utilizadores
        const colaborador = await criarUtilizador(
            client,
            'Colaborador Teste',
            'colaborador-detalhe@example.test',
            'colaborador'
        );

        const segundoColaborador = await criarUtilizador(
            client,
            'Segundo Colaborador',
            'segundo-colaborador-detalhe@example.test',
            'colaborador'
        );

        const tecnico = await criarUtilizador(
            client,
            'Técnico Teste',
            'tecnico-detalhe@example.test',
            'tecnico'
        );

        const administrador = await criarUtilizador(
            client,
            'Administrador Teste',
            'administrador-detalhe@example.test',
            'administrador'
        );

        const softwareId = await criarSoftware(
            client,
            'Software Detalhe'
        );

        // Sessões e tokens
        const utilizadores = {
            colaborador,
            segundoColaborador,
            tecnico,
            administrador
        };

        const tokens = {};

        for (const [nome, user] of Object.entries(utilizadores)) {
            const sessionId = await criarSessao(
                client,
                user.id_utilizador
            );

            tokens[nome] = criarToken(
                user.id_utilizador,
                sessionId
            );
        }

        // Pedidos
        const pedidoProprio = await criarPedidoDetalhado(client, {
            colaboradorId: colaborador.id_utilizador,
            tecnicoId: tecnico.id_utilizador,
            softwareId,
            dataCriacao: '2026-01-10T10:00:00Z'
        });

        await client.query('UPDATE pedido SET descricao = $1 WHERE id_pedido = $2', [
            'Instalar no portátil de trabalho.', pedidoProprio.id_pedido
        ]);

        const pedidoAlheio = await criarPedidoDetalhado(client, {
            colaboradorId: segundoColaborador.id_utilizador,
            softwareId,
            urgencia: 2,
            dataCriacao: '2026-01-11T10:00:00Z'
        });

        const pedidoConcluido = await criarPedidoDetalhado(client, {
            colaboradorId: colaborador.id_utilizador,
            tecnicoId: tecnico.id_utilizador,
            softwareId,
            urgencia: 4,
            estado: 'concluido',
            dataCriacao: '2026-01-12T10:00:00Z',
            dataConclusao: '2026-01-12T12:30:00Z'
        });

        // Intervenções
        await criarIntervencaoComData(
            client,
            pedidoProprio.id_pedido,
            '2026-01-10T11:00:00Z',
            'Primeira intervenção'
        );

        await criarIntervencaoComData(
            client,
            pedidoProprio.id_pedido,
            '2026-01-10T12:00:00Z',
            'Segunda intervenção'
        );

        // Agendamentos
        await criarAgendamentoDetalhado(client, {
            pedidoId: pedidoProprio.id_pedido,
            responsavelId: tecnico.id_utilizador,
            tipo: 'levantamento',
            dataHora: '2026-01-13T10:00:00Z',
            local: 'Sala A'
        });

        await criarAgendamentoDetalhado(client, {
            pedidoId: pedidoProprio.id_pedido,
            responsavelId: tecnico.id_utilizador,
            tipo: 'entrega',
            dataHora: '2026-01-14T10:00:00Z',
            local: 'Sala B',
            estado: 'realizado'
        });

        await criarAgendamentoDetalhado(client, {
            pedidoId: pedidoProprio.id_pedido,
            tipo: 'levantamento',
            dataHora: '2026-01-15T10:00:00Z',
            local: 'Sala C',
            estado: 'cancelado'
        });

        const { request } = await iniciarServidor(
            t,
            client,
            authConfig
        );

        const detalhe = (id, token) => request(
            'GET',
            `/api/pedidos/${id}`,
            token ? { token } : {}
        );

        // 1. Autenticação
        await t.test(
            'exige autenticação e rejeita tokens inválidos',
            async () => {
                const semToken = await detalhe(
                    pedidoProprio.id_pedido
                );

                const tokenInvalido = await detalhe(
                    pedidoProprio.id_pedido,
                    'token-invalido'
                );

                assert.equal(semToken.status, 401);
                assert.deepEqual(semToken.body, unauthorized);

                assert.equal(tokenInvalido.status, 401);
                assert.deepEqual(tokenInvalido.body, unauthorized);
            }
        );

        // 2. Identificadores inválidos
        await t.test(
            'rejeita identificadores inválidos',
            async () => {
                for (const id of [
                    'abc',
                    '0',
                    '-1',
                    '9007199254740992'
                ]) {
                    const response = await detalhe(
                        id,
                        tokens.colaborador
                    );

                    assert.equal(
                        response.status,
                        400,
                        `ID inválido: ${id}`
                    );
                }
            }
        );

        // 3. Pedido inexistente
        await t.test(
            'devolve 404 quando o pedido não existe',
            async () => {
                const response = await detalhe(
                    '2147483647',
                    tokens.colaborador
                );

                assert.equal(response.status, 404);
                assert.equal(
                    response.body.error.code,
                    'PEDIDO_NOT_FOUND'
                );
            }
        );

        // 4. Permissões
        await t.test(
            'respeita as permissões dos utilizadores',
            async () => {
                const proprio = await detalhe(
                    pedidoProprio.id_pedido,
                    tokens.colaborador
                );

                assert.equal(proprio.status, 200);

                const alheio = await detalhe(
                    pedidoAlheio.id_pedido,
                    tokens.colaborador
                );

                assert.equal(alheio.status, 403);
                assert.equal(
                    alheio.body.error.code,
                    'FORBIDDEN'
                );

                const query = await request(
                    'GET',
                    `/api/pedidos/${pedidoAlheio.id_pedido}?id_colaborador=${colaborador.id_utilizador}`,
                    { token: tokens.colaborador }
                );

                assert.equal(query.status, 403);

                const tecnicoResponse = await detalhe(
                    pedidoAlheio.id_pedido,
                    tokens.tecnico
                );

                const administradorResponse = await detalhe(
                    pedidoAlheio.id_pedido,
                    tokens.administrador
                );

                assert.equal(tecnicoResponse.status, 200);
                assert.equal(administradorResponse.status, 200);
            }
        );

        // 5. Dados do pedido e relações
        await t.test(
            'devolve os dados do pedido e as relações',
            async () => {
                const response = await detalhe(
                    pedidoProprio.id_pedido,
                    tokens.colaborador
                );

                assert.equal(response.status, 200);

                const pedido = response.body.pedido;

                assert.equal(
                    pedido.id_pedido,
                    pedidoProprio.id_pedido
                );

                assert.equal(
                    pedido.id_colaborador,
                    colaborador.id_utilizador
                );

                assert.equal(
                    pedido.id_tecnico,
                    tecnico.id_utilizador
                );

                assert.equal(pedido.id_software, softwareId);
                assert.equal(pedido.tipo, 'instalacao');
                assert.equal(pedido.urgencia, 3);
                assert.equal(pedido.estado, 'pendente');
                assert.equal(pedido.descricao, 'Instalar no portátil de trabalho.');

                assert.equal(pedido.nome_colaborador, colaborador.nome);
                assert.equal(pedido.nome_tecnico, tecnico.nome);
                assert.equal(pedido.nome_software, 'Software Detalhe');
                assert.equal(pedido.versao_software, '1.0');

                assert.ok(pedido.data_criacao_pedido);
                assert.equal(pedido.data_conclusao, null);
            }
        );

        // 6. Pedido sem técnico atribuído
        await t.test(
            'devolve o pedido mesmo sem técnico atribuído',
            async () => {
                const response = await detalhe(
                    pedidoAlheio.id_pedido,
                    tokens.tecnico
                );

                assert.equal(response.status, 200);
                assert.equal(
                    response.body.pedido.id_tecnico,
                    null
                );

                assert.equal(
                    response.body.pedido.nome_tecnico,
                    null
                );
            }
        );

        // 7. Duração de resolução
        await t.test(
            'calcula a duração de resolução corretamente',
            async () => {
                const concluido = await detalhe(
                    pedidoConcluido.id_pedido,
                    tokens.colaborador
                );

                assert.equal(concluido.status, 200);
                assert.equal(
                    concluido.body.pedido.estado,
                    'concluido'
                );

                assert.ok(concluido.body.pedido.data_conclusao);

                assert.equal(
                    Number(concluido.body.pedido.duracao_resolucao_ms),
                    2.5 * 60 * 60 * 1000
                );

                const pendente = await detalhe(
                    pedidoProprio.id_pedido,
                    tokens.colaborador
                );

                assert.equal(
                    pendente.body.pedido.duracao_resolucao_ms,
                    null
                );

                assert.equal(
                    pendente.body.pedido.data_conclusao,
                    null
                );
            }
        );

        // 8. Intervenções
        await t.test(
            'devolve as intervenções ordenadas cronologicamente',
            async () => {
                const response = await detalhe(
                    pedidoProprio.id_pedido,
                    tokens.colaborador
                );

                assert.equal(response.status, 200);
                assert.equal(response.body.intervencoes.length, 2);

                assert.deepEqual(
                    response.body.intervencoes.map(
                        item => item.descricao
                    ),
                    [
                        'Primeira intervenção',
                        'Segunda intervenção'
                    ]
                );

                assert.deepEqual(
                    response.body.intervencoes.map(
                        item => new Date(item.data_hora).toISOString()
                    ),
                    [
                        '2026-01-10T11:00:00.000Z',
                        '2026-01-10T12:00:00.000Z'
                    ]
                );
            }
        );

        // 9. Agendamentos
        await t.test(
            'devolve os agendamentos com os responsáveis e estados corretos',
            async () => {
                const response = await detalhe(
                    pedidoProprio.id_pedido,
                    tokens.colaborador
                );

                assert.equal(response.status, 200);
                assert.equal(response.body.agendamentos.length, 3);

                const agendamentos = response.body.agendamentos;

                assert.deepEqual(
                    agendamentos.map(item => item.tipo),
                    [
                        'levantamento',
                        'entrega',
                        'levantamento'
                    ]
                );

                assert.deepEqual(
                    agendamentos.map(item => item.estado),
                    [
                        'agendado',
                        'realizado',
                        'cancelado'
                    ]
                );

                assert.equal(
                    agendamentos[0].id_responsavel,
                    tecnico.id_utilizador
                );

                assert.equal(
                    agendamentos[0].nome_responsavel,
                    tecnico.nome
                );

                assert.equal(
                    agendamentos[2].id_responsavel,
                    null
                );

                assert.equal(
                    agendamentos[2].nome_responsavel,
                    null
                );

                assert.deepEqual(
                    agendamentos.map(
                        item => new Date(item.data_hora).toISOString()
                    ),
                    [
                        '2026-01-13T10:00:00.000Z',
                        '2026-01-14T10:00:00.000Z',
                        '2026-01-15T10:00:00.000Z'
                    ]
                );
            }
        );

        // 10. Ausência de duplicações
        await t.test(
            'não duplica intervenções nem agendamentos',
            async () => {
                const response = await detalhe(
                    pedidoProprio.id_pedido,
                    tokens.colaborador
                );

                assert.equal(response.status, 200);

                const intervencoes = response.body.intervencoes;
                const agendamentos = response.body.agendamentos;

                assert.equal(intervencoes.length, 2);
                assert.equal(agendamentos.length, 3);

                assert.equal(
                    new Set(
                        intervencoes.map(item => item.id_intervencao)
                    ).size,
                    intervencoes.length
                );

                assert.equal(
                    new Set(
                        agendamentos.map(item => item.id_agendamento)
                    ).size,
                    agendamentos.length
                );
            }
        );

        // 11. Rotas estáticas
        await t.test(
            'mantém acessíveis as rotas estáticas de pedidos',
            async () => {
                const meusPedidos = await request(
                    'GET',
                    '/api/pedidos/meus-pedidos',
                    { token: tokens.colaborador }
                );

                const todosPedidos = await request(
                    'GET',
                    '/api/pedidos/todos-pedidos',
                    { token: tokens.tecnico }
                );

                assert.equal(meusPedidos.status, 200);
                assert.equal(todosPedidos.status, 200);
            }
        );
    }
);

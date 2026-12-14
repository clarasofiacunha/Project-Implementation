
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
    criarIntervencao
} = require('./helpers/factories');

const { iniciarServidor } = require('./helpers/server');

test(
    'rotas de intervenções permitem registar e consultar intervenções',
    {
        skip: !process.env.TEST_DATABASE_URL &&
            !process.env.REQUIRE_TEST_DATABASE
    },
    async t => {
        const { client, migrate } = await createTestDatabase(t);

        await migrate();

        // Utilizadores
        const tecnico = await criarUtilizador(
            client,
            'Técnico Teste',
            'tecnico-intervencoes@example.test',
            'tecnico'
        );

        const colaborador = await criarUtilizador(
            client,
            'Colaborador Teste',
            'colaborador-intervencoes@example.test',
            'colaborador'
        );

        // Sessões e tokens
        const sessionTecnico = await criarSessao(
            client,
            tecnico.id_utilizador
        );

        const sessionColaborador = await criarSessao(
            client,
            colaborador.id_utilizador
        );

        const tokenTecnico = criarToken(
            tecnico.id_utilizador,
            sessionTecnico
        );

        const tokenColaborador = criarToken(
            colaborador.id_utilizador,
            sessionColaborador
        );

        // Pedido
        const idSoftware = await criarSoftware(client);

        // Atribuído ao técnico: só o técnico responsável regista intervenções
        const pedido = await criarPedido(
            client,
            colaborador.id_utilizador,
            idSoftware,
            'em_execucao',
            tecnico.id_utilizador
        );

        const idPedido = pedido.id_pedido;

        const { request } = await iniciarServidor(
            t,
            client,
            authConfig
        );

        const rota = `/api/pedidos/${idPedido}/intervencoes`;

        // 1. Criação de intervenção
        await t.test(
            'técnico autenticado consegue registar uma intervenção',
            async () => {
                const response = await request(
                    'POST',
                    rota,
                    {
                        token: tokenTecnico,
                        body: {
                            descricao: 'Instalação do software concluída.'
                        }
                    }
                );

                assert.equal(response.status, 201);
                assert.equal(
                    response.body.mensagem,
                    'Intervenção registada com sucesso.'
                );

                const intervencao = response.body.intervencao;

                assert.ok(intervencao.id_intervencao);
                assert.equal(intervencao.id_pedido, idPedido);
                assert.equal(
                    intervencao.descricao,
                    'Instalação do software concluída.'
                );

                assert.ok(intervencao.data_hora);
                assert.equal(
                    Object.hasOwn(intervencao, 'id_tecnico'),
                    false
                );
            }
        );

        // 2. Descrição opcional
        await t.test(
            'rejeita uma intervenção sem descrição',
            async () => {
                for (const body of [{}, { descricao: '' }, { descricao: '   ' }, { descricao: null }]) {
                    const response = await request('POST', rota, { token: tokenTecnico, body });

                    assert.equal(response.status, 400);
                    assert.equal(response.body.error.message, 'Escreva a descrição da intervenção.');
                }
            }
        );

        // 3. Dados adicionais
        await t.test(
            'rejeita dados adicionais no body',
            async () => {
                const response = await request(
                    'POST',
                    rota,
                    {
                        token: tokenTecnico,
                        body: {
                            descricao: 'Intervenção de teste',
                            id_tecnico: tecnico.id_utilizador,
                            id_pedido: idPedido
                        }
                    }
                );

                assert.equal(response.status, 400);
            }
        );

        // 4. Descrição inválida
        await t.test(
            'rejeita uma descrição com tipo inválido',
            async () => {
                const response = await request(
                    'POST',
                    rota,
                    {
                        token: tokenTecnico,
                        body: {
                            descricao: 123
                        }
                    }
                );

                assert.equal(response.status, 400);
            }
        );

        // 5. ID inválido no POST
        await t.test(
            'rejeita um ID de pedido inválido no POST',
            async () => {
                const response = await request(
                    'POST',
                    '/api/pedidos/abc/intervencoes',
                    {
                        token: tokenTecnico,
                        body: {
                            descricao: 'Teste'
                        }
                    }
                );

                assert.equal(response.status, 400);
            }
        );

        // 6. Pedido inexistente no POST
        await t.test(
            'devolve 404 quando o pedido não existe no POST',
            async () => {
                const response = await request(
                    'POST',
                    '/api/pedidos/2147483647/intervencoes',
                    {
                        token: tokenTecnico,
                        body: {
                            descricao: 'Teste'
                        }
                    }
                );

                assert.equal(response.status, 404);
            }
        );

        // 7. Pedidos em estados terminais
        for (const estado of ['concluido', 'cancelado', 'recusado']) {
            await t.test(
                `não permite registar intervenções num pedido ${estado}`,
                async () => {
                    const pedidoTerminal = await criarPedido(
                        client,
                        colaborador.id_utilizador,
                        idSoftware,
                        estado,
                        tecnico.id_utilizador
                    );

                    const response = await request(
                        'POST',
                        `/api/pedidos/${pedidoTerminal.id_pedido}/intervencoes`,
                        {
                            token: tokenTecnico,
                            body: {
                                descricao: 'Teste'
                            }
                        }
                    );

                    assert.equal(response.status, 409);
                }
            );
        }

        // 8. Autenticação no POST
        await t.test(
            'POST exige autenticação',
            async () => {
                const response = await request(
                    'POST',
                    rota,
                    {
                        body: {
                            descricao: 'Teste'
                        }
                    }
                );

                assert.equal(response.status, 401);
            }
        );

        // 9. Permissões no POST
        await t.test(
            'POST permite apenas técnicos',
            async () => {
                const response = await request(
                    'POST',
                    rota,
                    {
                        token: tokenColaborador,
                        body: {
                            descricao: 'Teste'
                        }
                    }
                );

                assert.equal(response.status, 403);
            }
        );

        // 10. Consulta do histórico
        await t.test(
            'técnico consegue consultar o histórico de intervenções',
            async () => {
                const response = await request(
                    'GET',
                    rota,
                    {
                        token: tokenTecnico
                    }
                );

                assert.equal(response.status, 200);
                assert.ok(Array.isArray(response.body.intervencoes));
                // Só a intervenção com descrição foi registada (as sem descrição são recusadas)
                assert.equal(response.body.intervencoes.length, 1);

                for (const intervencao of response.body.intervencoes) {
                    assert.equal(intervencao.id_pedido, idPedido);
                    assert.ok(intervencao.id_intervencao);
                    assert.ok(intervencao.data_hora);
                }
            }
        );

        // 11. Ordem cronológica
        await t.test(
            'devolve as intervenções por ordem cronológica',
            async () => {
                const pedidoOrdenacao = await criarPedido(
                    client,
                    colaborador.id_utilizador,
                    idSoftware
                );

                const datas = [
                    '2026-01-03T10:00:00.000Z',
                    '2026-01-01T10:00:00.000Z',
                    '2026-01-02T10:00:00.000Z'
                ];

                for (const data of datas) {
                    await client.query(`
                        INSERT INTO intervencao (
                            id_pedido,
                            descricao,
                            data_hora
                        )
                        VALUES ($1, $2, $3)
                    `, [
                        pedidoOrdenacao.id_pedido,
                        `Intervenção ${data}`,
                        data
                    ]);
                }

                const response = await request(
                    'GET',
                    `/api/pedidos/${pedidoOrdenacao.id_pedido}/intervencoes`,
                    {
                        token: tokenTecnico
                    }
                );

                assert.equal(response.status, 200);

                const datasDevolvidas = response.body.intervencoes.map(
                    intervencao =>
                        new Date(intervencao.data_hora).toISOString()
                );

                assert.deepEqual(datasDevolvidas, [
                    '2026-01-01T10:00:00.000Z',
                    '2026-01-02T10:00:00.000Z',
                    '2026-01-03T10:00:00.000Z'
                ]);
            }
        );

        // 12. Lista vazia
        await t.test(
            'devolve uma lista vazia quando não existem intervenções',
            async () => {
                const pedidoVazio = await criarPedido(
                    client,
                    colaborador.id_utilizador,
                    idSoftware
                );

                const response = await request(
                    'GET',
                    `/api/pedidos/${pedidoVazio.id_pedido}/intervencoes`,
                    {
                        token: tokenTecnico
                    }
                );

                assert.equal(response.status, 200);
                assert.deepEqual(response.body, {
                    intervencoes: []
                });
            }
        );

        // 13. Isolamento entre pedidos
        await t.test(
            'não devolve intervenções de outros pedidos',
            async () => {
                const outroPedido = await criarPedido(
                    client,
                    colaborador.id_utilizador,
                    idSoftware
                );

                await criarIntervencao(
                    client,
                    outroPedido.id_pedido,
                    'Intervenção de outro pedido'
                );

                const response = await request(
                    'GET',
                    rota,
                    {
                        token: tokenTecnico
                    }
                );

                assert.equal(response.status, 200);

                assert.ok(
                    response.body.intervencoes.every(
                        intervencao =>
                            intervencao.id_pedido === idPedido
                    )
                );
            }
        );

        // 14. ID inválido no GET
        await t.test(
            'GET rejeita um ID de pedido inválido',
            async () => {
                const response = await request(
                    'GET',
                    '/api/pedidos/abc/intervencoes',
                    {
                        token: tokenTecnico
                    }
                );

                assert.equal(response.status, 400);
            }
        );

        // 15. Pedido inexistente no GET
        await t.test(
            'GET devolve 404 quando o pedido não existe',
            async () => {
                const response = await request(
                    'GET',
                    '/api/pedidos/2147483647/intervencoes',
                    {
                        token: tokenTecnico
                    }
                );

                assert.equal(response.status, 404);
            }
        );

        // 16. Autenticação no GET
        await t.test(
            'GET exige autenticação',
            async () => {
                const response = await request(
                    'GET',
                    rota
                );

                assert.equal(response.status, 401);
            }
        );

        // 17. Permissões no GET
        await t.test(
            'GET permite ao colaborador consultar intervenções do próprio pedido',
            async () => {
                const response = await request(
                    'GET',
                    rota,
                    {
                        token: tokenColaborador
                    }
                );

                assert.equal(response.status, 200);
                assert.ok(Array.isArray(response.body.intervencoes));

                assert.ok(
                    response.body.intervencoes.every(
                        intervencao =>
                            intervencao.id_pedido === idPedido
                    )
                );
            }
        );
    }
);

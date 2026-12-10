const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

const { createApp } = require('../src/app');
const { loadAuthConfig } = require('../src/config/auth');
const { createTestDatabase } = require('./helpers/database');

const authConfig = loadAuthConfig({
    JWT_SECRET: 'test-only-secret-with-at-least-32-bytes',
    JWT_EXPIRES_IN: '2m'
});

const unauthorized = {
    error: {
        code: 'UNAUTHORIZED',
        message: 'Autenticação inválida.'
    }
};

const forbidden = {
    error: {
        code: 'FORBIDDEN',
        message: 'Sem permissões para aceder a este recurso.'
    }
};

function criarToken(userId, sessionId) {
    const now = Math.floor(Date.now() / 1000);

    return jwt.sign(
        {
            sub: String(userId),
            jti: sessionId,
            iat: now
        },
        authConfig.secret,
        {
            algorithm: authConfig.algorithm,
            issuer: authConfig.issuer,
            audience: authConfig.audience,
            expiresIn: authConfig.expiresIn
        }
    );
}

async function criarUtilizador(client, nome, email, perfil) {
    const { rows: [user] } = await client.query(`
        INSERT INTO utilizador (
            nome, email, palavra_passe, cargo, perfil
        )
        VALUES ($1, $2, 'test-hash', 'Teste', $3)
        RETURNING id_utilizador, nome, email, perfil
    `, [nome, email, perfil]);

    return user;
}

async function criarSessao(client, userId) {
    const sessionId = randomUUID();

    await client.query(`
        INSERT INTO auth_sessao (
            id_sessao, id_utilizador, expira_em
        )
        VALUES ($1, $2, clock_timestamp() + interval '2 minutes')
    `, [sessionId, userId]);

    return sessionId;
}

async function criarSoftware(client, nome, versao) {
    const { rows: [software] } = await client.query(`
        INSERT INTO software (nome, versao)
        VALUES ($1, $2)
        RETURNING id_software
    `, [nome, versao]);

    return software.id_software;
}

async function criarPedido(client, dados) {
    const {
        colaboradorId,
        tecnicoId = null,
        softwareId,
        tipo = 'instalacao',
        urgencia,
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
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id_pedido, id_colaborador, id_software,
                  urgencia, estado, data_criacao_pedido
    `, [
        colaboradorId,
        tecnicoId,
        softwareId,
        tipo,
        urgencia,
        estado,
        dataCriacao,
        dataConclusao,
        motivoRecusa
    ]);

    return pedido;
}

async function iniciarServidor(t, pool) {
    const app = createApp({ pool, authConfig });
    const server = app.listen(0, '127.0.0.1');

    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));

    await once(server, 'listening');

    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    return async (method, path, token, body) => {
        const headers = {};

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const options = {
            method,
            headers
        };

        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        const response = await fetch(`${baseUrl}${path}`, options);

        const responseBody = response.status === 204
            ? null
            : await response.json();

        return {
            status: response.status,
            body: responseBody
        };
    };
}

test('rotas de pedidos aplicam autenticação, permissões, listagem, criação, duplicados e cancelamento', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    const colaborador = await criarUtilizador(
        client,
        'Colaborador Teste',
        'colaborador-pedidos@example.test',
        'colaborador'
    );

    const segundoColaborador = await criarUtilizador(
        client,
        'Segundo Colaborador',
        'segundo-colaborador-pedidos@example.test',
        'colaborador'
    );

    const tecnico = await criarUtilizador(
        client,
        'Técnico Teste',
        'tecnico-pedidos@example.test',
        'tecnico'
    );

    const administrador = await criarUtilizador(
        client,
        'Administrador Teste',
        'administrador-pedidos@example.test',
        'administrador'
    );

    const software = await criarSoftware(
        client,
        'Software Teste',
        '1.0'
    );

    const colaboradorSession = await criarSessao(
        client,
        colaborador.id_utilizador
    );

    const segundoColaboradorSession = await criarSessao(
        client,
        segundoColaborador.id_utilizador
    );

    const tecnicoSession = await criarSessao(
        client,
        tecnico.id_utilizador
    );

    const administradorSession = await criarSessao(
        client,
        administrador.id_utilizador
    );

    const tokens = {
        colaborador: criarToken(
            colaborador.id_utilizador,
            colaboradorSession
        ),
        segundoColaborador: criarToken(
            segundoColaborador.id_utilizador,
            segundoColaboradorSession
        ),
        tecnico: criarToken(
            tecnico.id_utilizador,
            tecnicoSession
        ),
        administrador: criarToken(
            administrador.id_utilizador,
            administradorSession
        )
    };

    const softwareA = await criarSoftware(
        client,
        'Software Teste A',
        '1.0'
    );

    const softwareB = await criarSoftware(
        client,
        'Software Teste B',
        '2.0'
    );

    const softwareConcluido = await criarSoftware(
        client,
        'Software Concluído',
        '1.0'
    );

    const softwareEmAnalise = await criarSoftware(
        client,
        'Software Em Análise',
        '1.0'
    );

    const softwareEmExecucao = await criarSoftware(
        client,
        'Software Em Execução',
        '1.0'
    );

    const pedidos = [];

    pedidos.push(await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        tecnicoId: tecnico.id_utilizador,
        softwareId: softwareA,
        urgencia: 5,
        estado: 'pendente',
        dataCriacao: '2026-01-01T10:00:00Z'
    }));

    pedidos.push(await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        tecnicoId: tecnico.id_utilizador,
        softwareId: softwareA,
        urgencia: 5,
        estado: 'em_analise',
        dataCriacao: '2026-01-02T10:00:00Z'
    }));

    pedidos.push(await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        tecnicoId: null,
        softwareId: softwareB,
        urgencia: 2,
        estado: 'concluido',
        dataCriacao: '2026-01-03T10:00:00Z',
        dataConclusao: '2026-01-03T11:00:00Z'
    }));

    pedidos.push(await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        tecnicoId: null,
        softwareId: softwareB,
        urgencia: 1,
        estado: 'recusado',
        motivoRecusa: 'Motivo de teste',
        dataCriacao: '2026-01-04T10:00:00Z'
    }));

    pedidos.push(await criarPedido(client, {
        colaboradorId: segundoColaborador.id_utilizador,
        tecnicoId: null,
        softwareId: softwareA,
        urgencia: 4,
        estado: 'pendente',
        dataCriacao: '2026-01-05T10:00:00Z'
    }));

    const request = await iniciarServidor(t, client);

    const obterIds = response =>
        response.body.pedidos.map(pedido => pedido.id_pedido);

    // LISTAGEM DE PEDIDOS

    await t.test('GET /pedidos exige autenticação', async () => {
        assert.deepEqual(
            await request('GET', '/api/pedidos'),
            {
                status: 401,
                body: unauthorized
            }
        );
    });

    await t.test('colaborador consulta apenas os seus pedidos', async () => {
        const response = await request(
            'GET',
            '/api/pedidos',
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 4);

        for (const pedido of response.body.pedidos) {
            assert.equal(pedido.id_colaborador, colaborador.id_utilizador);
        }

        assert.deepEqual(
            new Set(obterIds(response)),
            new Set(pedidos.slice(0, 4).map(pedido => pedido.id_pedido))
        );
    });

    await t.test('um colaborador não consulta pedidos de outro colaborador', async () => {
        const response = await request(
            'GET',
            '/api/pedidos',
            tokens.segundoColaborador
        );

        assert.equal(response.status, 200);
        assert.deepEqual(obterIds(response), [pedidos[4].id_pedido]);
    });

    await t.test('técnico consulta todos os pedidos', async () => {
        const response = await request(
            'GET',
            '/api/pedidos',
            tokens.tecnico
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 5);
    });

    await t.test('administrador consulta todos os pedidos', async () => {
        const response = await request(
            'GET',
            '/api/pedidos',
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 5);
    });

    await t.test('filtra pedidos por estado', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?estado=pendente',
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 2);
        assert.ok(response.body.pedidos.every(
            pedido => pedido.estado === 'pendente'
        ));
    });

    await t.test('filtra pedidos por urgência', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?urgencia=5',
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 2);
        assert.ok(response.body.pedidos.every(
            pedido => pedido.urgencia === 5
        ));
    });

    await t.test('filtra pedidos por software', async () => {
        const response = await request(
            'GET',
            `/api/pedidos?software_id=${softwareB}`,
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 2);
        assert.ok(response.body.pedidos.every(
            pedido => pedido.id_software === softwareB
        ));
    });

    await t.test('combina os filtros de estado, urgência e software', async () => {
        const response = await request(
            'GET',
            `/api/pedidos?estado=pendente&urgencia=5&software_id=${softwareA}`,
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 1);
        assert.equal(response.body.pedidos[0].id_pedido, pedidos[0].id_pedido);
    });

    await t.test('os filtros não permitem ultrapassar a visibilidade do colaborador', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?estado=pendente',
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 1);
        assert.ok(response.body.pedidos.every(
            pedido => pedido.id_colaborador === colaborador.id_utilizador
        ));
    });

    await t.test('ordena por urgência descendente por omissão', async () => {
        const response = await request(
            'GET',
            '/api/pedidos',
            tokens.administrador
        );

        assert.equal(response.status, 200);

        const urgencias = response.body.pedidos.map(pedido => pedido.urgencia);
        assert.deepEqual(urgencias, [5, 5, 4, 2, 1]);

        const datas = response.body.pedidos
            .slice(0, 2)
            .map(pedido => new Date(pedido.data_criacao_pedido).toISOString());

        assert.deepEqual(datas, [
            '2026-01-02T10:00:00.000Z',
            '2026-01-01T10:00:00.000Z'
        ]);
    });

    await t.test('ordena por urgência ascendente', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?ordenar_por=urgencia&direcao=asc',
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.deepEqual(
            response.body.pedidos.map(pedido => pedido.urgencia),
            [1, 2, 4, 5, 5]
        );
    });

    await t.test('ordena por data de criação ascendente', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?ordenar_por=data_criacao&direcao=asc',
            tokens.administrador
        );

        assert.equal(response.status, 200);

        const datas = response.body.pedidos.map(
            pedido => new Date(pedido.data_criacao_pedido).toISOString()
        );

        assert.deepEqual(datas, [
            '2026-01-01T10:00:00.000Z',
            '2026-01-02T10:00:00.000Z',
            '2026-01-03T10:00:00.000Z',
            '2026-01-04T10:00:00.000Z',
            '2026-01-05T10:00:00.000Z'
        ]);
    });

    await t.test('rejeita estado inválido', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?estado=invalido',
            tokens.administrador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita urgência fora do intervalo', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?urgencia=6',
            tokens.administrador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita software_id inválido', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?software_id=-1',
            tokens.administrador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita critérios de ordenação inválidos', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?ordenar_por=nome',
            tokens.administrador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita direção inválida', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?direcao=random',
            tokens.administrador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita parâmetros desconhecidos', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?campo=valor',
            tokens.administrador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita valores de estado com tentativa de injeção SQL', async () => {
        const response = await request(
            'GET',
            "/api/pedidos?estado=pendente'%20OR%201=1--",
            tokens.administrador
        );

        assert.equal(response.status, 400);
    });

    await t.test('devolve uma lista vazia quando não existem resultados', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?estado=cancelado',
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { pedidos: [] });
    });

    await t.test('lista agendamentos do pedido com as mesmas permissões da listagem', async () => {
        const path = `/api/pedidos/${pedidos[0].id_pedido}/agendamentos`;

        await client.query(`
            INSERT INTO agendamento (id_pedido, id_responsavel, tipo, data_hora, local, estado)
            VALUES ($1, $2, 'entrega', '2026-01-04T10:00:00Z', 'Sala B', 'agendado'),
                   ($1, $2, 'levantamento', '2026-01-03T10:00:00Z', 'Sala A', 'agendado')
        `, [pedidos[0].id_pedido, tecnico.id_utilizador]);

        assert.equal((await request('GET', path)).status, 401);
        assert.equal((await request('GET', path, tokens.segundoColaborador)).status, 404);
        assert.equal((await request('GET', '/api/pedidos/abc/agendamentos', tokens.colaborador)).status, 400);
        assert.equal((await request('GET', '/api/pedidos/1e3/agendamentos', tokens.colaborador)).status, 400);
        assert.equal((await request('GET', '/api/pedidos/999999/agendamentos', tokens.administrador)).status, 404);

        for (const token of [tokens.colaborador, tokens.tecnico, tokens.administrador]) {
            const response = await request('GET', path, token);
            assert.equal(response.status, 200);
            assert.deepEqual(response.body.agendamentos.map(item => item.tipo), ['levantamento', 'entrega']);
            assert.equal(response.body.agendamentos[0].nome_responsavel, tecnico.nome);
            assert.equal(response.body.agendamentos[0].local, 'Sala A');
            assert.equal(response.body.agendamentos[0].estado, 'agendado');
        }

        const empty = await request('GET', `/api/pedidos/${pedidos[1].id_pedido}/agendamentos`, tokens.colaborador);
        assert.deepEqual(empty, { status: 200, body: { agendamentos: [] } });
    });

    await t.test('lista intervenções do pedido da mais recente para a mais antiga', async () => {
        const path = `/api/pedidos/${pedidos[0].id_pedido}/intervencoes`;

        await client.query(`
            INSERT INTO intervencao (id_pedido, data_hora, descricao)
            VALUES ($1, '2026-01-03T10:00:00Z', 'Primeira intervenção'),
                   ($1, '2026-01-04T10:00:00Z', 'Segunda intervenção')
        `, [pedidos[0].id_pedido]);

        assert.equal((await request('GET', path)).status, 401);
        assert.equal((await request('GET', path, tokens.segundoColaborador)).status, 404);
        assert.equal((await request('GET', '/api/pedidos/abc/intervencoes', tokens.colaborador)).status, 400);
        assert.equal((await request('GET', '/api/pedidos/999999/intervencoes', tokens.administrador)).status, 404);

        for (const token of [tokens.colaborador, tokens.tecnico, tokens.administrador]) {
            const response = await request('GET', path, token);
            assert.equal(response.status, 200);
            assert.deepEqual(response.body.intervencoes.map(item => item.descricao), [
                'Segunda intervenção', 'Primeira intervenção'
            ]);
            assert.equal(typeof response.body.intervencoes[0].id_intervencao, 'number');
        }

        const empty = await request('GET', `/api/pedidos/${pedidos[1].id_pedido}/intervencoes`, tokens.colaborador);
        assert.deepEqual(empty, { status: 200, body: { intervencoes: [] } });
    });

    // ROTAS AUXILIARES

    await t.test('GET /meus-pedidos exige autenticação', async () => {
        assert.deepEqual(
            await request('GET', '/api/pedidos/meus-pedidos'),
            {
                status: 401,
                body: unauthorized
            }
        );
    });

    await t.test('todos os perfis autenticados podem consultar os seus pedidos', async () => {
        for (const perfil of ['colaborador', 'tecnico', 'administrador']) {
            const response = await request(
                'GET',
                '/api/pedidos/meus-pedidos',
                tokens[perfil]
            );

            assert.equal(response.status, 200);
            assert.equal(response.body.utilizador.perfil, perfil);
        }
    });

    await t.test('GET /pedidos/todos-pedidos permite apenas técnicos e administradores', async () => {
        const colaboradorResponse = await request(
            'GET',
            '/api/pedidos/todos-pedidos',
            tokens.colaborador
        );

        assert.equal(colaboradorResponse.status, 403);
        assert.deepEqual(colaboradorResponse.body, forbidden);

        for (const perfil of ['tecnico', 'administrador']) {
            const response = await request(
                'GET',
                '/api/pedidos/todos-pedidos',
                tokens[perfil]
            );

            assert.equal(response.status, 200);
            assert.deepEqual(response.body, {
                mensagem: 'Lista de todos os pedidos'
            });
        }
    });

    // CRIAÇÃO DE PEDIDOS

    await t.test('POST /pedidos exige autenticação', async () => {
        const response = await request(
            'POST',
            '/api/pedidos',
            undefined,
            {
                idSoftware: software,
                tipo: 'instalacao',
                urgencia: 3
            }
        );

        assert.equal(response.status, 401);
        assert.deepEqual(response.body, unauthorized);
    });

    await t.test('POST /pedidos permite apenas colaboradores', async () => {
        for (const perfil of ['tecnico', 'administrador']) {
            const response = await request(
                'POST',
                '/api/pedidos',
                tokens[perfil],
                {
                    idSoftware: software,
                    tipo: 'instalacao',
                    urgencia: 3
                }
            );

            assert.equal(response.status, 403);
            assert.deepEqual(response.body, forbidden);
        }
    });

    await t.test('POST /pedidos cria um pedido válido', async () => {
        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.colaborador,
            {
                idSoftware: software,
                tipo: 'instalacao',
                urgencia: 3,
                confirmar: false
            }
        );

        assert.equal(response.status, 201);
        assert.equal(response.body.mensagem, 'Pedido criado com sucesso.');

        const pedido = response.body.pedido;

        assert.equal(pedido.id_colaborador, colaborador.id_utilizador);
        assert.equal(pedido.id_tecnico, null);
        assert.equal(pedido.id_software, software);
        assert.equal(pedido.tipo, 'instalacao');
        assert.equal(pedido.urgencia, 3);
        assert.equal(pedido.estado, 'pendente');
        assert.equal(typeof pedido.id_pedido, 'number');
        assert.equal(typeof pedido.data_criacao_pedido, 'string');
        assert.ok(Number.isFinite(Date.parse(pedido.data_criacao_pedido)));
    });

    await t.test('rejeita um pedido duplicado ativo para o mesmo colaborador e software', async () => {
        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.colaborador,
            {
                idSoftware: software,
                tipo: 'instalacao',
                urgencia: 3
            }
        );

        assert.equal(response.status, 409);
        assert.equal(response.body.error.code, 'ACTIVE_REQUEST_EXISTS');
        assert.equal(response.body.pedido.estado, 'pendente');
        assert.equal(typeof response.body.pedido.id_pedido, 'number');
    });

    await t.test('permite criar um pedido duplicado quando confirmar é true', async () => {
        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.colaborador,
            {
                idSoftware: software,
                tipo: 'instalacao',
                urgencia: 3,
                confirmar: true
            }
        );

        assert.equal(response.status, 201);
        assert.equal(response.body.pedido.id_software, software);
        assert.equal(response.body.pedido.estado, 'pendente');
    });

    await t.test('permite criar novo pedido quando o pedido anterior está concluído', async () => {
        const softwareConcluidoTeste = await criarSoftware(
            client,
            'Software Pedido Concluído',
            '1.0'
        );

        await criarPedido(client, {
            colaboradorId: colaborador.id_utilizador,
            softwareId: softwareConcluidoTeste,
            urgencia: 3,
            estado: 'concluido',
            dataCriacao: '2026-02-01T10:00:00Z',
            dataConclusao: '2026-02-01T11:00:00Z'
        });

        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.colaborador,
            {
                idSoftware: softwareConcluidoTeste,
                tipo: 'instalacao',
                urgencia: 3
            }
        );

        assert.equal(response.status, 201);
        assert.equal(response.body.pedido.id_software, softwareConcluidoTeste);
        assert.equal(response.body.pedido.estado, 'pendente');
    });

    await t.test('não bloqueia pedidos quando o pedido ativo pertence a outro colaborador', async () => {
        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.segundoColaborador,
            {
                idSoftware: software,
                tipo: 'instalacao',
                urgencia: 3
            }
        );

        assert.equal(response.status, 201);
        assert.equal(
            response.body.pedido.id_colaborador,
            segundoColaborador.id_utilizador
        );
    });

    await t.test('considera em análise como estado de pedido ativo', async () => {
        await criarPedido(client, {
            colaboradorId: colaborador.id_utilizador,
            softwareId: softwareEmAnalise,
            urgencia: 3,
            estado: 'em_analise',
            dataCriacao: '2026-02-02T10:00:00Z'
        });

        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.colaborador,
            {
                idSoftware: softwareEmAnalise,
                tipo: 'instalacao',
                urgencia: 3
            }
        );

        assert.equal(response.status, 409);
        assert.equal(response.body.error.code, 'ACTIVE_REQUEST_EXISTS');
        assert.equal(response.body.pedido.estado, 'em_analise');
    });

    await t.test('considera em execução como estado de pedido ativo', async () => {
        await criarPedido(client, {
            colaboradorId: colaborador.id_utilizador,
            softwareId: softwareEmExecucao,
            urgencia: 3,
            estado: 'em_execucao',
            dataCriacao: '2026-02-03T10:00:00Z'
        });

        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.colaborador,
            {
                idSoftware: softwareEmExecucao,
                tipo: 'instalacao',
                urgencia: 3
            }
        );

        assert.equal(response.status, 409);
        assert.equal(response.body.error.code, 'ACTIVE_REQUEST_EXISTS');
        assert.equal(response.body.pedido.estado, 'em_execucao');
    });

    await t.test('POST /pedidos rejeita dados inválidos', async () => {
        const casosInvalidos = [
            {
                nome: 'ID de software não positivo',
                body: {
                    idSoftware: 0,
                    tipo: 'instalacao',
                    urgencia: 3
                }
            },
            {
                nome: 'ID de software não inteiro',
                body: {
                    idSoftware: 1.5,
                    tipo: 'instalacao',
                    urgencia: 3
                }
            },
            {
                nome: 'Tipo de pedido inválido',
                body: {
                    idSoftware: software,
                    tipo: 'outro',
                    urgencia: 3
                }
            },
            {
                nome: 'Urgência inferior ao limite',
                body: {
                    idSoftware: software,
                    tipo: 'instalacao',
                    urgencia: 0
                }
            },
            {
                nome: 'Urgência superior ao limite',
                body: {
                    idSoftware: software,
                    tipo: 'instalacao',
                    urgencia: 6
                }
            },
            {
                nome: 'Campo de controlo não permitido',
                body: {
                    idSoftware: software,
                    tipo: 'instalacao',
                    urgencia: 3,
                    idColaborador: colaborador.id_utilizador
                }
            },
            {
                nome: 'Confirmar com tipo inválido',
                body: {
                    idSoftware: software,
                    tipo: 'instalacao',
                    urgencia: 3,
                    confirmar: 'sim'
                }
            }
        ];

        for (const caso of casosInvalidos) {
            const response = await request(
                'POST',
                '/api/pedidos',
                tokens.colaborador,
                caso.body
            );

            assert.equal(response.status, 400, `Falhou: ${caso.nome}`);
            assert.equal(response.body.error.code, 'INVALID_INPUT', `Falhou: ${caso.nome}`);
            assert.ok(Array.isArray(response.body.error.campos), `Falhou: ${caso.nome}`);
        }
    });

    await t.test('POST /pedidos rejeita um software inexistente', async () => {
        const response = await request(
            'POST',
            '/api/pedidos',
            tokens.colaborador,
            {
                idSoftware: 2147483647,
                tipo: 'ativacao',
                urgencia: 2
            }
        );

        assert.equal(response.status, 400);
        assert.deepEqual(response.body, {
            error: {
                code: 'INVALID_SOFTWARE',
                message: 'O software indicado não existe.'
            }
        });
    });

    // CANCELAMENTO DE PEDIDOS

    await t.test('PATCH /pedidos/:id/cancelar exige autenticação', async () => {
        const response = await request(
            'PATCH',
            `/api/pedidos/${pedidos[0].id_pedido}/cancelar`
        );

        assert.equal(response.status, 401);
        assert.deepEqual(response.body, unauthorized);
    });

    await t.test('PATCH /pedidos/:id/cancelar permite apenas colaboradores', async () => {
        for (const perfil of ['tecnico', 'administrador']) {
            const response = await request(
                'PATCH',
                `/api/pedidos/${pedidos[0].id_pedido}/cancelar`,
                tokens[perfil]
            );

            assert.equal(response.status, 403);
            assert.deepEqual(response.body, forbidden);
        }
    });

    await t.test('rejeita um ID de pedido inválido', async () => {
        const response = await request(
            'PATCH',
            '/api/pedidos/abc/cancelar',
            tokens.colaborador
        );

        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, 'INVALID_REQUEST_ID');
    });

    await t.test('devolve 404 quando o pedido não existe', async () => {
        const response = await request(
            'PATCH',
            '/api/pedidos/2147483647/cancelar',
            tokens.colaborador
        );

        assert.equal(response.status, 404);
        assert.equal(response.body.error.code, 'PEDIDO_NOT_FOUND');
    });

    await t.test('impede um colaborador de cancelar o pedido de outro colaborador', async () => {
        const response = await request(
            'PATCH',
            `/api/pedidos/${pedidos[4].id_pedido}/cancelar`,
            tokens.colaborador
        );

        assert.equal(response.status, 403);
        assert.equal(response.body.error.code, 'FORBIDDEN');

        const { rows } = await client.query(
            'SELECT estado FROM pedido WHERE id_pedido = $1',
            [pedidos[4].id_pedido]
        );

        assert.equal(rows[0].estado, 'pendente');
    });

    await t.test('permite cancelar um pedido próprio que está pendente', async () => {
        const softwareCancelar = await criarSoftware(
            client,
            'Software Para Cancelar',
            '1.0'
        );

        const pedido = await criarPedido(client, {
            colaboradorId: colaborador.id_utilizador,
            softwareId: softwareCancelar,
            urgencia: 3,
            estado: 'pendente',
            dataCriacao: '2026-03-01T10:00:00Z'
        });

        const response = await request(
            'PATCH',
            `/api/pedidos/${pedido.id_pedido}/cancelar`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedido.id_pedido, pedido.id_pedido);
        assert.equal(response.body.pedido.estado, 'cancelado');

        const { rows } = await client.query(
            'SELECT estado FROM pedido WHERE id_pedido = $1',
            [pedido.id_pedido]
        );

        assert.equal(rows[0].estado, 'cancelado');
    });

    await t.test('não permite cancelar novamente um pedido já cancelado', async () => {
        const softwareCancelar = await criarSoftware(
            client,
            'Software Já Cancelado',
            '1.0'
        );

        const pedido = await criarPedido(client, {
            colaboradorId: colaborador.id_utilizador,
            softwareId: softwareCancelar,
            urgencia: 2,
            estado: 'pendente',
            dataCriacao: '2026-03-02T10:00:00Z'
        });

        const primeiroCancelamento = await request(
            'PATCH',
            `/api/pedidos/${pedido.id_pedido}/cancelar`,
            tokens.colaborador
        );

        assert.equal(primeiroCancelamento.status, 200);

        const segundoCancelamento = await request(
            'PATCH',
            `/api/pedidos/${pedido.id_pedido}/cancelar`,
            tokens.colaborador
        );

        assert.equal(segundoCancelamento.status, 409);
        assert.equal(
            segundoCancelamento.body.error.code,
            'REQUEST_CANNOT_BE_CANCELLED'
        );
    });

    await t.test('não permite cancelar um pedido em análise', async () => {
        const response = await request(
            'PATCH',
            `/api/pedidos/${pedidos[1].id_pedido}/cancelar`,
            tokens.colaborador
        );

        assert.equal(response.status, 409);
        assert.equal(
            response.body.error.code,
            'REQUEST_CANNOT_BE_CANCELLED'
        );

        const { rows } = await client.query(
            'SELECT estado FROM pedido WHERE id_pedido = $1',
            [pedidos[1].id_pedido]
        );

        assert.equal(rows[0].estado, 'em_analise');
    });

    await t.test('não permite cancelar um pedido concluído', async () => {
        const response = await request(
            'PATCH',
            `/api/pedidos/${pedidos[2].id_pedido}/cancelar`,
            tokens.colaborador
        );

        assert.equal(response.status, 409);

        const { rows } = await client.query(
            'SELECT estado FROM pedido WHERE id_pedido = $1',
            [pedidos[2].id_pedido]
        );

        assert.equal(rows[0].estado, 'concluido');
    });

    // AUTENTICAÇÃO COM TOKENS INVÁLIDOS

    await t.test('rotas privadas rejeitam tokens inválidos', async () => {
        for (const path of [
            '/api/pedidos',
            '/api/pedidos/meus-pedidos',
            '/api/pedidos/todos-pedidos'
        ]) {
            const response = await request(
                'GET',
                path,
                'token-invalido'
            );

            assert.deepEqual(response, {
                status: 401,
                body: unauthorized
            });
        }

        for (const method of ['POST', 'PATCH']) {
            const path = method === 'POST'
                ? '/api/pedidos'
                : `/api/pedidos/${pedidos[0].id_pedido}/cancelar`;

            const response = await request(
                method,
                path,
                'token-invalido',
                method === 'POST'
                    ? {
                        idSoftware: software,
                        tipo: 'instalacao',
                        urgencia: 3
                    }
                    : undefined
            );

            assert.deepEqual(response, {
                status: 401,
                body: unauthorized
            });
        }
    });
});

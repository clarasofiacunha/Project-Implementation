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
            motivo_recusa
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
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

    return async (method, path, token) => {
        const headers = {};

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(`${baseUrl}${path}`, {
            method,
            headers
        });

        const body = response.status === 204
            ? null
            : await response.json();

        return {
            status: response.status,
            body
        };
    };
}

test('rotas de pedidos aplicam autenticação, permissões e listagem', {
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
        dataCriacao: '2026-01-03T10:00:00Z'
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
            assert.equal(
                pedido.id_colaborador,
                colaborador.id_utilizador
            );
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
        assert.deepEqual(
            obterIds(response),
            [pedidos[4].id_pedido]
        );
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

        assert.ok(
            response.body.pedidos.every(pedido => pedido.estado === 'pendente')
        );
    });

    await t.test('filtra pedidos por urgência', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?urgencia=5',
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 2);

        assert.ok(
            response.body.pedidos.every(pedido => pedido.urgencia === 5)
        );
    });

    await t.test('filtra pedidos por software', async () => {
        const response = await request(
            'GET',
            `/api/pedidos?software_id=${softwareB}`,
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 2);

        assert.ok(
            response.body.pedidos.every(pedido => pedido.id_software === softwareB)
        );
    });

    await t.test('combina os filtros de estado, urgência e software', async () => {
        const response = await request(
            'GET',
            `/api/pedidos?estado=pendente&urgencia=5&software_id=${softwareA}`,
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 1);
        assert.equal(
            response.body.pedidos[0].id_pedido,
            pedidos[0].id_pedido
        );
    });

    await t.test('os filtros não permitem ultrapassar a visibilidade do colaborador', async () => {
        const response = await request(
            'GET',
            '/api/pedidos?estado=pendente',
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedidos.length, 1);

        assert.ok(
            response.body.pedidos.every(
                pedido => pedido.id_colaborador === colaborador.id_utilizador
            )
        );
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

        const urgencias = response.body.pedidos.map(pedido => pedido.urgencia);

        assert.deepEqual(urgencias, [1, 2, 4, 5, 5]);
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
        for (const perfil of [
            'colaborador',
            'tecnico',
            'administrador'
        ]) {
            const response = await request(
                'GET',
                '/api/pedidos/meus-pedidos',
                tokens[perfil]
            );

            assert.equal(response.status, 200);
            assert.equal(response.body.utilizador.perfil, perfil);
        }
    });

    await t.test('GET /todos-pedidos permite apenas técnicos e administradores', async () => {
        const colaboradorResponse = await request(
            'GET',
            '/api/pedidos/todos-pedidos',
            tokens.colaborador
        );

        assert.equal(colaboradorResponse.status, 403);
        assert.deepEqual(colaboradorResponse.body, {
            error: {
                code: 'FORBIDDEN',
                message: 'Sem permissões para aceder a este recurso.'
            }
        });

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

    await t.test('POST /criar-pedido permite apenas colaboradores', async () => {
        const colaboradorResponse = await request(
            'POST',
            '/api/pedidos/criar-pedido',
            tokens.colaborador
        );

        assert.equal(colaboradorResponse.status, 200);
        assert.deepEqual(colaboradorResponse.body, {
            mensagem: 'Pedido criado com sucesso'
        });

        for (const perfil of ['tecnico', 'administrador']) {
            const response = await request(
                'POST',
                '/api/pedidos/criar-pedido',
                tokens[perfil]
            );

            assert.equal(response.status, 403);
            assert.deepEqual(response.body, {
                error: {
                    code: 'FORBIDDEN',
                    message: 'Sem permissões para aceder a este recurso.'
                }
            });
        }
    });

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

        const response = await request(
            'POST',
            '/api/pedidos/criar-pedido',
            'token-invalido'
        );

        assert.deepEqual(response, {
            status: 401,
            body: unauthorized
        });
    });
});

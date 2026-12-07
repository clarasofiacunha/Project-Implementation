
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

const { createApp } = require('../src/app');
const { loadAuthConfig } = require('../src/config/auth');
const criarRouterPedidos = require('../src/routes/pedidos');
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

async function iniciarServidor(t, pool) {
    const app = createApp({ pool, authConfig });

    app.use(
        '/api/pedidos',
        criarRouterPedidos({ pool, authConfig })
    );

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

test('rotas de pedidos aplicam autenticação e autorização por perfil', {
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
        tecnico: criarToken(
            tecnico.id_utilizador,
            tecnicoSession
        ),
        administrador: criarToken(
            administrador.id_utilizador,
            administradorSession
        )
    };

    const request = await iniciarServidor(t, client);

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

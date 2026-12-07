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

async function criarSoftware(client) {
    const { rows: [software] } = await client.query(`
        INSERT INTO software (nome, versao)
        VALUES ($1, $2)
        RETURNING id_software
    `, ['Software de Teste', '1.0']);

    return software;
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

test('rotas de pedidos aplicam autenticação, autorização e validação', {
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

    const software = await criarSoftware(client);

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

    await t.test('GET /pedidos/meus-pedidos exige autenticação', async () => {
        assert.deepEqual(
            await request('GET', '/pedidos/meus-pedidos'),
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
                '/pedidos/meus-pedidos',
                tokens[perfil]
            );

            assert.equal(response.status, 200);
            assert.equal(response.body.utilizador.perfil, perfil);
        }
    });

    await t.test('GET /pedidos/todos-pedidos permite apenas técnicos e administradores', async () => {
        const colaboradorResponse = await request(
            'GET',
            '/pedidos/todos-pedidos',
            tokens.colaborador
        );

        assert.equal(colaboradorResponse.status, 403);
        assert.deepEqual(colaboradorResponse.body, forbidden);

        for (const perfil of ['tecnico', 'administrador']) {
            const response = await request(
                'GET',
                '/pedidos/todos-pedidos',
                tokens[perfil]
            );

            assert.equal(response.status, 200);
            assert.deepEqual(response.body, {
                mensagem: 'Lista de todos os pedidos'
            });
        }
    });

    await t.test('POST /pedidos exige autenticação', async () => {
        const response = await request(
            'POST',
            '/pedidos',
            undefined,
            {
                idSoftware: software.id_software,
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
                '/pedidos',
                tokens[perfil],
                {
                    idSoftware: software.id_software,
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
            '/pedidos',
            tokens.colaborador,
            {
                idSoftware: software.id_software,
                tipo: 'instalacao',
                urgencia: 3,
                confirmar: false
            }
        );

        assert.equal(response.status, 201);
        assert.equal(response.body.mensagem, 'Pedido criado com sucesso.');

        const pedido = response.body.pedido;

        assert.equal(
            pedido.id_colaborador,
            colaborador.id_utilizador
        );
        assert.equal(pedido.id_tecnico, null);
        assert.equal(pedido.id_software, software.id_software);
        assert.equal(pedido.tipo, 'instalacao');
        assert.equal(pedido.urgencia, 3);
        assert.equal(pedido.estado, 'pendente');

        assert.equal(typeof pedido.id_pedido, 'number');
        assert.equal(typeof pedido.data_criacao_pedido, 'string');
        assert.ok(Number.isFinite(Date.parse(pedido.data_criacao_pedido)));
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
                    idSoftware: software.id_software,
                    tipo: 'outro',
                    urgencia: 3
                }
            },
            {
                nome: 'Urgência inferior ao limite',
                body: {
                    idSoftware: software.id_software,
                    tipo: 'instalacao',
                    urgencia: 0
                }
            },
            {
                nome: 'Urgência superior ao limite',
                body: {
                    idSoftware: software.id_software,
                    tipo: 'instalacao',
                    urgencia: 6
                }
            },
            {
                nome: 'Campo de controlo não permitido',
                body: {
                    idSoftware: software.id_software,
                    tipo: 'instalacao',
                    urgencia: 3,
                    idColaborador: colaborador.id_utilizador
                }
            },
            {
                nome: 'Confirmar com tipo inválido',
                body: {
                    idSoftware: software.id_software,
                    tipo: 'instalacao',
                    urgencia: 3,
                    confirmar: 'sim'
                }
            }
        ];

        for (const caso of casosInvalidos) {
            const response = await request(
                'POST',
                '/pedidos',
                tokens.colaborador,
                caso.body
            );

            assert.equal(
                response.status,
                400,
                `Falhou: ${caso.nome}`
            );

            assert.equal(
                response.body.error.code,
                'INVALID_INPUT',
                `Falhou: ${caso.nome}`
            );

            assert.ok(
                Array.isArray(response.body.error.campos),
                `Falhou: ${caso.nome}`
            );
        }
    });

    await t.test('POST /pedidos rejeita um software inexistente', async () => {
        const response = await request(
            'POST',
            '/pedidos',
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

    await t.test('rotas privadas rejeitam tokens inválidos', async () => {
        for (const path of [
            '/pedidos/meus-pedidos',
            '/pedidos/todos-pedidos'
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
            '/pedidos',
            'token-invalido',
            {
                idSoftware: software.id_software,
                tipo: 'instalacao',
                urgencia: 3
            }
        );

        assert.deepEqual(response, {
            status: 401,
            body: unauthorized
        });
    });
});

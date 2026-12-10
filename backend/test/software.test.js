const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

const { createApp } = require('../src/app');
const { createTestDatabase } = require('./helpers/database');
const {
    authConfig,
    criarToken,
    criarSessao,
    criarUtilizador
} = require('./helpers/auth');

const sessionId = randomUUID();
const token = () => criarToken(1, sessionId);

async function iniciarServidor(t, pool) {
    const server = createApp({ pool, authConfig }).listen(0, '127.0.0.1');

    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));

    await new Promise(resolve => server.once('listening', resolve));

    return async authorization => {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/software`,
            {
                headers: authorization
                    ? { Authorization: authorization }
                    : {}
            }
        );

        return {
            status: response.status,
            body: await response.json()
        };
    };
}

test('GET /software rejeita tokens Bearer ausentes e inválidos sem consultar a base de dados', async t => {
    const get = await iniciarServidor(t, {
        query() {
            assert.fail('Unexpected database access');
        }
    });

    for (const authorization of [undefined, 'Bearer invalid']) {
        assert.deepEqual(await get(authorization), {
            status: 401,
            body: {
                error: {
                    code: 'UNAUTHORIZED',
                    message: 'Autenticação inválida.'
                }
            }
        });
    }
});

test('GET /software lista apenas os campos especificados para todos os perfis autenticados', async t => {
    const rows = [
        { id_software: 2, nome: 'Figma', versao: '2.0' },
        { id_software: 3, nome: 'Postman', versao: null }
    ];

    let profile = 'colaborador';
    const queries = [];

    const get = await iniciarServidor(t, {
        async query(sql, values) {
            queries.push({ sql, values });

            if (sql.includes('FROM auth_sessao')) {
                assert.deepEqual(values, [sessionId]);
                return {
                    rows: [{ id_utilizador: 1, perfil: profile }]
                };
            }

            assert.match(
                sql,
                /SELECT\s+id_software, nome, versao\s+FROM software\s+ORDER BY nome ASC, id_software ASC/
            );

            return { rows };
        }
    });

    for (profile of ['colaborador', 'tecnico', 'administrador']) {
        assert.deepEqual(await get(`Bearer ${token()}`), {
            status: 200,
            body: { software: rows }
        });
    }

    rows.length = 0;

    assert.deepEqual(await get(`Bearer ${token()}`), {
        status: 200,
        body: { software: [] }
    });

    assert.equal(queries.length, 8);
});

test('GET /software devolve 503 genérico quando a consulta falha', async t => {
    const get = await iniciarServidor(t, {
        async query(sql) {
            if (sql.includes('FROM auth_sessao')) {
                return {
                    rows: [{ id_utilizador: 1, perfil: 'colaborador' }]
                };
            }

            throw new Error('private SQL details');
        }
    });

    assert.deepEqual(await get(`Bearer ${token()}`), {
        status: 503,
        body: {
            error: {
                code: 'DATABASE_UNAVAILABLE',
                message: 'Base de dados indisponível.'
            }
        }
    });
});

test('GET /software lê dados migrados do PostgreSQL com uma sessão ativa', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    const user = await criarUtilizador(
        client,
        'Pessoa',
        'software@example.test',
        'tecnico'
    );

    const activeSessionId = await criarSessao(
        client,
        user.id_utilizador
    );

    const signedToken = criarToken(
        user.id_utilizador,
        activeSessionId
    );

    const get = await iniciarServidor(t, client);

    assert.equal((await get()).status, 401);

    assert.deepEqual(await get(`Bearer ${signedToken}`), {
        status: 200,
        body: { software: [] }
    });

    const { rows } = await client.query(`
        INSERT INTO software (nome, versao)
        VALUES ('Postman', NULL), ('Figma', '2.0'), ('Figma', '1.0')
        RETURNING id_software, nome, versao
    `);

    assert.deepEqual(await get(`Bearer ${signedToken}`), {
        status: 200,
        body: {
            software: [rows[1], rows[2], rows[0]]
        }
    });
});

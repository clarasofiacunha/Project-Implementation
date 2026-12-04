const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { loadAuthConfig } = require('../src/config/auth');
const { createAuthenticate } = require('../src/middleware/authenticate');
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

function sign(userId, sessionId, overrides = {}) {
    const now = Math.floor(Date.now() / 1000);

    const claims = {
        sub: String(userId),
        jti: sessionId,
        iat: now,
        exp: now + 120,
        iss: authConfig.issuer,
        aud: authConfig.audience,
        ...overrides
    };

    for (const [key, value] of Object.entries(claims)) {
        if (value === undefined) delete claims[key];
    }

    return jwt.sign(claims, authConfig.secret, {
        algorithm: 'HS256',
        noTimestamp: 'iat' in overrides && overrides.iat === undefined
    });
}

async function serve(t, pool) {
    const app = createApp({ pool, authConfig });

    app.get(
        '/test/protected',
        createAuthenticate({ pool, authConfig }),
        (req, res) => {
            res.json(req.auth);
        }
    );

    const server = app.listen(0, '127.0.0.1');

    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));

    await once(server, 'listening');

    return async authorization => {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/test/protected`,
            {
                headers: authorization === undefined
                    ? {}
                    : { Authorization: authorization }
            }
        );

        return {
            status: response.status,
            body: await response.json()
        };
    };
}

test('middleware rejects missing and malformed Bearer headers without database access', async t => {
    const get = await serve(t, {
        query() {
            assert.fail('Unexpected database access');
        }
    });

    for (const header of [
        undefined, '', 'Basic abc', 'Bearer', 'bearer abc',
        'Bearer  abc', 'Bearer abc def', 'Bearer abc\t'
    ]) {
        assert.deepEqual(await get(header), {
            status: 401,
            body: unauthorized
        });
    }
});

test('middleware validates JWT and active user session', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    const { rows: [user] } = await client.query(`
        INSERT INTO utilizador (nome, email, palavra_passe, cargo)
        VALUES ('Pessoa', 'pessoa@example.test', 'test-hash', 'Teste')
        RETURNING id_utilizador, nome, email, perfil
    `);

    const { rows: [other] } = await client.query(`
        INSERT INTO utilizador (nome, email, palavra_passe, cargo)
        VALUES ('Outra', 'outra@example.test', 'test-hash', 'Teste')
        RETURNING id_utilizador
    `);

    const sessionId = randomUUID();

    await client.query(`
        INSERT INTO auth_sessao (id_sessao, id_utilizador, expira_em)
        VALUES ($1, $2, clock_timestamp() + interval '2 minutes')
    `, [sessionId, user.id_utilizador]);

    const get = await serve(t, client);
    const valid = sign(user.id_utilizador, sessionId);

    assert.deepEqual(await get(`Bearer ${valid}`), {
        status: 200,
        body: { sessionId, user }
    });

    await t.test('rejects altered, expired and invalid claim tokens', async () => {
        const tokens = [
            `${valid.slice(0, -8)}${valid.at(-8) === 'A' ? 'B' : 'A'}${valid.slice(-7)}`,
            sign(user.id_utilizador, sessionId, { iat: 1, exp: 2 }),
            sign(user.id_utilizador, sessionId, { iss: 'other' }),
            sign(user.id_utilizador, sessionId, { aud: 'other' }),
            sign(user.id_utilizador, sessionId, { iss: undefined }),
            sign(user.id_utilizador, sessionId, { aud: undefined }),
            sign(user.id_utilizador, sessionId, {
                iat: Math.floor(Date.now() / 1000) + 60,
                exp: Math.floor(Date.now() / 1000) + 180
            }),
            sign(user.id_utilizador, sessionId, { exp: 1 }),
            sign(user.id_utilizador, sessionId, { sub: String(other.id_utilizador) }),
            sign(user.id_utilizador, sessionId, { jti: randomUUID() }),
            sign(user.id_utilizador, sessionId, { exp: undefined }),
            sign(user.id_utilizador, sessionId, { iat: undefined }),
            sign(user.id_utilizador, sessionId, { sub: undefined }),
            sign(user.id_utilizador, sessionId, { jti: undefined }),
            sign(user.id_utilizador, sessionId, { jti: 'invalid-uuid' }),
            sign(user.id_utilizador, sessionId, { sub: '01' })
        ];

        tokens.push(jwt.sign(
            { sub: String(user.id_utilizador), jti: sessionId },
            authConfig.secret,
            {
                algorithm: 'HS384',
                issuer: authConfig.issuer,
                audience: authConfig.audience,
                expiresIn: 120
            }
        ));

        for (const token of tokens) {
            assert.deepEqual(await get(`Bearer ${token}`), {
                status: 401,
                body: unauthorized
            });
        }
    });

    await t.test('rejects revoked or expired sessions and inactive users', async () => {
        await client.query(
            'UPDATE auth_sessao SET revogada_em = clock_timestamp() WHERE id_sessao = $1',
            [sessionId]
        );

        assert.deepEqual(await get(`Bearer ${valid}`), {
            status: 401,
            body: unauthorized
        });

        await client.query(`
            UPDATE auth_sessao SET revogada_em = NULL,
                criada_em = clock_timestamp() - interval '2 minutes',
                expira_em = clock_timestamp() - interval '1 second'
            WHERE id_sessao = $1
        `, [sessionId]);

        assert.deepEqual(await get(`Bearer ${valid}`), {
            status: 401,
            body: unauthorized
        });

        await client.query(`
            UPDATE auth_sessao
            SET expira_em = clock_timestamp() + interval '2 minutes'
            WHERE id_sessao = $1
        `, [sessionId]);

        await client.query(
            'UPDATE utilizador SET ativo = false WHERE id_utilizador = $1',
            [user.id_utilizador]
        );

        assert.deepEqual(await get(`Bearer ${valid}`), {
            status: 401,
            body: unauthorized
        });
    });

    await t.test('database failure returns a sanitized 503', async () => {
        const logs = [];
        t.mock.method(console, 'error', (...args) => logs.push(args));

        const failing = await serve(t, {
            query() {
                throw new Error('private database details');
            }
        });

        assert.deepEqual(await failing(`Bearer ${valid}`), {
            status: 503,
            body: {
                error: {
                    code: 'DATABASE_UNAVAILABLE',
                    message: 'Base de dados indisponível.'
                }
            }
        });

        assert.deepEqual(logs, []);
    });
});

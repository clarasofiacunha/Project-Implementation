const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');

const { createApp } = require('../src/app');
const { createAuthenticate } = require('../src/middleware/authenticate');
const { createTestDatabase } = require('./helpers/database');
const { authConfig } = require('./helpers/auth');

const unauthorized = {
    error: {
        code: 'UNAUTHORIZED',
        message: 'Autenticação inválida.'
    }
};

const databaseUnavailable = {
    error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Base de dados indisponível.'
    }
};

async function iniciarServidor(t, pool) {
    const app = createApp({ pool, authConfig });

    app.get(
        '/test/protected',
        createAuthenticate({ pool, authConfig }),
        (req, res) => res.json(req.auth)
    );

    const server = app.listen(0, '127.0.0.1');

    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));

    await once(server, 'listening');

    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    return async (path, { token, body } = {}) => {
        const response = await fetch(`${baseUrl}${path}`, {
            method: path === '/test/protected' ? 'GET' : 'POST',
            headers: {
                ...(token === undefined ? {} : {
                    Authorization: `Bearer ${token}`
                }),
                ...(body === undefined ? {} : {
                    'Content-Type': 'application/json'
                })
            },
            ...(body === undefined ? {} : {
                body: JSON.stringify(body)
            })
        });

        const content = await response.text();

        return {
            status: response.status,
            body: content ? JSON.parse(content) : null
        };
    };
}

test('logout rejeita tokens Bearer ausentes ou inválidos sem consultar a base de dados', async t => {
    const request = await iniciarServidor(t, {
        query() {
            assert.fail('Unexpected database access');
        }
    });

    for (const token of [undefined, 'not-a-token']) {
        assert.deepEqual(
            await request('/auth/logout', { token }),
            { status: 401, body: unauthorized }
        );
    }
});

test('logout revoga apenas a sessão atual, mesmo após reiniciar a aplicação', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    const password = 'logout-test-password';
    const hash = await argon2.hash(password, {
        type: argon2.argon2id
    });

    await client.query(`
        INSERT INTO utilizador (nome, email, palavra_passe, cargo)
        VALUES ('Pessoa', 'pessoa@example.test', $1, 'Teste')
    `, [hash]);

    const request = await iniciarServidor(t, client);
    const credentials = {
        email: 'pessoa@example.test',
        password
    };

    const [first, second] = await Promise.all([
        request('/auth/login', { body: credentials }),
        request('/auth/login', { body: credentials })
    ]);

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);

    const firstToken = first.body.token;
    const secondToken = second.body.token;

    assert.notEqual(firstToken, secondToken);

    assert.equal(
        (await request('/test/protected', { token: firstToken })).status,
        200
    );

    assert.deepEqual(
        await request('/auth/logout', { token: firstToken }),
        { status: 204, body: null }
    );

    assert.deepEqual(
        await request('/test/protected', { token: firstToken }),
        { status: 401, body: unauthorized }
    );

    assert.deepEqual(
        await request('/auth/logout', { token: firstToken }),
        { status: 401, body: unauthorized }
    );

    assert.equal(
        (await request('/test/protected', { token: secondToken })).status,
        200
    );

    const { rows } = await client.query(`
        SELECT id_sessao, revogada_em
        FROM auth_sessao
    `);

    const firstSessionId = jwt.decode(firstToken).jti;
    const secondSessionId = jwt.decode(secondToken).jti;
    const sessions = new Map(rows.map(row => [row.id_sessao, row]));

    assert.ok(sessions.get(firstSessionId).revogada_em instanceof Date);
    assert.equal(sessions.get(secondSessionId).revogada_em, null);

    // Simula o reinício da aplicação.
    const restarted = await iniciarServidor(t, client);

    assert.deepEqual(
        await restarted('/test/protected', { token: firstToken }),
        { status: 401, body: unauthorized }
    );

    assert.equal(
        (await restarted('/test/protected', { token: secondToken })).status,
        200
    );

    // Cria um token expirado associado à segunda sessão.
    const now = Math.floor(Date.now() / 1000);

    const expired = jwt.sign({
        sub: String(first.body.utilizador.id_utilizador),
        jti: secondSessionId,
        iat: now - 120,
        exp: now - 1
    }, authConfig.secret, {
        algorithm: authConfig.algorithm,
        issuer: authConfig.issuer,
        audience: authConfig.audience
    });

    assert.deepEqual(
        await restarted('/auth/logout', { token: expired }),
        { status: 401, body: unauthorized }
    );

    assert.equal(
        (await restarted('/test/protected', { token: secondToken })).status,
        200
    );

    // Simula uma falha ao revogar a sessão.
    const failing = await iniciarServidor(t, {
        query(sql, values) {
            if (sql.includes('UPDATE auth_sessao')) {
                throw new Error('private database details');
            }

            return client.query(sql, values);
        }
    });

    assert.deepEqual(
        await failing('/auth/logout', { token: secondToken }),
        { status: 503, body: databaseUnavailable }
    );

    // A falha não deve revogar a sessão.
    assert.equal(
        (await restarted('/test/protected', { token: secondToken })).status,
        200
    );
});

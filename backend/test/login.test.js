const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { loadAuthConfig } = require('../src/config/auth');
const { createTestDatabase } = require('./helpers/database');

const authConfig = loadAuthConfig({ JWT_SECRET: 'test-only-secret-with-at-least-32-bytes', JWT_EXPIRES_IN: '2m' });
const invalidCredentials = { error: { code: 'INVALID_CREDENTIALS', message: 'Credenciais inválidas.' } };

async function serve(t, pool, config = authConfig) {
    const server = createApp({ pool, authConfig: config, loginRateLimit: { maxAttempts: 100 } }).listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));
    await once(server, 'listening');
    return async (body, raw = false, headers = {}) => {
        const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/login`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
            body: raw ? body : JSON.stringify(body)
        });
        assert.equal(response.headers.get('cache-control'), 'no-store');
        return { status: response.status, body: await response.json() };
    };
}

test('login validates malformed input before querying the database', async t => {
    const login = await serve(t, { query() { assert.fail('Unexpected database access'); } });
    for (const body of [null, [], {}, { email: 3, password: 'x' },
        { email: 'a@example.test', password: 3 }, { email: 'a@example.test', password: '' },
        { email: 'invalid', password: 'x' }, { email: 'a@b', password: 'x' },
        { email: `${'a'.repeat(250)}@b.test`, password: 'x' },
        { email: 'a@example.test', password: 'é'.repeat(513) }]) {
        const response = await login(body);
        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, 'INVALID_INPUT');
    }
    for (const body of ['{', 'null', '[]', JSON.stringify({ padding: 'x'.repeat(17_000) })]) {
        assert.equal((await login(body, true)).status, 400);
    }
    assert.equal((await login('email=a@example.test', true, { 'Content-Type': 'text/plain' })).status, 400);
});

test('login hides database errors and does not log sensitive data', async t => {
    const logs = [];
    t.mock.method(console, 'error', (...args) => logs.push(args));
    const login = await serve(t, { async query() { throw new Error('private-password-hash-secret'); } });
    assert.deepEqual(await login({ email: 'a@example.test', password: 'sensitive-password' }), {
        status: 503, body: { error: { code: 'DATABASE_UNAVAILABLE', message: 'Base de dados indisponível.' } }
    });
    assert.deepEqual(logs, []);
});

test('login HTTP with real hashes and PostgreSQL sessions', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();
    const logs = [];
    t.mock.method(console, 'error', (...args) => logs.push(args));
    const password = '  palavra passe ç 🔐  ';
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    const { rows: [user] } = await client.query(`
        INSERT INTO utilizador (nome, email, palavra_passe, cargo)
        VALUES ('Pessoa', 'Pessoa@example.test', $1, 'Teste')
        RETURNING id_utilizador, nome, email, perfil
    `, [hash]);
    const login = await serve(t, client);
    const credentials = { email: '  PESSOA@EXAMPLE.TEST  ', password };

    await t.test('returns only public fields and a signed JWT matching the persisted session', async () => {
        const response = await login(credentials);
        assert.equal(response.status, 200);
        assert.deepEqual(Object.keys(response.body).sort(), ['expiresIn', 'token', 'tokenType', 'utilizador']);
        assert.deepEqual(response.body.utilizador, user);
        assert.equal(response.body.tokenType, 'Bearer');
        assert.equal(response.body.expiresIn, 120);
        const claims = jwt.verify(response.body.token, authConfig.secret, {
            algorithms: ['HS256'], issuer: authConfig.issuer, audience: authConfig.audience
        });
        assert.deepEqual(Object.keys(claims).sort(), ['aud', 'exp', 'iat', 'iss', 'jti', 'sub']);
        assert.equal(jwt.decode(response.body.token, { complete: true }).header.alg, 'HS256');
        assert.equal(claims.sub, String(user.id_utilizador));
        assert.equal(claims.exp - claims.iat, 120);
        const { rows: [session] } = await client.query('SELECT * FROM auth_sessao WHERE id_sessao = $1', [claims.jti]);
        assert.equal(session.id_utilizador, user.id_utilizador);
        assert.equal(session.expira_em.getTime(), claims.exp * 1000);
        assert.equal(session.revogada_em, null);
        for (const secret of [password, hash, authConfig.secret]) {
            assert.ok(!JSON.stringify(response.body).includes(secret));
            assert.ok(!JSON.stringify(claims).includes(secret));
        }
    });

    await t.test('missing users, wrong passwords and inactive accounts have identical responses and create no sessions', async () => {
        const before = await client.query('SELECT count(*) FROM auth_sessao');
        for (const body of [
            { email: 'missing@example.test', password },
            { ...credentials, password: password.trim() },
            { email: "x'OR'1'='1@example.test", password }
        ]) {
            assert.deepEqual(await login(body), { status: 401, body: invalidCredentials });
        }
        await client.query('UPDATE utilizador SET ativo = false');
        assert.deepEqual(await login(credentials), { status: 401, body: invalidCredentials });
        await client.query('UPDATE utilizador SET ativo = true');
        assert.deepEqual(await client.query('SELECT count(*) FROM auth_sessao'), before);
    });

    await t.test('unsupported and malformed hashes fail closed without changing stored data', async () => {
        for (const storedHash of ['legacy-placeholder', '$argon2id$malformed']) {
            await client.query('UPDATE utilizador SET palavra_passe = $1', [storedHash]);
            assert.deepEqual(await login(credentials), { status: 401, body: invalidCredentials });
            const { rows } = await client.query('SELECT palavra_passe FROM utilizador');
            assert.equal(rows[0].palavra_passe, storedHash);
        }
        await client.query('UPDATE utilizador SET palavra_passe = $1', [hash]);
    });

    await t.test('session persistence failure returns 503 without a token', async () => {
        const failingLogin = await serve(t, { query(sql, values) {
            if (sql.includes('INSERT INTO auth_sessao')) throw new Error('private-database-details');
            return client.query(sql, values);
        } });
        const response = await failingLogin(credentials);
        assert.deepEqual(response, {
            status: 503, body: { error: { code: 'DATABASE_UNAVAILABLE', message: 'Base de dados indisponível.' } }
        });
    });

    await t.test('unexpected signing errors return a sanitized 500', async () => {
        const failingLogin = await serve(t, client, { ...authConfig, secret: undefined });
        assert.deepEqual(await failingLogin(credentials), {
            status: 500, body: { error: { code: 'INTERNAL_ERROR', message: 'Erro interno.' } }
        });
    });
    assert.deepEqual(logs, []);
});

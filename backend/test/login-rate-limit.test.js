const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../src/app');
const { createLoginRateLimit } = require('../src/middleware/login-rate-limit');
const { loadAuthConfig } = require('../src/config/auth');

const authConfig = loadAuthConfig({
    JWT_SECRET: 'test-only-secret-with-at-least-32-bytes'
});

const limited = {
    error: {
        code: 'TOO_MANY_ATTEMPTS',
        message: 'Demasiadas tentativas. Tenta novamente mais tarde.'
    }
};

test('login limits the eleventh request and reopens after 15 minutes; other routes do not consume attempts', async t => {
    let time = 0;
    const pool = {
        query() {
            assert.fail('Unexpected database access');
        }
    };

    const server = createApp({
        pool,
        authConfig,
        loginRateLimit: { now: () => time }
    }).listen(0, '127.0.0.1');

    t.after(() => new Promise((resolve, reject) =>
        server.close(error => error ? reject(error) : resolve())
    ));

    await once(server, 'listening');

    const base = `http://127.0.0.1:${server.address().port}`;
    const login = async (email, headers = {}) => {
        const response = await fetch(`${base}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify({ email, password: '' })
        });

        return {
            status: response.status,
            body: await response.json(),
            retryAfter: response.headers.get('retry-after'),
            cacheControl: response.headers.get('cache-control')
        };
    };

    assert.equal((await login('missing@example.test')).status, 400);

    for (let i = 0; i < 8; i++) {
        assert.equal((await login('someone@example.test')).status, 400);
    }

    assert.equal((await fetch(base)).status, 200);
    assert.equal((await fetch(`${base}/auth/logout`, {
        method: 'POST'
    })).status, 401);

    assert.equal((await login('someone@example.test')).status, 400);

    time = 899_000;

    assert.deepEqual(
        await login('someone@example.test', {
            'X-Forwarded-For': '203.0.113.1'
        }),
        {
            status: 429,
            body: limited,
            retryAfter: '1',
            cacheControl: 'no-store'
        }
    );

    assert.deepEqual(
        (await login('missing@example.test')).body,
        limited
    );

    time = 900_000;
    assert.equal((await login('someone@example.test')).status, 400);
});

test('limit uses the request IP and isolates independent clients', () => {
    const limit = createLoginRateLimit({
        maxAttempts: 1,
        now: () => 0
    });

    const next = () => {};
    const response = {
        headers: {},
        set(key, value) {
            this.headers[key] = value;
            return this;
        },
        status(value) {
            this.statusCode = value;
            return this;
        },
        json(value) {
            this.body = value;
            return this;
        }
    };

    limit({ ip: '192.0.2.1' }, response, next);
    limit({ ip: '192.0.2.2' }, response, next);
    assert.equal(response.statusCode, undefined);

    limit({ ip: '192.0.2.1' }, response, next);
    assert.equal(response.statusCode, 429);
    assert.deepEqual(response.body, limited);
});

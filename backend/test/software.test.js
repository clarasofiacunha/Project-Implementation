const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { loadAuthConfig } = require('../src/config/auth');

const authConfig = loadAuthConfig({
    JWT_SECRET: 'test-only-secret-with-at-least-32-bytes',
    JWT_EXPIRES_IN: '2m'
});

const sessionId = randomUUID();

function token() {
    return jwt.sign({ sub: '1', jti: sessionId }, authConfig.secret, {
        algorithm: authConfig.algorithm,
        issuer: authConfig.issuer,
        audience: authConfig.audience,
        expiresIn: authConfig.expiresIn
    });
}

async function serve(t, pool) {
    const server = createApp({ pool, authConfig }).listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));
    await once(server, 'listening');

    return async authorization => {
        const response = await fetch(`http://127.0.0.1:${server.address().port}/software`, {
            headers: authorization ? { Authorization: authorization } : {}
        });
        return { status: response.status, body: await response.json() };
    };
}

test('GET /software rejects missing and invalid Bearer tokens without querying', async t => {
    const get = await serve(t, {
        query() { assert.fail('Unexpected database access'); }
    });

    for (const authorization of [undefined, 'Bearer invalid']) {
        assert.deepEqual(await get(authorization), {
            status: 401,
            body: { error: { code: 'UNAUTHORIZED', message: 'Autenticação inválida.' } }
        });
    }
});

test('GET /software lists only the specified fields for every authenticated profile', async t => {
    const rows = [
        { id_software: 2, nome: 'Figma', versao: '2.0' },
        { id_software: 3, nome: 'Postman', versao: null }
    ];
    let profile = 'colaborador';
    const queries = [];
    const get = await serve(t, {
        async query(sql, values) {
            queries.push({ sql, values });
            if (sql.includes('FROM auth_sessao')) {
                assert.deepEqual(values, [sessionId]);
                return { rows: [{ id_utilizador: 1, perfil: profile }] };
            }
            assert.match(sql, /SELECT\s+id_software, nome, versao\s+FROM software\s+ORDER BY nome ASC, id_software ASC/);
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

test('GET /software returns a generic 503 when the software query fails', async t => {
    const get = await serve(t, {
        async query(sql) {
            if (sql.includes('FROM auth_sessao')) {
                return { rows: [{ id_utilizador: 1, perfil: 'colaborador' }] };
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

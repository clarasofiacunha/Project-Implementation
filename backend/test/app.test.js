const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { once } = require('node:events');
const { createApp } = require('../src/app');

async function serve(t, pool) {
    const app = createApp({ pool });
    const server = app.listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));
    await once(server, 'listening');
    return `http://127.0.0.1:${server.address().port}`;
}

test('importing the application and entry point exits without opening a server', () => {
    const result = spawnSync(process.execPath, ['-e', "require('./src/app'); require('./src/index');"], {
        cwd: path.join(__dirname, '..'), encoding: 'utf8', timeout: 5000
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0);
    assert.ok(!result.stdout.includes('API em'));
});

test('GET / preserves its JSON response without accessing the database', async t => {
    const base = await serve(t, { query() { assert.fail('Unexpected database access'); } });
    const response = await fetch(`${base}/`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/json/);
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    assert.deepEqual(await response.json(), {
        status: 'success', message: 'API Node.js funcionando corretamente!'
    });
});

test('GET /health/db checks the injected Pool and preserves the success response', async t => {
    const queries = [];
    const base = await serve(t, { async query(sql) { queries.push(sql); } });
    const response = await fetch(`${base}/health/db`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'success', database: 'connected' });
    assert.deepEqual(queries, ['SELECT 1']);
});

test('GET /health/db returns 503 without leaking database error details', async t => {
    const logs = [];
    t.mock.method(console, 'error', (...args) => logs.push(args));
    const base = await serve(t, { async query() { throw new Error('private-database-details'); } });
    const response = await fetch(`${base}/health/db`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: 'error', database: 'unavailable' });
    assert.equal(logs.length, 1);
    assert.ok(!JSON.stringify(logs).includes('private-database-details'));
});

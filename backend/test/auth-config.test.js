const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { loadAuthConfig } = require('../src/config/auth');

const secret = 'test-only-secret-with-at-least-32-bytes';

test('JWT configuration has fixed verification parameters and a 15 minute default', () => {
    assert.deepEqual(loadAuthConfig({ JWT_SECRET: secret }), {
        secret, expiresIn: 900, algorithm: 'HS256', issuer: 'sipias-api', audience: 'sipias'
    });
});

test('JWT expiry accepts seconds and explicit duration units', () => {
    for (const [duration, seconds] of Object.entries({
        '1': 1, '900': 900, '30s': 30, '15m': 900, '2h': 7200, '1d': 86400
    })) {
        assert.equal(loadAuthConfig({ JWT_SECRET: secret, JWT_EXPIRES_IN: duration }).expiresIn, seconds);
    }
});

test('missing, short or whitespace-padded secrets are rejected without exposing their value', () => {
    for (const value of [undefined, '', 'short-secret', ' '.repeat(32), ` ${secret}`, `${secret}\n`, 123]) {
        assert.throws(() => loadAuthConfig({ JWT_SECRET: value }), error => {
            assert.match(error.message, /JWT_SECRET/);
            if (typeof value === 'string' && value.trim()) {
                assert.ok(!error.message.includes(value));
            }
            return true;
        });
    }
});

test('JWT expiry rejects empty, nonpositive, ambiguous and overflowing durations', () => {
    for (const value of ['', '0', '-1', '0m', '1.5h', '15 minutes', ' 15m', '15m\n', '1w', 'Infinity', '1e3', '999999999999999999d', null, 900]) {
        assert.throws(() => loadAuthConfig({ JWT_SECRET: secret, JWT_EXPIRES_IN: value }), /JWT_EXPIRES_IN/);
    }
});

test('invalid configuration stops the production entry point before opening a port', () => {
    for (const config of [
        { JWT_SECRET: '', JWT_EXPIRES_IN: '15m' },
        { JWT_SECRET: 'invalid-test-secret', JWT_EXPIRES_IN: '15m' },
        { JWT_SECRET: secret, JWT_EXPIRES_IN: '0' }
    ]) {
        const result = spawnSync(process.execPath, ['src/index.js'], {
            cwd: path.join(__dirname, '..'),
            env: { ...process.env, ...config, PORT: '0' },
            encoding: 'utf8',
            timeout: 5000
        });
        assert.ifError(result.error);
        assert.equal(result.status, 1);
        assert.match(result.stderr, /JWT_SECRET|JWT_EXPIRES_IN/);
        assert.ok(!result.stderr.includes(config.JWT_SECRET || 'no-secret-value'));
        assert.ok(!result.stdout.includes('API em'));
    }
});

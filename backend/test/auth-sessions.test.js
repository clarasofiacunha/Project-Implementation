const path = require('node:path');
const fs = require('node:fs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createAuthSessionsRepository } = require('../src/repositories/auth-sessions');
const { createTestDatabase, validateTestDatabaseUrl } = require('./helpers/database');

test('database tests reject URLs without an explicit test database name', () => {
    for (const url of [undefined, '', 'postgres://localhost/project', 'postgres://localhost/postgres', 'https://localhost/auth_test']) {
        assert.throws(() => validateTestDatabaseUrl(url));
    }
    assert.equal(validateTestDatabaseUrl('postgres://localhost/auth_t2_test').pathname, '/auth_t2_test');
});

// npm test pode correr sem PostgreSQL; o comando dedicado exige a configuração.
test('authentication persistence against PostgreSQL', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();
    const repository = createAuthSessionsRepository(client);

    async function addUser(email) {
        const { rows } = await client.query(`
            INSERT INTO utilizador (nome, email, palavra_passe, cargo)
            VALUES ('Teste', $1, 'test-only-placeholder-hash', 'Teste') RETURNING id_utilizador
        `, [email]);
        return rows[0].id_utilizador;
    }

    const userId = await addUser('Pessoa@example.test');
    const expiresAt = new Date(Date.now() + 900_000);

    await t.test('creates linked sessions with dates and reads only existing active sessions', async () => {
        const session = await repository.create({ userId, expiresAt });
        assert.equal(session.id_utilizador, userId);
        assert.equal(session.expira_em.toISOString(), expiresAt.toISOString());
        assert.ok(session.criada_em instanceof Date);
        assert.equal(session.revogada_em, null);
        assert.deepEqual(await repository.findActiveById(session.id_sessao), session);
        assert.equal(await repository.findActiveById(randomUUID()), null);
        await assert.rejects(repository.create({ userId: 2147483647, expiresAt }), { code: '23503' });
        await assert.rejects(repository.create({ userId, expiresAt: new Date(0) }), { code: '23514' });
    });

    await t.test('revocation survives repository recreation and preserves other sessions', async () => {
        const first = await repository.create({ userId, expiresAt });
        const second = await repository.create({ userId, expiresAt });
        assert.equal(await repository.revokeById(first.id_sessao), true);
        const recreated = createAuthSessionsRepository(client);
        assert.equal(await recreated.findActiveById(first.id_sessao), null);
        assert.ok(await recreated.findActiveById(second.id_sessao));
        assert.equal(await recreated.revokeById(first.id_sessao), false);
        assert.equal(await recreated.revokeById(randomUUID()), false);
        const { rows } = await client.query('SELECT revogada_em FROM auth_sessao WHERE id_sessao = $1', [first.id_sessao]);
        assert.ok(rows[0].revogada_em instanceof Date);
    });

    await t.test('expired sessions cannot be read or revoked', async () => {
        const id = randomUUID();
        await client.query(`
            INSERT INTO auth_sessao (id_sessao, id_utilizador, criada_em, expira_em)
            VALUES ($1, $2, now() - interval '2 hours', now() - interval '1 hour')
        `, [id, userId]);
        assert.equal(await repository.findActiveById(id), null);
        assert.equal(await repository.revokeById(id), false);
    });

    await t.test('SQL input cannot change another session or inject a statement', async () => {
        const session = await repository.create({ userId, expiresAt });
        const payload = "' OR true; DROP TABLE auth_sessao; --";
        await assert.rejects(repository.findActiveById(payload), { code: '22P02' });
        await assert.rejects(repository.revokeById(payload), { code: '22P02' });
        await assert.rejects(repository.create({ userId: payload, expiresAt }), { code: '22P02' });
        assert.ok(await repository.findActiveById(session.id_sessao));
    });

    await t.test('email index rejects case variants and migration can be reversed and reapplied', async () => {
        await assert.rejects(addUser('pessoa@EXAMPLE.test'), { code: '23505' });
        // Reverter até à migração auth_sessao, inclusive (há migrações posteriores)
        const migrations = fs.readdirSync(path.join(__dirname, '../migrations')).filter(name => name.endsWith('.sql')).sort();
        const revertCount = migrations.length - migrations.findIndex(name => /auth_sessao\.sql$/.test(name));
        const reverted = await migrate('down', revertCount);
        assert.match(reverted.at(-1).name, /auth_sessao$/);
        const { rows } = await client.query("SELECT to_regclass('auth_sessao') AS sessions, to_regclass('idx_utilizador_email_lower') AS email_index");
        assert.deepEqual(rows[0], { sessions: null, email_index: null });
        const duplicateId = await addUser('pessoa@EXAMPLE.test');
        await assert.rejects(migrate(), /emails duplicados sem distinção de capitalização/);
        const users = await client.query('SELECT email FROM utilizador ORDER BY id_utilizador');
        assert.deepEqual(users.rows.map(row => row.email), ['Pessoa@example.test', 'pessoa@EXAMPLE.test']);
        const tables = await client.query("SELECT to_regclass('auth_sessao') AS sessions");
        assert.equal(tables.rows[0].sessions, null);
        await client.query('DELETE FROM utilizador WHERE id_utilizador = $1', [duplicateId]);
        await migrate();
        assert.ok(await repository.create({ userId, expiresAt }));
        await assert.rejects(addUser('PESSOA@example.test'), { code: '23505' });
    });
});

const { Client } = require('pg');
const { runner } = require('node-pg-migrate');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({
    path: path.join(__dirname, '../../../.env'),
    override: true
});

function validateTestDatabaseUrl(value) {
    if (!value) {
        throw new Error('Definir TEST_DATABASE_URL para uma base PostgreSQL exclusiva de testes.');
    }

    let url;

    try {
        url = new URL(value);
    } catch {
        throw new Error('TEST_DATABASE_URL não contém um URL válido.');
    }

    if (!['postgres:', 'postgresql:'].includes(url.protocol)
        || !/^[a-z0-9_]+_test$/.test(decodeURIComponent(url.pathname.slice(1)))) {
        throw new Error('TEST_DATABASE_URL deve identificar uma base exclusiva com nome terminado em _test.');
    }

    return url;
}

async function createTestDatabase(t) {
    const url = validateTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    const databaseName = decodeURIComponent(url.pathname.slice(1));

    const client = new Client({
        connectionString: url.toString(),
        connectionTimeoutMillis: 5000
    });

    const schema = `auth_test_${randomUUID().replaceAll('-', '')}`;
    let schemaCreated = false;

    await client.connect();

    try {
        const { rows } = await client.query('SELECT current_database() AS name');

        if (rows[0].name !== databaseName) {
            throw new Error('A ligação não corresponde à base de testes indicada.');
        }

        await client.query(`CREATE SCHEMA "${schema}"`);
        schemaCreated = true;

        async function migrate(direction = 'up', count = Infinity) {
            try {
                return await runner({
                    dbClient: client,
                    dir: path.join(__dirname, '../../migrations'),
                    direction,
                    count,
                    schema,
                    migrationsSchema: schema,
                    checkOrder: true,
                    singleTransaction: true,
                    logger: { info() {}, warn() {}, error() {} }
                });
            } finally {
                await client.query(`SET search_path TO "${schema}"`);
            }
        }

        t.after(async () => {
            try {
                if (schemaCreated) {
                    await client.query(`DROP SCHEMA "${schema}" CASCADE`);
                }
            } finally {
                await client.end();
            }
        });

        return { client, migrate };
    } catch (error) {
        try {
            if (schemaCreated) {
                await client.query(`DROP SCHEMA "${schema}" CASCADE`);
            }
        } finally {
            await client.end();
        }

        throw error;
    }
}

module.exports = { createTestDatabase, validateTestDatabaseUrl };

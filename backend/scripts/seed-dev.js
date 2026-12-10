const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');
require('dotenv').config();

async function main() {
    if (process.env.APP_ENV !== 'development') {
        throw new Error('Este script só pode ser executado com APP_ENV=development.');
    }
    if (!process.env.DATABASE_URL) {
        throw new Error('É necessário definir DATABASE_URL para a base de dados de desenvolvimento.');
    }

    const referenceDate = process.env.SEED_REFERENCE_DATE
        ?? new Date().toISOString().slice(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
        throw new Error('SEED_REFERENCE_DATE deve estar no formato AAAA-MM-DD.');
    }

    const sql = fs.readFileSync(
        path.join(__dirname, '..', 'seeds', 'dev_seed.sql'),
        'utf8'
    );
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    let client;

    try {
        client = await pool.connect();
        await client.query(
            "SELECT set_config('app.seed_reference_date', $1, false)",
            [referenceDate]
        );
        await client.query(sql);
        process.stdout.write(
            `Seed de desenvolvimento aplicado (referência: ${referenceDate}).\n`
        );
    } finally {
        if (client) client.release();
        await pool.end();
    }
}

main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
});

const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

const backendDirectory = path.join(__dirname, '..');
const repositoryDirectory = path.join(backendDirectory, '..');

require('dotenv').config({ path: path.join(repositoryDirectory, '.env') });
require('dotenv').config({ path: path.join(backendDirectory, '.env') });

const queriesDirectory = path.join(backendDirectory, 'exports', 'queries');
const defaultOutputDirectory = path.join(backendDirectory, 'exports', 'csv');

function escapeCsvValue(value, separator = ';') {
    if (value === null || value === undefined) return '';

    const text = typeof value === 'string'
        ? value
        : String(value);

    if (
        text.includes(separator)
        || text.includes('"')
        || text.includes('\r')
        || text.includes('\n')
    ) {
        return `"${text.replaceAll('"', '""')}"`;
    }

    return text;
}

function toCsv(rows, fields, separator = ';') {
    const header = fields.map(field => escapeCsvValue(field.name, separator)).join(separator);
    const lines = rows.map(row =>
        fields.map(field => escapeCsvValue(row[field.name], separator)).join(separator)
    );

    return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

async function tableExists(client, tableName) {
    const { rows } = await client.query(
        `SELECT EXISTS (
            SELECT 1
            FROM pg_tables
            WHERE schemaname = current_schema()
              AND tablename = $1
        ) AS exists`,
        [tableName]
    );
    return rows[0].exists;
}

async function columnExists(client, tableName, columnName) {
    const { rows } = await client.query(
        `SELECT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = current_schema()
              AND table_name = $1
              AND column_name = $2
        ) AS exists`,
        [tableName, columnName]
    );
    return rows[0].exists;
}

async function exportTables({ pool, outputDirectory = defaultOutputDirectory }) {
    fs.mkdirSync(outputDirectory, { recursive: true });

    const client = await pool.connect();
    const manifest = {
        exportedAt: new Date().toISOString(),
        encoding: 'UTF-8',
        separator: ';',
        tables: {}
    };

    try {
        await client.query('BEGIN');
        await client.query('SET LOCAL TRANSACTION ISOLATION LEVEL REPEATABLE READ');

        const tableFiles = [
            ['utilizador', 'utilizador.sql'],
            ['software', 'software.sql'],
            ['pedido', 'pedido.sql'],
            ['intervencao', 'intervencao.sql'],
            ['intervencao', 'intervencao-com-utilizador.sql'],
            ['agendamento', 'agendamento.sql'],
            ['auth_sessao', 'auth-sessao.sql']
        ];
        const exportedTables = new Set();

        for (const [tableName, fileName] of tableFiles) {
            if (exportedTables.has(tableName)) continue;

            if (!await tableExists(client, tableName)) continue;

            let selectedFileName = fileName;
            if (tableName === 'intervencao'
                && await columnExists(client, 'intervencao', 'id_utilizador')) {
                selectedFileName = 'intervencao-com-utilizador.sql';
            }

            if (tableName === 'intervencao'
                && !await columnExists(client, 'intervencao', 'id_utilizador')) {
                selectedFileName = 'intervencao.sql';
            }

            const query = fs.readFileSync(
                path.join(queriesDirectory, selectedFileName),
                'utf8'
            );
            const result = await client.query(query);
            const countResult = await client.query(
                `SELECT count(*)::integer AS records FROM ${tableName}`
            );
            const databaseRecords = countResult.rows[0].records;
            if (databaseRecords !== result.rowCount) {
                throw new Error(
                    `A exportação de ${tableName} contém ${result.rowCount} registos, `
                    + `mas a tabela contém ${databaseRecords}.`
                );
            }
            const csv = toCsv(result.rows, result.fields);
            fs.writeFileSync(
                path.join(outputDirectory, `${tableName}.csv`),
                csv,
                'utf8'
            );

            manifest.tables[tableName] = {
                file: `${tableName}.csv`,
                records: result.rowCount,
                query: `exports/queries/${selectedFileName}`
            };
            exportedTables.add(tableName);
        }

        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }

    fs.writeFileSync(
        path.join(outputDirectory, 'export-manifest.json'),
        `${JSON.stringify(manifest, null, 2)}\n`,
        'utf8'
    );

    return manifest;
}

async function main() {
    if (process.env.APP_ENV !== 'development') {
        throw new Error('Este script só pode ser executado com APP_ENV=development.');
    }
    if (!process.env.DATABASE_URL) {
        throw new Error('É necessário definir DATABASE_URL para a base de dados de desenvolvimento.');
    }

    const pool = new Pool({ connectionString: process.env.DATABASE_URL });

    try {
        const manifest = await exportTables({ pool });
        for (const [tableName, details] of Object.entries(manifest.tables)) {
            process.stdout.write(
                `${tableName}.csv: ${details.records} registos\n`
            );
        }
        process.stdout.write(
            `Exportação concluída em ${defaultOutputDirectory}\n`
        );
    } finally {
        await pool.end();
    }
}

if (require.main === module) {
    main().catch(error => {
        process.stderr.write(`${error.message}\n`);
        process.exitCode = 1;
    });
}

module.exports = {
    escapeCsvValue,
    toCsv,
    exportTables
};

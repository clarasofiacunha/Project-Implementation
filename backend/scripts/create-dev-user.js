const readline = require('node:readline');
const { Pool } = require('pg');
const argon2 = require('argon2');
require('dotenv').config();

const profiles = new Set(['colaborador', 'tecnico', 'administrador']);

async function readPassword(prompt) {
    process.stdout.write(prompt);
    return new Promise((resolve, reject) => {
        let password = '';
        let pendingBytes = Buffer.alloc(0);
        const finish = (error) => {
            process.stdin.off('data', onData);
            process.stdin.setRawMode(false);
            process.stdin.pause();
            process.stdout.write('\n');

            if (error) reject(error);
            else resolve(password);
        };
        const onData = (chunk) => {
            pendingBytes = Buffer.concat([pendingBytes, chunk]);

            // Decodifica apenas sequências UTF-8 completas.
            const decoder = new TextDecoder('utf-8', { fatal: false });
            const text = decoder.decode(pendingBytes, { stream: true });

            // Mantém os bytes incompletos para o próximo bloco.
            const decodedLength = Buffer.byteLength(text, 'utf8');
            pendingBytes = pendingBytes.subarray(decodedLength);

            for (const character of text) {
                if (character === '\u0003') {
                    return finish(new Error('Operação cancelada.'));
                }

                if (character === '\r' || character === '\n') {
                    return finish();
                }

                if (character === '\u007f' || character === '\b') {
                    password = Array.from(password).slice(0, -1).join('');
                } else if (character >= ' ' && character !== '\u007f') {
                    password += character;
                }
            }
        };
        process.stdin.setRawMode(true);
        process.stdin.on('data', onData);
        process.stdin.resume();
    });
}

async function main() {
    // Impede a execução acidental fora do ambiente de desenvolvimento.
    if (process.env.APP_ENV !== 'development') {
        throw new Error(
            'Este script só pode ser executado com APP_ENV=development.'
        );
    }

    if (process.argv.length !== 2) {
        throw new Error('Este script não aceita argumentos.');
    }

    if (
        !process.stdin.isTTY ||
        !process.stdout.isTTY ||
        !process.stdin.setRawMode
    ) {
        throw new Error(
            'Executar num terminal interativo para introduzir a password sem eco.'
        );
    }

    if (!process.env.DATABASE_URL) {
        throw new Error(
            'É necessário definir DATABASE_URL para a base de dados de desenvolvimento.'
        );
    }

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const ask = (prompt) =>
        new Promise(resolve => rl.question(prompt, resolve));

    let nome;
    let email;
    let cargo;
    let perfil;

    try {
        nome = (await ask('Nome: ')).trim();
        email = (await ask('Email: ')).trim().toLowerCase();
        cargo = (await ask('Cargo: ')).trim();
        perfil = (await ask(
            'Perfil [colaborador/tecnico/administrador]: '
        )).trim();
    } finally {
        rl.close();
    }

    if (
        !nome ||
        nome.length > 150 ||
        !cargo ||
        cargo.length > 100 ||
        !email ||
        email.length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !profiles.has(perfil)
    ) {
        throw new Error('Nome, email, cargo ou perfil inválidos.');
    }

    const password = await readPassword('Password (sem eco): ');

    if (
        !password ||
        Buffer.byteLength(password, 'utf8') > 1024
    ) {
        throw new Error(
            'A password deve ter entre 1 e 1024 bytes UTF-8.'
        );
    }

    const confirmation = await readPassword(
        'Confirmar password (sem eco): '
    );

    if (password !== confirmation) {
        throw new Error('As passwords não coincidem.');
    }

    const hash = await argon2.hash(password, {
        type: argon2.argon2id
    });

    const pool = new Pool({
        connectionString: process.env.DATABASE_URL
    });

    try {
        await pool.query(
            `
                INSERT INTO utilizador (
                    nome,
                    email,
                    palavra_passe,
                    cargo,
                    perfil
                )
                VALUES ($1, $2, $3, $4, $5)
            `,
            [nome, email, hash, cargo, perfil]
        );

        process.stdout.write('Utilizador criado com sucesso.\n');
    } catch (error) {
        if (error.code === '23505') {
            throw new Error(
                'Já existe um utilizador com este email.'
            );
        }

        throw new Error(
            'Não foi possível criar o utilizador. Verificar a ligação à base de dados e as migrations.'
        );
    } finally {
        await pool.end();
    }
}

main().catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
});

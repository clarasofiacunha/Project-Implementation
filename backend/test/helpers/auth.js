
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { loadAuthConfig } = require('../../src/config/auth');

const authConfig = loadAuthConfig({
    JWT_SECRET: 'test-only-secret-with-at-least-32-bytes',
    JWT_EXPIRES_IN: '2m'
});

function criarToken(userId, sessionId) {
    return jwt.sign(
        {
            sub: String(userId),
            jti: sessionId,
            iat: Math.floor(Date.now() / 1000)
        },
        authConfig.secret,
        {
            algorithm: authConfig.algorithm,
            issuer: authConfig.issuer,
            audience: authConfig.audience,
            expiresIn: authConfig.expiresIn
        }
    );
}

async function criarSessao(client, userId) {
    const sessionId = randomUUID();

    await client.query(`
        INSERT INTO auth_sessao (
            id_sessao,
            id_utilizador,
            expira_em
        )
        VALUES (
            $1,
            $2,
            clock_timestamp() + interval '2 minutes'
        )
    `, [sessionId, userId]);

    return sessionId;
}

async function criarUtilizador(
    client,
    nome = 'Utilizador Teste',
    email = `teste-${randomUUID()}@exemplo.pt`,
    perfil = 'tecnico'
) {
    const { rows: [user] } = await client.query(`
        INSERT INTO utilizador (
            nome,
            email,
            palavra_passe,
            cargo,
            perfil
        )
        VALUES ($1, $2, 'test-hash', 'Teste', $3)
        RETURNING id_utilizador, nome, perfil
    `, [nome, email, perfil]);

    return user;
}

module.exports = {
    authConfig,
    criarToken,
    criarSessao,
    criarUtilizador
};

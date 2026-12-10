const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const { createAuthSessionsRepository } = require('../repositories/auth-sessions');

// Random reference password discarded; this hash only equalizes failed lookups.
const REFERENCE_HASH = '$argon2id$v=19$m=65536,t=3,p=4$orAjUDO0YsoemwBLadDoXQ$7grkmFsJU+ysdJI9ntIuXwqpOwY1NK1SVre7R9IS8JI';

const MIN_PASSWORD_LENGTH = 8;

function authError(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

async function databaseOperation(operation) {
    try {
        return await operation();
    } catch {
        throw authError(503, 'DATABASE_UNAVAILABLE', 'Base de dados indisponível.');
    }
}

function createAuthService({ pool, authConfig }) {
    const sessions = createAuthSessionsRepository(pool);

    return {
        async login(body) {
            if (!body || typeof body.email !== 'string' || typeof body.password !== 'string'
                || !body.password.length || Buffer.byteLength(body.password, 'utf8') > 1024) {
                throw authError(400, 'INVALID_INPUT', 'Email e password inválidos.');
            }

            const email = body.email.trim().toLowerCase();

            if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                throw authError(400, 'INVALID_INPUT', 'Email e password inválidos.');
            }

            const { rows } = await databaseOperation(() => pool.query(`
                SELECT id_utilizador, nome, email, perfil, palavra_passe, ativo
                FROM utilizador
                WHERE lower(email) = lower($1)
            `, [email]));

            const user = rows[0];
            const supportedHash = user?.palavra_passe?.startsWith('$argon2id$');

            let matches = false;

            try {
                matches = await argon2.verify(
                    supportedHash ? user.palavra_passe : REFERENCE_HASH,
                    body.password
                );
            } catch {
                // Invalid stored hashes fail closed without leaking their contents.
                try {
                    await argon2.verify(REFERENCE_HASH, body.password);
                } catch {
                    // Verification failures are treated as invalid credentials.
                }
            }

            if (!user || !supportedHash || !matches || !user.ativo) {
                throw authError(401, 'INVALID_CREDENTIALS', 'Credenciais inválidas.');
            }

            const issuedAt = Math.floor(Date.now() / 1000);
            const expiresAt = new Date((issuedAt + authConfig.expiresIn) * 1000);

            const session = await databaseOperation(() => sessions.create({
                userId: user.id_utilizador,
                expiresAt
            }));

            let token;

            try {
                token = jwt.sign({ iat: issuedAt }, authConfig.secret, {
                    algorithm: authConfig.algorithm,
                    issuer: authConfig.issuer,
                    audience: authConfig.audience,
                    subject: String(user.id_utilizador),
                    jwtid: session.id_sessao,
                    expiresIn: authConfig.expiresIn
                });
            } catch {
                await databaseOperation(() => sessions.revokeById(session.id_sessao));
                throw authError(500, 'INTERNAL_ERROR', 'Erro interno.');
            }

            const {
                id_utilizador,
                nome,
                email: storedEmail,
                perfil
            } = user;

            return {
                token,
                tokenType: 'Bearer',
                expiresIn: authConfig.expiresIn,
                utilizador: {
                    id_utilizador,
                    nome,
                    email: storedEmail,
                    perfil
                }
            };
        },

        // O próprio utilizador altera a palavra-passe (por exemplo, após uma reposição).
        async changePassword({ userId, sessionId }, body) {
            const atual = body?.palavra_passe_atual;
            const nova = body?.nova_palavra_passe;

            if (typeof atual !== 'string' || !atual.length || typeof nova !== 'string'
                || nova.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(nova, 'utf8') > 1024) {
                throw authError(400, 'INVALID_INPUT',
                    `A nova palavra-passe tem de ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
            }

            if (atual === nova) {
                throw authError(400, 'SAME_PASSWORD', 'A nova palavra-passe tem de ser diferente da atual.');
            }

            const { rows } = await databaseOperation(() => pool.query(
                'SELECT palavra_passe FROM utilizador WHERE id_utilizador = $1',
                [userId]
            ));

            let matches = false;
            try {
                matches = Boolean(rows[0]) && await argon2.verify(rows[0].palavra_passe, atual);
            } catch {
                // Hash inválido: tratado como palavra-passe errada.
            }

            if (!matches) {
                // 400 e não 401: a sessão continua válida, só a palavra-passe atual está errada.
                throw authError(400, 'INVALID_CURRENT_PASSWORD', 'A palavra-passe atual está incorreta.');
            }

            const hash = await argon2.hash(nova);

            await databaseOperation(async () => {
                await pool.query(
                    'UPDATE utilizador SET palavra_passe = $1 WHERE id_utilizador = $2',
                    [hash, userId]
                );
                // Termina as outras sessões; a sessão atual continua ativa.
                await sessions.revokeAllForUser(userId, { except: sessionId });
            });
        }
    };
}

module.exports = { createAuthService };

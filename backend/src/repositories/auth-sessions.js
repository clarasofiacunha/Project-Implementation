const { randomUUID } = require('node:crypto');

function createAuthSessionsRepository(pool) {
    return {
        async create({ userId, expiresAt }) {
            const { rows } = await pool.query(`
                INSERT INTO auth_sessao (id_sessao, id_utilizador, expira_em)
                VALUES ($1, $2, $3)
                RETURNING id_sessao, id_utilizador, criada_em, expira_em, revogada_em
            `, [randomUUID(), userId, expiresAt]);
            return rows[0];
        },

        async findActiveById(sessionId) {
            const { rows } = await pool.query(`
                SELECT id_sessao, id_utilizador, criada_em, expira_em, revogada_em
                FROM auth_sessao
                WHERE id_sessao = $1 AND revogada_em IS NULL
                    AND expira_em > clock_timestamp()
            `, [sessionId]);
            return rows[0] ?? null;
        },

        async findActiveUserById(sessionId) {
            const { rows } = await pool.query(`
                SELECT u.id_utilizador, u.nome, u.email, u.perfil
                FROM auth_sessao s
                JOIN utilizador u ON u.id_utilizador = s.id_utilizador
                WHERE s.id_sessao = $1 AND s.revogada_em IS NULL
                    AND s.expira_em > clock_timestamp() AND u.ativo = true
            `, [sessionId]);
            return rows[0] ?? null;
        },

        async revokeById(sessionId) {
            const { rowCount } = await pool.query(`
                UPDATE auth_sessao SET revogada_em = clock_timestamp()
                WHERE id_sessao = $1 AND revogada_em IS NULL
                    AND expira_em > clock_timestamp()
            `, [sessionId]);
            return rowCount === 1;
        },

        // Revoga todas as sessões ativas de um utilizador (opcionalmente exceto uma).
        async revokeAllForUser(userId, { except = null } = {}) {
            const { rowCount } = await pool.query(`
                UPDATE auth_sessao SET revogada_em = clock_timestamp()
                WHERE id_utilizador = $1 AND revogada_em IS NULL
                    AND expira_em > clock_timestamp()
                    AND ($2::uuid IS NULL OR id_sessao <> $2::uuid)
            `, [userId, except]);
            return rowCount;
        }
    };
}

module.exports = { createAuthSessionsRepository };

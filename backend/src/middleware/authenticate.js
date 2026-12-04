const jwt = require('jsonwebtoken');
const { createAuthSessionsRepository } = require('../repositories/auth-sessions');

const unauthorized = { error: { code: 'UNAUTHORIZED', message: 'Autenticação inválida.' } };
const unavailable = { error: { code: 'DATABASE_UNAVAILABLE', message: 'Base de dados indisponível.' } };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createAuthenticate({ pool, authConfig }) {
    const sessions = createAuthSessionsRepository(pool);

    return async function authenticate(req, res, next) {
        const authorization = req.headers.authorization;
        if (typeof authorization !== 'string' || !/^Bearer [^\s]+$/.test(authorization)) {
            return res.status(401).json(unauthorized);
        }

        let claims;
        try {
            claims = jwt.verify(authorization.slice(7), authConfig.secret, {
                algorithms: [authConfig.algorithm],
                issuer: authConfig.issuer,
                audience: authConfig.audience
            });
        } catch {
            return res.status(401).json(unauthorized);
        }

        if (!claims || typeof claims !== 'object'
            || !Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp)
            || claims.iat < 0 || claims.iat > Math.floor(Date.now() / 1000)
            || claims.exp <= claims.iat
            || typeof claims.sub !== 'string' || !/^[1-9]\d*$/.test(claims.sub)
            || !Number.isSafeInteger(Number(claims.sub))
            || typeof claims.jti !== 'string' || !uuidPattern.test(claims.jti)) {
            return res.status(401).json(unauthorized);
        }

        let user;
        try {
            user = await sessions.findActiveUserById(claims.jti);
        } catch {
            return res.status(503).json(unavailable);
        }
        if (!user || String(user.id_utilizador) !== claims.sub) {
            return res.status(401).json(unauthorized);
        }

        req.auth = { sessionId: claims.jti, user };
        next();
    };
}

module.exports = { createAuthenticate };

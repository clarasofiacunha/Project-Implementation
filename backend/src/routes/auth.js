const express = require('express');
const { createAuthService } = require('../services/auth');
const { createAuthenticate } = require('../middleware/authenticate');
const { createAuthSessionsRepository } = require('../repositories/auth-sessions');
const { createLoginRateLimit } = require('../middleware/login-rate-limit');

function createAuthRouter(options) {
    const router = express.Router();
    const auth = createAuthService(options);
    const authenticate = createAuthenticate(options);
    const sessions = createAuthSessionsRepository(options.pool);
    const limitLogin = createLoginRateLimit(options.loginRateLimit);
    
    router.use((_req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
    });
    router.post('/login', limitLogin, express.json({ limit: '16kb' }), async (req, res) => {
        res.json(await auth.login(req.body));
    });
    router.post('/logout', authenticate, async (req, res) => {
        let revoked;
        try {
            revoked = await sessions.revokeById(req.auth.sessionId);
        } catch {
            return res.status(503).json({ error: {
                code: 'DATABASE_UNAVAILABLE', message: 'Base de dados indisponível.'
            } });
        }
        if (!revoked) {
            return res.status(401).json({ error: {
                code: 'UNAUTHORIZED', message: 'Autenticação inválida.'
            } });
        }
        res.sendStatus(204);
    });
    router.post('/alterar-palavra-passe', authenticate, express.json({ limit: '16kb' }), async (req, res) => {
        await auth.changePassword({
            userId: req.auth.user.id_utilizador,
            sessionId: req.auth.sessionId
        }, req.body);
        res.json({ message: 'Palavra-passe alterada com sucesso.' });
    });
    router.use((error, _req, res, _next) => {
        if (['entity.parse.failed', 'entity.too.large', 'charset.unsupported', 'encoding.unsupported'].includes(error.type)) {
            return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'JSON inválido ou limites excedidos.' } });
        }
        const status = [400, 401, 503].includes(error.status) ? error.status : 500;
        res.status(status).json({ error: {
            code: status === 500 ? 'INTERNAL_ERROR' : error.code,
            message: status === 500 ? 'Erro interno.' : error.message
        } });
    });
    return router;
}

module.exports = { createAuthRouter };

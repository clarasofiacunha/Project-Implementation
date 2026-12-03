const express = require('express');
const { createAuthService } = require('../services/auth');

function createAuthRouter(options) {
    const router = express.Router();
    const auth = createAuthService(options);

    router.use((_req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
    });
    router.use(express.json({ limit: '16kb' }));
    router.post('/login', async (req, res) => {
        res.json(await auth.login(req.body));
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


const express = require('express');
const cors = require('cors');
const { createAuthRouter } = require('./routes/auth');
const criarRouterPedidos = require('./routes/pedidos');
const { createSoftwareRouter } = require('./routes/software');
const criarRouterUtilizadores = require('./routes/utilizadores');
const criarRouterAgendamentos = require('./routes/agendamentos');

function createApp({ pool, authConfig, loginRateLimit }) {
    const app = express();
    app.locals.authConfig = authConfig;

    app.use(cors());

    // O router de autenticação tem o seu próprio parser JSON
    // e tratamento de erros.
    app.use('/auth', createAuthRouter({ pool, authConfig, loginRateLimit }));

    // Parser para as restantes rotas da aplicação.
    app.use(express.json());

    app.use('/api/pedidos', criarRouterPedidos({ pool, authConfig }));
    app.use('/software', createSoftwareRouter({ pool, authConfig }));
    app.use('/api/utilizadores', criarRouterUtilizadores({ pool, authConfig }));
    app.use('/api/agendamentos', criarRouterAgendamentos({ pool, authConfig }));

    app.get('/health/db', async (_req, res) => {
        try {
            await pool.query('SELECT 1');
            res.json({ status: 'success', database: 'connected' });
        } catch {
            console.error('PostgreSQL health check failed');
            res.status(503).json({ status: 'error', database: 'unavailable' });
        }
    });

    app.get('/', (_req, res) => {
        res.json({
            status: 'success',
            message: 'API Node.js funcionando corretamente!'
        });
    });

    return app;
}

module.exports = { createApp };

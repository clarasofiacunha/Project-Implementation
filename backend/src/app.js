const express = require('express');
const cors = require('cors');
const { createAuthRouter } = require('./routes/auth');
const criarRouterPedidos = require('./routes/pedidos');

function createApp({ pool, authConfig, loginRateLimit }) {
    const app = express();
    app.locals.authConfig = authConfig;

    app.use(cors());

    app.use('/auth', createAuthRouter({ pool, authConfig, loginRateLimit }));
    app.use('/api/pedidos', criarRouterPedidos({ pool, authConfig }));

    app.use(express.json());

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

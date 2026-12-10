const { Pool } = require('pg');
const path = require('node:path');
require('dotenv').config({
   path: path.resolve(__dirname, '../.env')
});

const { createApp } = require('./app');
const { loadAuthConfig } = require('./config/auth');
const criarRouterUtilizadores = require('./routes/utilizadores');
const criarRouterPedidos = require('./routes/pedidos');

function startServer() {
    
    const authConfig = loadAuthConfig();

    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL não está definida.');
    }

    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const app = createApp({ pool, authConfig });

    app.use('/api/utilizadores', criarRouterUtilizadores({ pool, authConfig }));
    app.use('/api/pedidos', criarRouterPedidos({ pool, authConfig }));


    const port = process.env.PORT || 3000;

    return app.listen(port, () => {
        console.log(`API em http://localhost:${port}`);
    });
}

if (require.main === module) {
    try {
        startServer();
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = { startServer };

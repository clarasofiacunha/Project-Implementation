const { Pool } = require('pg');
require('dotenv').config();
const { createApp } = require('./app');
const { loadAuthConfig } = require('./config/auth');
const criarRouterPedidos = require('./routes/pedidos');

function startServer() {
    // Validate before allocating database connections or opening a port.
    const authConfig = loadAuthConfig();
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const app = createApp({ pool, authConfig });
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

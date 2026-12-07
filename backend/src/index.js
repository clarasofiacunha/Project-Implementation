const { Pool } = require('pg');
const path = require('node:path');
require('dotenv').config({
    path: path.resolve(__dirname, '../../.env')
});

const { createApp } = require('./app');
const { loadAuthConfig } = require('./config/auth');

function startServer() {
    // Validate before allocating database connections or opening a port.
    const authConfig = loadAuthConfig();
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const app = createApp({ pool, authConfig });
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

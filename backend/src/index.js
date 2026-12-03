const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.use(cors());
app.use(express.json());

app.get('/health/db', async (_req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'success', database: 'connected' });
    } catch (error) {
        console.error('PostgreSQL health check failed:', error);
        res.status(503).json({ status: 'error', database: 'unavailable' });
    }
});

// Rota principal
app.get('/', (req, res) => {
    res.json({
        status: 'success',
        message: 'API Node.js funcionando corretamente!'
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`API em http://localhost:${PORT}`);
});
const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');

function createSoftwareRouter({ pool, authConfig }) {
    const router = express.Router();

    router.get('/', createAuthenticate({ pool, authConfig }), async (_req, res) => {
        try {
            const { rows } = await pool.query(`
                SELECT id_software, nome, versao
                FROM software
                ORDER BY nome ASC, id_software ASC
            `);

            return res.status(200).json({ software: rows });
        } catch {
            return res.status(503).json({
                error: {
                    code: 'DATABASE_UNAVAILABLE',
                    message: 'Base de dados indisponível.'
                }
            });
        }
    });

    return router;
}

module.exports = { createSoftwareRouter };

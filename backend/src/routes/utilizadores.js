const express = require('express');
const argon2 = require('argon2');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');

function criarRouterUtilizadores({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // 1. CRIAR UTILIZADOR (POST)
    router.post('/', 
        autenticar, 
        exigirPerfil('administrador'), 
        async (req, res) => {
            const { nome, email, palavra_passe, perfil } = req.body;
            const cargo = req.body.cargo || 'por definir';

            // Validação básica
            if (!nome || !email || !palavra_passe || !perfil) {
                return res.status(400).json({ error: 'Campos obrigatorios em falta.' });
            }

            try {
                // Verificar se o email já existe
                const emailExistente = await pool.query('SELECT id_utilizador FROM utilizador WHERE email = $1', [email]);
                if (emailExistente.rows.length > 0) {
                    return res.status(409).json({ error: 'Email já registado.' });
                }

                // Gerar hash da palavra-passe (argon2, compatível com o login)
                const hash = await argon2.hash(palavra_passe);

                // Inserir na base de dados (inclui cargo)
                const resultado = await pool.query(
                    'INSERT INTO utilizador (nome, email, palavra_passe, cargo, perfil, ativo) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_utilizador, nome, email, cargo, perfil, ativo',
                    [nome, email, hash, cargo, perfil, true]
                );

                res.status(201).json(resultado.rows[0]);
            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: 'Erro ao criar utilizador.' });
            }
        }
    );

    // 2. LISTAR UTILIZADORES (GET)
    router.get('/', 
        autenticar, 
        exigirPerfil('administrador'), 
        async (req, res) => {
            try {
                // Buscar apenas os dados necessários
                const resultado = await pool.query('SELECT id_utilizador, nome, email, cargo, perfil, ativo FROM utilizador ORDER BY id_utilizador');
                res.json(resultado.rows);
            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: 'Erro ao listar utilizadores.' });
            }
        }
    );

    // 3. ATIVAR/DESATIVAR UTILIZADOR (PATCH)
    router.patch('/:id/estado',
        autenticar,
        exigirPerfil('administrador'),
        async (req, res) => {
            const id = req.params.id;
            const { ativo } = req.body;

            if (typeof ativo !== 'boolean') {
                return res.status(400).json({ error: 'O campo ativo tem de ser true ou false.' });
            }

            try {
                const resultado = await pool.query(
                    'UPDATE utilizador SET ativo = $1 WHERE id_utilizador = $2 RETURNING id_utilizador, nome, email, perfil, ativo',
                    [ativo, id]
                );

                if (resultado.rows.length === 0) {
                    return res.status(404).json({ error: 'Utilizador nao encontrado.' });
                }

                res.json(resultado.rows[0]);
            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: 'Erro ao atualizar estado.' });
            }
        }
    );

    // 4. REPOR PALAVRA-PASSE (PATCH)
    router.patch('/:id/palavra-passe',
        autenticar,
        exigirPerfil('administrador'),
        async (req, res) => {
            const id = req.params.id;
            const { nova_palavra_passe } = req.body;

            // Requisito minimo de seguranca
            if (!nova_palavra_passe || nova_palavra_passe.length < 8) {
                return res.status(400).json({ error: 'A nova palavra-passe tem de ter pelo menos 8 caracteres.' });
            }

            try {
                const hash = await argon2.hash(nova_palavra_passe);

                const resultado = await pool.query(
                    'UPDATE utilizador SET palavra_passe = $1 WHERE id_utilizador = $2 RETURNING id_utilizador, nome, email',
                    [hash, id]
                );

                if (resultado.rows.length === 0) {
                    return res.status(404).json({ error: 'Utilizador nao encontrado.' });
                }

                res.json({ message: 'Palavra-passe reposta com sucesso.', utilizador: resultado.rows[0] });
            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: 'Erro ao repor palavra-passe.' });
            }
        }
    );

    return router;
}

module.exports = criarRouterUtilizadores;
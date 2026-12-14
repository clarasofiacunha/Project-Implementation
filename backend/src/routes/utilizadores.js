const express = require('express');
const argon2 = require('argon2');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const { createAuthSessionsRepository } = require('../repositories/auth-sessions');
const { idValido } = require('../utils/ids');

function criarRouterUtilizadores({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const sessoes = createAuthSessionsRepository(pool);
    const exigirPerfil = criarExigirPerfil();

    // 1. CRIAR UTILIZADOR (POST)
    router.post('/', 
        autenticar, 
        exigirPerfil('administrador'), 
        async (req, res) => {
            const { nome, email, palavra_passe, perfil } = req.body ?? {};
            const cargo = req.body?.cargo || 'por definir';

            // Validação dos dados recebidos
            if (
                typeof nome !== 'string' || !nome.trim() ||
                typeof email !== 'string' ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
                typeof palavra_passe !== 'string' ||
                palavra_passe.length < 8 ||
                !['colaborador', 'tecnico', 'administrador'].includes(perfil)
            ) {
                return res.status(400).json({
                    error: { code: 'INVALID_INPUT', message: 'Dados inválidos. Verifica nome, email, palavra-passe e perfil.' }
                });
            }

            try {
                // Verificar se o email já existe
                const emailExistente = await pool.query('SELECT id_utilizador FROM utilizador WHERE lower(email) = lower($1)', [email]);
                if (emailExistente.rows.length > 0) {
                    return res.status(409).json({ error: { code: 'EMAIL_ALREADY_EXISTS', message: 'Email já registado.' } });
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
                res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro ao criar utilizador.' } });
            }
        }
    );
    
    // 2. LISTAR UTILIZADORES (GET)
    router.get('/',
        autenticar,
        exigirPerfil('administrador'),
        async (req, res) => {
            const { perfil, ativo } = req.query;

            try {
                const condicoes = [];
                const valores = [];

                if (perfil) {
                    if (!['colaborador', 'tecnico', 'administrador'].includes(perfil)) {
                        return res.status(400).json({
                            error: { code: 'INVALID_INPUT', message: 'O filtro perfil é inválido.' }
                        });
                    }

                    valores.push(perfil);
                    condicoes.push(`perfil = $${valores.length}`);
                }

                if (ativo !== undefined) {
                    if (ativo !== 'true' && ativo !== 'false') {
                        return res.status(400).json({
                            error: { code: 'INVALID_INPUT', message: 'O filtro ativo deve ser true ou false.' }
                        });
                    }

                    valores.push(ativo === 'true');
                    condicoes.push(`ativo = $${valores.length}`);
                }

                const where = condicoes.length
                    ? `WHERE ${condicoes.join(' AND ')}`
                    : '';

                const resultado = await pool.query(
                    `SELECT id_utilizador, nome, email, cargo, perfil, ativo
                    FROM utilizador
                    ${where}
                    ORDER BY id_utilizador`,
                    valores
                );

                res.json(resultado.rows);
            } catch (erro) {
                console.error(erro);
                res.status(500).json({
                    error: { code: 'INTERNAL_ERROR', message: 'Erro ao listar utilizadores.' }
                });
            }
        }
    );

    // 3. EDITAR UTILIZADOR (PATCH)
    router.patch('/:id',
        autenticar,
        exigirPerfil('administrador'),
        async (req, res) => {
            const id = req.params.id;
            const { nome, email, cargo, perfil } = req.body ?? {};

            if (!idValido(id)) {
                return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Identificador inválido.' } });
            }

            if (
                typeof nome !== 'string' || !nome.trim() || nome.trim().length > 150 ||
                typeof email !== 'string' || email.trim().length > 255 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
                typeof cargo !== 'string' || cargo.trim().length > 100 ||
                !['colaborador', 'tecnico', 'administrador'].includes(perfil)
            ) {
                return res.status(400).json({
                    error: { code: 'INVALID_INPUT', message: 'Dados inválidos. Verifica nome, email, cargo e perfil.' }
                });
            }

            if (
                Number(id) === Number(req.auth.user.id_utilizador) &&
                perfil !== 'administrador'
            ) {
                return res.status(409).json({
                    error: { code: 'CANNOT_REMOVE_OWN_ADMIN', message: 'Não é possível remover o perfil de administrador da própria conta.' }
                });
            }

            const nomeNormalizado = nome.trim();
            const emailNormalizado = email.trim().toLowerCase();
            const cargoNormalizado = cargo.trim() || 'por definir';

            try {
                const emailExistente = await pool.query(
                    'SELECT id_utilizador FROM utilizador WHERE lower(email) = lower($1) AND id_utilizador <> $2',
                    [emailNormalizado, id]
                );

                if (emailExistente.rows.length > 0) {
                    return res.status(409).json({ error: { code: 'EMAIL_ALREADY_EXISTS', message: 'Email já registado.' } });
                }

                const resultado = await pool.query(
                    `UPDATE utilizador
                    SET nome = $1, email = $2, cargo = $3, perfil = $4
                    WHERE id_utilizador = $5
                    RETURNING id_utilizador, nome, email, cargo, perfil, ativo`,
                    [nomeNormalizado, emailNormalizado, cargoNormalizado, perfil, id]
                );

                if (resultado.rows.length === 0) {
                    return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'Utilizador não encontrado.' } });
                }

                return res.json(resultado.rows[0]);
            } catch (erro) {
                console.error(erro);
                return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro ao atualizar utilizador.' } });
            }
        }
    );


    // 4. ATIVAR/DESATIVAR UTILIZADOR (PATCH)
    router.patch('/:id/estado',
        autenticar,
        exigirPerfil('administrador'),
        async (req, res) => {
            const id = req.params.id;
            const { ativo } = req.body ?? {};

            if (!idValido(id)) {
                return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Identificador inválido.' } });
            }

            if (typeof ativo !== 'boolean') {
                return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'O campo ativo tem de ser true ou false.' } });
            }

            // Um administrador não pode desativar a própria conta (ficaria sem acesso).
            if (!ativo && Number(id) === Number(req.auth.user.id_utilizador)) {
                return res.status(409).json({ error: { code: 'CANNOT_DEACTIVATE_OWN_ACCOUNT', message: 'Não é possível desativar a própria conta.' } });
            }

            try {
                const resultado = await pool.query(
                    'UPDATE utilizador SET ativo = $1 WHERE id_utilizador = $2 RETURNING id_utilizador, nome, email, perfil, ativo',
                    [ativo, id]
                );

                if (resultado.rows.length === 0) {
                    return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'Utilizador não encontrado.' } });
                }

                res.json(resultado.rows[0]);
            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro ao atualizar estado.' } });
            }
        }
    );

    // 5. REPOR PALAVRA-PASSE (PATCH)
    router.patch('/:id/palavra-passe',
        autenticar,
        exigirPerfil('administrador'),
        async (req, res) => {
            const id = req.params.id;
            const { nova_palavra_passe } = req.body ?? {};

            if (!idValido(id)) {
                return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Identificador inválido.' } });
            }

            // Requisito minimo de seguranca
            if (typeof nova_palavra_passe !== 'string' || nova_palavra_passe.length < 8) {
                return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'A nova palavra-passe tem de ter pelo menos 8 caracteres.' } });
            }

            try {
                const hash = await argon2.hash(nova_palavra_passe);

                const resultado = await pool.query(
                    'UPDATE utilizador SET palavra_passe = $1 WHERE id_utilizador = $2 RETURNING id_utilizador, nome, email',
                    [hash, id]
                );

                if (resultado.rows.length === 0) {
                    return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'Utilizador não encontrado.' } });
                }

                // As sessões abertas com a palavra-passe antiga deixam de ser válidas.
                await sessoes.revokeAllForUser(Number(id));

                res.json({ message: 'Palavra-passe reposta com sucesso.', utilizador: resultado.rows[0] });
            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro ao repor palavra-passe.' } });
            }
        }
    );

    return router;
}

module.exports = criarRouterUtilizadores;

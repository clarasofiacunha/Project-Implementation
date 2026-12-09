const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const { criarPedidoSchema } = require('../schemas/pedidos');

function criarRouterPedidos({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // Rota que qualquer utilizador autenticado pode ver.
    router.get('/meus-pedidos', autenticar, (req, res) => {
        res.json({
            mensagem: 'Lista dos meus pedidos',
            utilizador: req.auth.user
        });
    });

    // Rota exclusiva para Administradores e Técnicos.
    router.get(
        '/todos-pedidos',
        autenticar,
        exigirPerfil('administrador', 'tecnico'),
        (req, res) => {
            res.json({ mensagem: 'Lista de todos os pedidos' });
        }
    );

    // Criar pedido: apenas Colaboradores autenticados.
    router.post(
        '/',
        autenticar,
        exigirPerfil('colaborador'),
        async (req, res) => {
            const resultado = criarPedidoSchema.safeParse(req.body);

            if (!resultado.success) {
                return res.status(400).json({
                    error: {
                        code: 'INVALID_INPUT',
                        message: 'Os dados enviados são inválidos.',
                        campos: resultado.error.issues.map(issue => ({
                            campo: issue.path.join('.') || 'body',
                            mensagem: issue.message
                        }))
                    }
                });
            }

            const { idSoftware, tipo, urgencia } = resultado.data;
            const idColaborador = req.auth.user.id_utilizador;

            try {
                const { rows } = await pool.query(
                    `INSERT INTO pedido (
                        id_colaborador,
                        id_software,
                        tipo,
                        urgencia
                    )
                    VALUES ($1, $2, $3, $4)
                    RETURNING
                        id_pedido,
                        id_colaborador,
                        id_tecnico,
                        id_software,
                        tipo,
                        urgencia,
                        estado,
                        data_criacao_pedido`,
                    [idColaborador, idSoftware, tipo, urgencia]
                );

                return res.status(201).json({
                    mensagem: 'Pedido criado com sucesso.',
                    pedido: rows[0]
                });
            } catch (error) {
                if (
                    error.code === '23503' &&
                    error.constraint === 'pedido_id_software_fkey'
                ) {
                    return res.status(400).json({
                        error: {
                            code: 'INVALID_SOFTWARE',
                            message: 'O software indicado não existe.'
                        }
                    });
                }

                console.error('Erro ao criar pedido:', error.message);

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao criar o pedido.'
                    }
                });
            }
        }
    );

    return router;
}

module.exports = criarRouterPedidos;

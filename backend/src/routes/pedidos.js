const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const {
    atualizarEstadoPedidoSchema,
    criarPedidoSchema
} = require('../schemas/pedidos');
const { validarTransicaoPedido } = require('../services/maquinaEstadosPedidos');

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

    router.patch(
        '/:id/estado',
        autenticar,
        exigirPerfil('administrador', 'tecnico'),
        async (req, res) => {
            const idPedido = Number(req.params.id);
            const resultado = atualizarEstadoPedidoSchema.safeParse(req.body);

            if (
                !Number.isSafeInteger(idPedido) ||
                idPedido <= 0 ||
                !resultado.success
            ) {
                return res.status(400).json({
                    error: {
                        code: 'INVALID_INPUT',
                        message: 'Os dados enviados são inválidos.',
                        ...(resultado.success
                            ? {}
                            : {
                                campos: resultado.error.issues.map(issue => ({
                                    campo: issue.path.join('.') || 'body',
                                    mensagem: issue.message
                                }))
                            })
                    }
                });
            }

            const { estado, motivoRecusa } = resultado.data;
            let client;
            let ownsClient = false;
            let transactionStarted = false;

            try {
                if (typeof pool.connect === 'function') {
                    client = await pool.connect();
                    ownsClient = true;
                } else {
                    client = pool;
                }

                await client.query('BEGIN');
                transactionStarted = true;

                const { rows } = await client.query(
                    `SELECT estado
                    FROM pedido
                    WHERE id_pedido = $1
                    FOR UPDATE`,
                    [idPedido]
                );

                if (rows.length === 0) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(404).json({
                        error: {
                            code: 'PEDIDO_NOT_FOUND',
                            message: 'O pedido indicado não existe.'
                        }
                    });
                }

                const validacao = validarTransicaoPedido(
                    rows[0].estado,
                    estado,
                    { motivoRecusa }
                );

                if (!validacao.valida) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    const status = validacao.erro.code === 'MOTIVO_RECUSA_REQUIRED'
                        ? 400
                        : 409;

                    return res.status(status).json({ error: validacao.erro });
                }

                const { alteracoes } = validacao;
                const parametros = [
                    alteracoes.estado,
                    alteracoes.motivo_recusa,
                    idPedido
                ];
                const dataConclusaoSQL = alteracoes.data_conclusao === undefined
                    ? ''
                    : ', data_conclusao = $4';

                if (alteracoes.data_conclusao !== undefined) {
                    parametros.push(alteracoes.data_conclusao);
                }

                const atualizacao = await client.query(
                    `UPDATE pedido
                    SET estado = $1,
                        motivo_recusa = $2${dataConclusaoSQL}
                    WHERE id_pedido = $3
                    RETURNING id_pedido, estado, motivo_recusa, data_conclusao`,
                    parametros
                );

                await client.query('COMMIT');
                transactionStarted = false;

                return res.json({
                    mensagem: 'Estado do pedido atualizado com sucesso.',
                    pedido: atualizacao.rows[0]
                });
            } catch (error) {
                if (transactionStarted) {
                    try {
                        await client.query('ROLLBACK');
                    } catch (rollbackError) {
                        console.error(
                            'Erro ao reverter a atualização do estado do pedido:',
                            rollbackError.message
                        );
                    }
                }

                console.error('Erro ao atualizar estado do pedido:', error.message);

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao atualizar o pedido.'
                    }
                });
            } finally {
                if (ownsClient && typeof client.release === 'function') {
                    client.release();
                }
            }
        }
    );

    return router;
}

module.exports = criarRouterPedidos;

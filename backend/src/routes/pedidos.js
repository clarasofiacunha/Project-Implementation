const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const {
    atualizarEstadoPedidoSchema,
    criarPedidoSchema,
    recusarPedidoSchema
} = require('../schemas/pedidos');
const { validarTransicaoPedido } = require('../services/maquinaEstadosPedidos');
const { obterPedidoAtivo } = require('../services/pedidos');

const estadosValidos = [
    'pendente',
    'em_analise',
    'em_execucao',
    'concluido',
    'cancelado',
    'recusado'
];

const parametrosPermitidos = new Set([
    'estado',
    'urgencia',
    'software_id',
    'ordenar_por',
    'direcao'
]);

function validarParametros(query) {
    for (const parametro of Object.keys(query)) {
        if (!parametrosPermitidos.has(parametro)) {
            return `Parâmetro não permitido: ${parametro}.`;
        }
    }

    if (
        query.estado !== undefined &&
        (typeof query.estado !== 'string' || !estadosValidos.includes(query.estado))
    ) {
        return 'O parâmetro estado é inválido.';
    }

    if (
        query.urgencia !== undefined &&
        (typeof query.urgencia !== 'string' || !/^[1-5]$/.test(query.urgencia))
    ) {
        return 'O parâmetro urgencia deve ser um número entre 1 e 5.';
    }

    if (
        query.software_id !== undefined &&
        (
            typeof query.software_id !== 'string' ||
            !/^[1-9]\d*$/.test(query.software_id) ||
            !Number.isSafeInteger(Number(query.software_id))
        )
    ) {
        return 'O parâmetro software_id deve ser um número inteiro positivo.';
    }

    if (
        query.ordenar_por !== undefined &&
        !['urgencia', 'data_criacao'].includes(query.ordenar_por)
    ) {
        return 'O parâmetro ordenar_por deve ser urgencia ou data_criacao.';
    }

    if (
        query.direcao !== undefined &&
        !['asc', 'desc'].includes(query.direcao)
    ) {
        return 'O parâmetro direcao deve ser asc ou desc.';
    }

    return null;
}

// Obtém uma ligação exclusiva quando recebe um pg.Pool.
// Se receber um pg.Client ou PoolClient, utiliza a ligação existente.
async function obterLigacao(pool) {
    if (
        typeof pool.connect === 'function' &&
        typeof pool.totalCount === 'number'
    ) {
        return {
            client: await pool.connect(),
            ownsClient: true
        };
    }

    return {
        client: pool,
        ownsClient: false
    };
}

function criarRouterPedidos({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // Listagem de pedidos.
    router.get('/', autenticar, async (req, res) => {
        const erroValidacao = validarParametros(req.query);

        if (erroValidacao) {
            return res.status(400).json({
                error: {
                    code: 'INVALID_QUERY',
                    message: erroValidacao
                }
            });
        }

        const utilizador = req.auth.user;
        const { perfil, id_utilizador } = utilizador;

        const valores = [];
        const condicoes = [];

        function adicionarCondicao(condicao, valor) {
            valores.push(valor);
            condicoes.push(condicao.replace('?', `$${valores.length}`));
        }

        if (perfil === 'colaborador') {
            adicionarCondicao('p.id_colaborador = ?', id_utilizador);
        } else if (!['tecnico', 'administrador'].includes(perfil)) {
            return res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Sem permissões para aceder a este recurso.'
                }
            });
        }

        if (req.query.estado !== undefined) {
            adicionarCondicao('p.estado = ?', req.query.estado);
        }

        if (req.query.urgencia !== undefined) {
            adicionarCondicao('p.urgencia = ?', Number(req.query.urgencia));
        }

        if (req.query.software_id !== undefined) {
            adicionarCondicao('p.id_software = ?', Number(req.query.software_id));
        }

        const where = condicoes.length > 0
            ? `WHERE ${condicoes.join(' AND ')}`
            : '';

        const direcao = req.query.direcao || 'desc';

        const ordenacao = req.query.ordenar_por === 'data_criacao'
            ? `p.data_criacao_pedido ${direcao.toUpperCase()}, p.urgencia DESC`
            : `p.urgencia ${direcao.toUpperCase()}, p.data_criacao_pedido DESC`;

        try {
            const { rows } = await pool.query(`
                SELECT
                    p.id_pedido,
                    p.id_colaborador,
                    colaborador.nome AS nome_colaborador,
                    p.id_tecnico,
                    tecnico.nome AS nome_tecnico,
                    p.id_software,
                    software.nome AS nome_software,
                    software.versao AS versao_software,
                    p.tipo,
                    p.urgencia,
                    p.estado,
                    p.data_criacao_pedido
                FROM pedido p
                INNER JOIN utilizador colaborador
                    ON colaborador.id_utilizador = p.id_colaborador
                LEFT JOIN utilizador tecnico
                    ON tecnico.id_utilizador = p.id_tecnico
                INNER JOIN software
                    ON software.id_software = p.id_software
                ${where}
                ORDER BY ${ordenacao}
            `, valores);

            return res.status(200).json({ pedidos: rows });
        } catch (error) {
            console.error('Erro ao consultar pedidos:', error.message);

            return res.status(503).json({
                error: {
                    code: 'DATABASE_UNAVAILABLE',
                    message: 'Não foi possível consultar os pedidos.'
                }
            });
        }
    });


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

    
    // Consultar detalhe de um pedido.
    router.get('/:id', autenticar, async (req, res) => {
        const { id } = req.params;
        const idPedido = Number(id);

        if (
            !/^[1-9]\d*$/.test(id) ||
            !Number.isSafeInteger(idPedido)
        ) {
            return res.status(400).json({
                error: {
                    code: 'INVALID_ID',
                    message: 'O identificador do pedido é inválido.'
                }
            });
        }

        const { perfil, id_utilizador } = req.auth.user;

        if (!['colaborador', 'tecnico', 'administrador'].includes(perfil)) {
            return res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Sem permissões para aceder a este recurso.'
                }
            });
        }

        try {
            const { rows } = await pool.query(`
                SELECT
                    p.id_pedido,
                    p.id_colaborador,
                    colaborador.nome AS nome_colaborador,
                    p.id_tecnico,
                    tecnico.nome AS nome_tecnico,
                    p.id_software,
                    software.nome AS nome_software,
                    software.versao AS versao_software,
                    p.tipo,
                    p.urgencia,
                    p.estado,
                    p.data_criacao_pedido
                FROM pedido p
                INNER JOIN utilizador colaborador
                    ON colaborador.id_utilizador = p.id_colaborador
                LEFT JOIN utilizador tecnico
                    ON tecnico.id_utilizador = p.id_tecnico
                INNER JOIN software
                    ON software.id_software = p.id_software
                WHERE p.id_pedido = $1
                  AND ($2::boolean OR p.id_colaborador = $3)
            `, [
                idPedido,
                perfil !== 'colaborador',
                id_utilizador
            ]);

            if (rows.length === 0) {
                return res.status(404).json({
                    error: {
                        code: 'PEDIDO_NOT_FOUND',
                        message: 'O pedido indicado não existe.'
                    }
                });
            }

            return res.status(200).json({
                pedido: rows[0]
            });
        } catch (error) {
            console.error('Erro ao consultar pedido:', error.message);

            return res.status(503).json({
                error: {
                    code: 'DATABASE_UNAVAILABLE',
                    message: 'Não foi possível consultar o pedido.'
                }
            });
        }
    });


    router.get('/:id/agendamentos', autenticar, async (req, res) => {
        const idPedido = Number(req.params.id);

        if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(idPedido)) {
            return res.status(400).json({
                error: { code: 'INVALID_ID', message: 'O identificador do pedido é inválido.' }
            });
        }

        const { perfil, id_utilizador } = req.auth.user;

        if (!['colaborador', 'tecnico', 'administrador'].includes(perfil)) {
            return res.status(403).json({
                error: { code: 'FORBIDDEN', message: 'Sem permissões para aceder a este recurso.' }
            });
        }

        try {
            const { rows } = await pool.query(`
                SELECT a.id_agendamento, a.tipo, a.data_hora, a.local, a.estado,
                       responsavel.nome AS nome_responsavel
                FROM pedido p
                LEFT JOIN agendamento a ON a.id_pedido = p.id_pedido
                LEFT JOIN utilizador responsavel ON responsavel.id_utilizador = a.id_responsavel
                WHERE p.id_pedido = $1 AND ($2::boolean OR p.id_colaborador = $3)
                ORDER BY a.data_hora ASC NULLS LAST, a.id_agendamento ASC
            `, [idPedido, perfil !== 'colaborador', id_utilizador]);

            if (rows.length === 0) {
                return res.status(404).json({
                    error: { code: 'PEDIDO_NOT_FOUND', message: 'O pedido indicado não existe.' }
                });
            }

            return res.status(200).json({
                agendamentos: rows.filter(row => row.id_agendamento !== null)
            });
        } catch (error) {
            console.error('Erro ao consultar agendamentos:', error.message);
            return res.status(503).json({
                error: { code: 'DATABASE_UNAVAILABLE', message: 'Não foi possível consultar os agendamentos.' }
            });
        }
    });

    router.get('/:id/intervencoes', autenticar, async (req, res) => {
        const idPedido = Number(req.params.id);

        if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(idPedido)) {
            return res.status(400).json({
                error: { code: 'INVALID_ID', message: 'O identificador do pedido é inválido.' }
            });
        }

        const { perfil, id_utilizador } = req.auth.user;

        if (!['colaborador', 'tecnico', 'administrador'].includes(perfil)) {
            return res.status(403).json({
                error: { code: 'FORBIDDEN', message: 'Sem permissões para aceder a este recurso.' }
            });
        }

        try {
            const { rows } = await pool.query(`
                SELECT i.id_intervencao, i.data_hora, i.descricao
                FROM pedido p
                LEFT JOIN intervencao i ON i.id_pedido = p.id_pedido
                WHERE p.id_pedido = $1 AND ($2::boolean OR p.id_colaborador = $3)
                ORDER BY i.data_hora DESC NULLS LAST, i.id_intervencao DESC
            `, [idPedido, perfil !== 'colaborador', id_utilizador]);

            if (rows.length === 0) {
                return res.status(404).json({
                    error: { code: 'PEDIDO_NOT_FOUND', message: 'O pedido indicado não existe.' }
                });
            }

            return res.status(200).json({
                intervencoes: rows.filter(row => row.id_intervencao !== null)
            });
        } catch (error) {
            console.error('Erro ao consultar intervenções:', error.message);
            return res.status(503).json({
                error: { code: 'DATABASE_UNAVAILABLE', message: 'Não foi possível consultar as intervenções.' }
            });
        }
    });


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

            const {
                idSoftware,
                tipo,
                urgencia,
                confirmar = false
            } = resultado.data;

            // O colaborador é sempre obtido da autenticação.
            const idColaborador = req.auth.user.id_utilizador;

            let client;
            let ownsClient = false;
            let transactionStarted = false;

            try {
                const ligacao = await obterLigacao(pool);
                client = ligacao.client;
                ownsClient = ligacao.ownsClient;

                await client.query('BEGIN');
                transactionStarted = true;

                // Bloqueia o registo do colaborador para evitar
                // que pedidos concorrentes passem pela mesma verificação.
                const utilizador = await client.query(
                    `
                    SELECT id_utilizador
                    FROM utilizador
                    WHERE id_utilizador = $1
                    FOR UPDATE
                    `,
                    [idColaborador]
                );

                if (utilizador.rows.length === 0) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(401).json({
                        error: {
                            code: 'UNAUTHORIZED',
                            message: 'Autenticação inválida.'
                        }
                    });
                }

                // Só permite ignorar a verificação de duplicados
                // quando confirmar é explicitamente true.
                if (confirmar !== true) {
                    const pedidoAtivo = await obterPedidoAtivo(
                        client,
                        idColaborador,
                        idSoftware
                    );

                    if (pedidoAtivo) {
                        await client.query('ROLLBACK');
                        transactionStarted = false;

                        return res.status(409).json({
                            error: {
                                code: 'ACTIVE_REQUEST_EXISTS',
                                message: 'Já existe um pedido ativo para este software.'
                            },
                            pedido: {
                                id_pedido: pedidoAtivo.id_pedido,
                                estado: pedidoAtivo.estado
                            }
                        });
                    }
                }

                const { rows } = await client.query(
                    `
                    INSERT INTO pedido (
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
                        data_criacao_pedido
                    `,
                    [
                        idColaborador,
                        idSoftware,
                        tipo,
                        urgencia
                    ]
                );

                await client.query('COMMIT');
                transactionStarted = false;

                return res.status(201).json({
                    mensagem: 'Pedido criado com sucesso.',
                    pedido: rows[0]
                });
            } catch (error) {
                if (transactionStarted && client) {
                    try {
                        await client.query('ROLLBACK');
                    } catch (rollbackError) {
                        console.error(
                            'Erro ao reverter a criação do pedido:',
                            rollbackError.message
                        );
                    }
                }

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
            } finally {
                if (
                    ownsClient &&
                    client &&
                    typeof client.release === 'function'
                ) {
                    client.release();
                }
            }
        }
    );

    // Cancelar pedido: apenas o colaborador autor pode cancelar pedidos pendentes.
    router.patch(
        '/:id/cancelar',
        autenticar,
        exigirPerfil('colaborador'),
        async (req, res) => {
            const { id } = req.params;

            if (
                !/^[1-9]\d*$/.test(id) ||
                !Number.isSafeInteger(Number(id))
            ) {
                return res.status(400).json({
                    error: {
                        code: 'INVALID_REQUEST_ID',
                        message: 'O identificador do pedido é inválido.'
                    }
                });
            }

            const idPedido = Number(id);
            const idColaborador = req.auth.user.id_utilizador;

            let client;
            let ownsClient = false;
            let transactionStarted = false;

            try {
                const ligacao = await obterLigacao(pool);
                client = ligacao.client;
                ownsClient = ligacao.ownsClient;

                await client.query('BEGIN');
                transactionStarted = true;

                const { rows } = await client.query(
                    `
                    SELECT id_pedido, id_colaborador, estado
                    FROM pedido
                    WHERE id_pedido = $1
                    FOR UPDATE
                    `,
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

                const pedido = rows[0];

                if (Number(pedido.id_colaborador) !== Number(idColaborador)) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(403).json({
                        error: {
                            code: 'FORBIDDEN',
                            message: 'Não tens autorização para cancelar este pedido.'
                        }
                    });
                }

                const validacao = validarTransicaoPedido(
                    pedido.estado,
                    'cancelado'
                );

                if (!validacao.valida) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'REQUEST_CANNOT_BE_CANCELLED',
                            message: 'Só é possível cancelar pedidos no estado pendente.'
                        }
                    });
                }

                const atualizacao = await client.query(
                    `
                    UPDATE pedido
                    SET estado = $1
                    WHERE id_pedido = $2
                      AND id_colaborador = $3
                      AND estado = 'pendente'
                    RETURNING *
                    `,
                    [
                        validacao.alteracoes.estado,
                        idPedido,
                        idColaborador
                    ]
                );

                if (atualizacao.rows.length === 0) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'REQUEST_CANNOT_BE_CANCELLED',
                            message: 'O pedido já não se encontra no estado pendente.'
                        }
                    });
                }

                await client.query('COMMIT');
                transactionStarted = false;

                return res.status(200).json({
                    mensagem: 'Pedido cancelado com sucesso.',
                    pedido: atualizacao.rows[0]
                });
            } catch (error) {
                if (transactionStarted && client) {
                    try {
                        await client.query('ROLLBACK');
                    } catch (rollbackError) {
                        console.error(
                            'Erro ao reverter o cancelamento do pedido:',
                            rollbackError.message
                        );
                    }
                }

                console.error('Erro ao cancelar pedido:', error.message);

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao cancelar o pedido.'
                    }
                });
            } finally {
                if (
                    ownsClient &&
                    client &&
                    typeof client.release === 'function'
                ) {
                    client.release();
                }
            }
        }
    );

    // Atualizar estado: apenas Técnicos.
    router.patch(
        '/:id/estado',
        autenticar,
        exigirPerfil('tecnico'),
        async (req, res) => {
            const idPedidoValido =
                /^[1-9]\d*$/.test(req.params.id) &&
                Number.isSafeInteger(Number(req.params.id));
            const idPedido = idPedidoValido ? Number(req.params.id) : null;
            const resultado = atualizarEstadoPedidoSchema.safeParse(req.body);

            if (
                !idPedidoValido ||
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

            const { estado, urgencia, motivoRecusa } = resultado.data;
            const idTecnico = req.auth.user.id_utilizador;

            let client;
            let ownsClient = false;
            let transactionStarted = false;

            try {
                const ligacao = await obterLigacao(pool);
                client = ligacao.client;
                ownsClient = ligacao.ownsClient;

                await client.query('BEGIN');
                transactionStarted = true;

                const { rows } = await client.query(
                    `
                    SELECT estado, urgencia
                    FROM pedido
                    WHERE id_pedido = $1
                    FOR UPDATE
                    `,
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
                    {
                        motivoRecusa,
                        permitirCancelamento: false
                    }
                );

                if (!validacao.valida) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    const status = validacao.erro.code === 'MOTIVO_RECUSA_REQUIRED'
                        ? 400
                        : 409;

                    return res.status(status).json({
                        error: validacao.erro
                    });
                }

                const { alteracoes } = validacao;
                const parametros = [
                    alteracoes.estado,
                    alteracoes.motivo_recusa,
                    idTecnico,
                    urgencia ?? rows[0].urgencia,
                    alteracoes.data_conclusao ?? null,
                    idPedido
                ];

                const atualizacao = await client.query(
                    `
                    UPDATE pedido
                    SET estado = $1,
                        motivo_recusa = $2,
                        id_tecnico = $3,
                        urgencia = $4,
                        data_conclusao = COALESCE($5::timestamptz, data_conclusao)
                    WHERE id_pedido = $6
                    RETURNING id_pedido, id_tecnico, urgencia, estado,
                              motivo_recusa, data_conclusao
                    `,
                    parametros
                );

                if (atualizacao.rows.length === 0) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_UPDATE_CONFLICT',
                            message: 'O pedido foi alterado por outra operação.'
                        }
                    });
                }

                await client.query('COMMIT');
                transactionStarted = false;

                return res.status(200).json({
                    mensagem: 'Estado do pedido atualizado com sucesso.',
                    pedido: atualizacao.rows[0]
                });
            } catch (error) {
                if (transactionStarted && client) {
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

                if (['40001', '40P01', '55P03'].includes(error.code)) {
                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_UPDATE_CONFLICT',
                            message: 'O pedido foi alterado por outra operação.'
                        }
                    });
                }

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao atualizar o pedido.'
                    }
                });
            } finally {
                if (
                    ownsClient &&
                    client &&
                    typeof client.release === 'function'
                ) {
                    client.release();
                }
            }
        }
    );

    // Recusar pedido: apenas Técnicos.
    router.post(
        '/:id/recusar',
        autenticar,
        exigirPerfil('tecnico'),
        async (req, res) => {
            const idPedidoValido =
                /^[1-9]\d*$/.test(req.params.id) &&
                Number.isSafeInteger(Number(req.params.id));
            const resultado = recusarPedidoSchema.safeParse(req.body);

            if (!idPedidoValido || !resultado.success) {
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

            const idPedido = Number(req.params.id);
            const { motivoRecusa } = resultado.data;
            const idTecnico = req.auth.user.id_utilizador;
            let client;
            let ownsClient = false;
            let transactionStarted = false;

            try {
                const ligacao = await obterLigacao(pool);
                client = ligacao.client;
                ownsClient = ligacao.ownsClient;

                await client.query('BEGIN');
                transactionStarted = true;

                const { rows } = await client.query(
                    `
                    SELECT estado
                    FROM pedido
                    WHERE id_pedido = $1
                    FOR UPDATE
                    `,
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
                    'recusado',
                    { motivoRecusa }
                );

                if (!validacao.valida) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(
                        validacao.erro.code === 'MOTIVO_RECUSA_REQUIRED'
                            ? 400
                            : 409
                    ).json({
                        error: validacao.erro
                    });
                }

                const atualizacao = await client.query(
                    `
                    UPDATE pedido
                    SET estado = $1,
                        motivo_recusa = $2,
                        id_tecnico = $3
                    WHERE id_pedido = $4
                    RETURNING id_pedido, id_tecnico, estado, motivo_recusa,
                              data_conclusao
                    `,
                    [
                        validacao.alteracoes.estado,
                        validacao.alteracoes.motivo_recusa,
                        idTecnico,
                        idPedido
                    ]
                );

                if (atualizacao.rows.length === 0) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_UPDATE_CONFLICT',
                            message: 'O pedido foi alterado por outra operação.'
                        }
                    });
                }

                await client.query('COMMIT');
                transactionStarted = false;

                return res.status(200).json({
                    mensagem: 'Pedido recusado com sucesso.',
                    pedido: atualizacao.rows[0]
                });
            } catch (error) {
                if (transactionStarted && client) {
                    try {
                        await client.query('ROLLBACK');
                    } catch (rollbackError) {
                        console.error(
                            'Erro ao reverter a recusa do pedido:',
                            rollbackError.message
                        );
                    }
                }

                console.error('Erro ao recusar pedido:', error.message);

                if (['40001', '40P01', '55P03'].includes(error.code)) {
                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_UPDATE_CONFLICT',
                            message: 'O pedido foi alterado por outra operação.'
                        }
                    });
                }

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao recusar o pedido.'
                    }
                });
            } finally {
                if (
                    ownsClient &&
                    client &&
                    typeof client.release === 'function'
                ) {
                    client.release();
                }
            }
        }
    );

    return router;
}

module.exports = criarRouterPedidos;

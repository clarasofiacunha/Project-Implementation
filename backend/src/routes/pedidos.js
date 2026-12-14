const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const {
    atualizarEstadoPedidoSchema,
    criarPedidoSchema,
    criarAgendamentoSchema,
    criarIntervencaoSchema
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
    'colaborador',
    'responsavel',
    'atribuicao',
    'tecnico_id',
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
        query.colaborador !== undefined &&
        (
            typeof query.colaborador !== 'string' ||
            !query.colaborador.trim() ||
            query.colaborador.trim().length > 150
        )
    ) {
        return 'Parâmetro colaborador inválido.';
    }

    if (
        query.responsavel !== undefined &&
        query.responsavel !== 'meu'
    ) {
        return 'Parâmetro responsavel inválido.';
    }

    if (
        query.atribuicao !== undefined &&
        !['por_atribuir', 'meus', 'outros'].includes(query.atribuicao)
    ) {
        return 'Parâmetro atribuicao inválido.';
    }

    if (
        query.tecnico_id !== undefined &&
        (
            typeof query.tecnico_id !== 'string' ||
            !/^[1-9]\d*$/.test(query.tecnico_id) ||
            !Number.isSafeInteger(Number(query.tecnico_id))
        )
    ) {
        return 'Parâmetro tecnico_id inválido.';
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

        if (req.query.colaborador !== undefined) {
            if (!['administrador', 'tecnico'].includes(perfil)) {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Sem permissões para filtrar pedidos por colaborador.'
                    }
                });
            }

            const pesquisaColaborador = `%${req.query.colaborador.trim()}%`;
            valores.push(pesquisaColaborador);
            condicoes.push(`colaborador.nome ILIKE $${valores.length}`);
        }

        if (req.query.responsavel !== undefined) {
            if (perfil !== 'tecnico') {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Sem permissões para filtrar os pedidos atribuídos.'
                    }
                });
            }

            adicionarCondicao('p.id_tecnico = ?', id_utilizador);
        }

        if (req.query.atribuicao !== undefined) {
            if (!['tecnico', 'administrador'].includes(perfil)) {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Sem permissões para filtrar a atribuição dos pedidos.'
                    }
                });
            }

            if (req.query.atribuicao === 'por_atribuir') {
                condicoes.push('p.id_tecnico IS NULL');
                condicoes.push("p.estado IN ('pendente', 'em_analise', 'em_execucao')");
            } else if (perfil !== 'tecnico') {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Este filtro de atribuição é exclusivo de técnicos.'
                    }
                });
            } else if (req.query.atribuicao === 'meus') {
                adicionarCondicao('p.id_tecnico = ?', id_utilizador);
            } else {
                adicionarCondicao('p.id_tecnico <> ?', id_utilizador);
                condicoes.push('p.id_tecnico IS NOT NULL');
            }
        }

        if (req.query.tecnico_id !== undefined) {
            if (!['tecnico', 'administrador'].includes(perfil)) {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Sem permissões para filtrar pedidos por técnico.'
                    }
                });
            }

            adicionarCondicao('p.id_tecnico = ?', Number(req.query.tecnico_id));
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
                    colaborador.setor AS setor_colaborador,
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


    // Painel operacional da equipa: Técnicos e Administradores.
    router.get('/equipa', autenticar, exigirPerfil('tecnico', 'administrador'), async (_req, res) => {
        try {
            const [resumo, equipa, porAtribuir, atividade] = await Promise.all([
                pool.query(`SELECT estado, COUNT(*)::int AS total FROM pedido GROUP BY estado`),
                pool.query(`
                    SELECT u.id_utilizador, u.nome,
                        COUNT(p.id_pedido) FILTER (WHERE p.estado IN ('pendente', 'em_analise', 'em_execucao'))::int AS pedidos_ativos,
                        COUNT(p.id_pedido) FILTER (WHERE p.estado = 'em_execucao')::int AS em_execucao
                    FROM utilizador u
                    LEFT JOIN pedido p ON p.id_tecnico = u.id_utilizador
                    WHERE u.perfil = 'tecnico' AND u.ativo = TRUE
                    GROUP BY u.id_utilizador, u.nome
                    ORDER BY pedidos_ativos DESC, u.nome
                `),
                pool.query(`
                    SELECT p.id_pedido, p.urgencia, p.estado, software.nome AS nome_software,
                        colaborador.nome AS nome_colaborador
                    FROM pedido p
                    INNER JOIN software ON software.id_software = p.id_software
                    INNER JOIN utilizador colaborador ON colaborador.id_utilizador = p.id_colaborador
                    WHERE p.id_tecnico IS NULL AND p.estado IN ('pendente', 'em_analise', 'em_execucao')
                    ORDER BY p.urgencia DESC, p.data_criacao_pedido ASC
                    LIMIT 5
                `),
                pool.query(`
                    SELECT p.id_pedido, p.data_criacao_pedido AS data_hora,
                        p.estado, software.nome AS nome_software, colaborador.nome AS nome_colaborador
                    FROM pedido p
                    INNER JOIN software ON software.id_software = p.id_software
                    INNER JOIN utilizador colaborador ON colaborador.id_utilizador = p.id_colaborador
                    ORDER BY p.data_criacao_pedido DESC
                    LIMIT 5
                `)
            ]);

            return res.json({
                resumo: resumo.rows,
                equipa: equipa.rows,
                por_atribuir: porAtribuir.rows,
                atividade: atividade.rows
            });
        } catch (error) {
            console.error('Erro ao consultar o painel da equipa:', error.message);
            return res.status(503).json({
                error: { code: 'DATABASE_UNAVAILABLE', message: 'Não foi possível carregar a equipa técnica.' }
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


    // Criar agendamento: apenas Técnicos autenticados.
    router.post(
        '/:id/agendamentos',
        autenticar,
        exigirPerfil('tecnico', 'administrador'),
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

            const resultado = criarAgendamentoSchema.safeParse(req.body);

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

            const idPedido = Number(id);

            // O responsável é sempre o técnico autenticado.
            const idResponsavel = req.auth.user.id_utilizador;

            const { tipo, dataHora, local = null } = resultado.data;

            if (new Date(dataHora).getTime() <= Date.now()) {
                return res.status(400).json({
                    error: {
                        code: 'APPOINTMENT_MUST_BE_FUTURE',
                        message: 'A data e hora do agendamento têm de ser futuras.'
                    }
                });
            }

            let client;
            let ownsClient = false;
            let transactionStarted = false;

            try {
                const ligacao = await obterLigacao(pool);
                client = ligacao.client;
                ownsClient = ligacao.ownsClient;

                await client.query('BEGIN');
                transactionStarted = true;

                // Bloquear o pedido para evitar alterações concorrentes.
                const resultadoPedido = await client.query(
                    `
                    SELECT id_pedido, estado, id_tecnico
                    FROM pedido
                    WHERE id_pedido = $1
                    FOR UPDATE
                    `,
                    [idPedido]
                );

                if (resultadoPedido.rows.length === 0) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(404).json({
                        error: {
                            code: 'PEDIDO_NOT_FOUND',
                            message: 'O pedido indicado não existe.'
                        }
                    });
                }

                const pedido = resultadoPedido.rows[0];

                if (Number(pedido.id_tecnico) !== Number(req.auth.user.id_utilizador)) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(403).json({
                        error: {
                            code: 'REQUEST_NOT_ASSIGNED_TO_TECHNICIAN',
                            message: 'Só o técnico responsável pode criar agendamentos neste pedido.'
                        }
                    });
                }

                // Não permitir agendamentos para pedidos em estados terminais.
                if (
                    ['concluido', 'cancelado', 'recusado'].includes(pedido.estado)
                ) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_CANNOT_BE_SCHEDULED',
                            message: 'Não é possível criar agendamentos para pedidos concluídos, cancelados ou recusados.'
                        }
                    });
                }

                const existentes = await client.query(
                    `SELECT tipo, estado FROM agendamento WHERE id_pedido = $1 FOR UPDATE`,
                    [idPedido]
                );

                const levantamento = existentes.rows.find(item => item.tipo === 'levantamento');

                if (levantamento && levantamento.estado !== 'realizado') {
                    await client.query('ROLLBACK');
                    transactionStarted = false;
                    return res.status(409).json({ error: { code: 'PICKUP_NOT_COMPLETED', message: 'Não é possível criar outro agendamento enquanto o levantamento não estiver realizado.' } });
                }

                if (existentes.rows.some(item => item.tipo === tipo)) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;
                    return res.status(409).json({ error: { code: 'APPOINTMENT_TYPE_EXISTS', message: 'Este pedido já tem um agendamento deste tipo.' } });
                }

                if (tipo === 'entrega' && !levantamento) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;
                    return res.status(409).json({ error: { code: 'PICKUP_NOT_COMPLETED', message: 'Só é possível agendar a entrega depois de o levantamento estar realizado.' } });
                }

                const { rows } = await client.query(
                    `
                    INSERT INTO agendamento (
                        id_pedido,
                        id_responsavel,
                        tipo,
                        data_hora,
                        local,
                        estado
                    )
                    VALUES ($1, $2, $3, $4, $5, 'agendado')
                    RETURNING
                        id_agendamento,
                        id_pedido,
                        id_responsavel,
                        tipo,
                        data_hora,
                        local,
                        estado
                    `,
                    [
                        idPedido,
                        idResponsavel,
                        tipo,
                        dataHora,
                        local
                    ]
                );

                await client.query('COMMIT');
                transactionStarted = false;

                return res.status(201).json({
                    mensagem: 'Agendamento criado com sucesso.',
                    agendamento: {
                        ...rows[0],
                        nome_responsavel: req.auth.user.nome
                    }
                });

            } catch (error) {
                if (transactionStarted && client) {
                    try {
                        await client.query('ROLLBACK');
                    } catch (rollbackError) {
                        console.error(
                            'Erro ao reverter a criação do agendamento:',
                            rollbackError.message
                        );
                    }
                }

                console.error('Erro ao criar agendamento:', error.message);

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao criar o agendamento.'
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

    // POST /pedidos/:id/intervencoes
    router.post(
        '/:id/intervencoes',
        autenticar,
        exigirPerfil('tecnico', 'administrador'),
        async (req, res) => {
            const idPedido = Number(req.params.id);

            if (
                !/^[1-9]\d*$/.test(req.params.id) ||
                !Number.isSafeInteger(idPedido)
            ) {
                return res.status(400).json({
                    error: {
                        code: 'INVALID_ID',
                        message: 'Identificador do pedido inválido.'
                    }
                });
            }

            const validacao = criarIntervencaoSchema.safeParse(req.body);

            if (!validacao.success) {
                return res.status(400).json({
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Dados da intervenção inválidos.',
                        details: validacao.error.flatten()
                    }
                });
            }

            let client;
            let ownsClient = false;
            let transactionStarted = false;

            try {
                const ligacao = await obterLigacao(pool);
                client = ligacao.client;
                ownsClient = ligacao.ownsClient;

                await client.query('BEGIN');
                transactionStarted = true;

                const { rows: [pedido] } = await client.query(
                    `
                    SELECT id_pedido, estado, id_tecnico
                    FROM pedido
                    WHERE id_pedido = $1
                    FOR UPDATE
                    `,
                    [idPedido]
                );

                if (!pedido) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(404).json({
                        error: {
                            code: 'PEDIDO_NOT_FOUND',
                            message: 'Pedido não encontrado.'
                        }
                    });
                }

                if (Number(pedido.id_tecnico) !== Number(req.auth.user.id_utilizador)) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(403).json({
                        error: {
                            code: 'REQUEST_NOT_ASSIGNED_TO_TECHNICIAN',
                            message: 'Só o técnico responsável pode registar intervenções neste pedido.'
                        }
                    });
                }

                if (
                    ['concluido', 'cancelado', 'recusado'].includes(pedido.estado)
                ) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_NOT_AVAILABLE',
                            message: 'Não é possível registar intervenções neste pedido.'
                        }
                    });
                }

                const { rows: [intervencao] } = await client.query(
                    `
                    INSERT INTO intervencao (
                        id_pedido,
                        descricao
                    )
                    VALUES ($1, $2)
                    RETURNING
                        id_intervencao,
                        id_pedido,
                        data_hora,
                        data_edicao,
                        descricao
                    `,
                    [
                        idPedido,
                        validacao.data.descricao ?? null
                    ]
                );

                await client.query('COMMIT');
                transactionStarted = false;

                return res.status(201).json({
                    mensagem: 'Intervenção registada com sucesso.',
                    intervencao
                });

            } catch (error) {
                if (transactionStarted && client) {
                    try {
                        await client.query('ROLLBACK');
                    } catch (rollbackError) {
                        console.error(
                            'Erro ao reverter a criação da intervenção:',
                            rollbackError.message
                        );
                    }
                }

                console.error('Erro ao criar intervenção:', error.message);

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao registar a intervenção.'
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


    // Consultar detalhe de um pedido.
    // Editar intervenção: apenas o técnico responsável pelo pedido.
    router.patch('/:id/intervencoes/:idIntervencao', autenticar, exigirPerfil('tecnico'), async (req, res) => {
        const idPedido = Number(req.params.id);
        const idIntervencao = Number(req.params.idIntervencao);

        if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(idPedido) ||
            !/^[1-9]\d*$/.test(req.params.idIntervencao) || !Number.isSafeInteger(idIntervencao)) {
            return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Identificador inválido.' } });
        }

        const validacao = criarIntervencaoSchema.safeParse(req.body);
        if (!validacao.success) {
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Dados da intervenção inválidos.', details: validacao.error.flatten() } });
        }

        let client;
        let ownsClient = false;
        let transactionStarted = false;

        try {
            const ligacao = await obterLigacao(pool);
            client = ligacao.client;
            ownsClient = ligacao.ownsClient;
            await client.query('BEGIN');
            transactionStarted = true;

            const { rows: [intervencao] } = await client.query(
                `SELECT i.id_intervencao, p.estado, p.id_tecnico
                 FROM intervencao i
                 INNER JOIN pedido p ON p.id_pedido = i.id_pedido
                 WHERE i.id_intervencao = $1 AND i.id_pedido = $2
                 FOR UPDATE OF i, p`,
                [idIntervencao, idPedido]
            );

            if (!intervencao) {
                await client.query('ROLLBACK');
                transactionStarted = false;
                return res.status(404).json({ error: { code: 'INTERVENTION_NOT_FOUND', message: 'Intervenção não encontrada.' } });
            }

            if (Number(intervencao.id_tecnico) !== Number(req.auth.user.id_utilizador)) {
                await client.query('ROLLBACK');
                transactionStarted = false;
                return res.status(403).json({ error: { code: 'REQUEST_NOT_ASSIGNED_TO_TECHNICIAN', message: 'Só o técnico responsável pode editar intervenções.' } });
            }

            if (['concluido', 'cancelado', 'recusado'].includes(intervencao.estado)) {
                await client.query('ROLLBACK');
                transactionStarted = false;
                return res.status(409).json({ error: { code: 'PEDIDO_NOT_AVAILABLE', message: 'Não é possível editar intervenções neste pedido.' } });
            }

            const { rows: [atualizada] } = await client.query(
                `UPDATE intervencao
                 SET descricao = $1, data_edicao = now()
                 WHERE id_intervencao = $2 AND id_pedido = $3
                 RETURNING id_intervencao, id_pedido, data_hora, data_edicao, descricao`,
                [validacao.data.descricao ?? null, idIntervencao, idPedido]
            );

            await client.query('COMMIT');
            transactionStarted = false;
            return res.status(200).json({ mensagem: 'Intervenção editada com sucesso.', intervencao: atualizada });
        } catch (error) {
            if (transactionStarted && client) await client.query('ROLLBACK');
            console.error('Erro ao editar intervenção:', error.message);
            return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Ocorreu um erro interno ao editar a intervenção.' } });
        } finally {
            if (ownsClient && client && typeof client.release === 'function') client.release();
        }
    });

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

        // Agendamentos sem resposta até à hora marcada são recusados automaticamente.
        await pool.query(
            `UPDATE agendamento
             SET estado = CASE
                 WHEN estado = 'aceite' THEN 'realizado'::estado_agendamento
                 ELSE 'recusado'::estado_agendamento
             END
             WHERE id_pedido = $1
               AND estado IN ('agendado', 'aceite')
               AND data_hora <= now()`,
            [idPedido]
        );

        if (!['colaborador', 'tecnico', 'administrador'].includes(perfil)) {
            return res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Sem permissões para aceder a este recurso.'
                }
            });
        }

        try {
            // Primeiro, consultar o pedido sem filtrar pelo colaborador.
            const resultadoPedido = await pool.query(`
                SELECT
                    p.id_pedido,
                    p.id_colaborador,
                    colaborador.nome AS nome_colaborador,
                    colaborador.setor AS setor_colaborador,
                    p.id_tecnico,
                    tecnico.nome AS nome_tecnico,
                    p.id_software,
                    software.nome AS nome_software,
                    software.versao AS versao_software,
                    p.tipo,
                    p.urgencia,
                    p.estado,
                    p.motivo_recusa,
                    p.data_criacao_pedido,
                    p.data_conclusao,
                    p.descricao,
                    CASE
                        WHEN p.data_conclusao IS NOT NULL
                        THEN (
                            EXTRACT(
                                EPOCH FROM (
                                    p.data_conclusao - p.data_criacao_pedido
                                )
                            ) * 1000
                        )::double precision
                        ELSE NULL
                    END AS duracao_resolucao_ms
                FROM pedido p
                INNER JOIN utilizador colaborador
                    ON colaborador.id_utilizador = p.id_colaborador
                LEFT JOIN utilizador tecnico
                    ON tecnico.id_utilizador = p.id_tecnico
                INNER JOIN software
                    ON software.id_software = p.id_software
                WHERE p.id_pedido = $1
            `, [idPedido]);

            if (resultadoPedido.rows.length === 0) {
                return res.status(404).json({
                    error: {
                        code: 'PEDIDO_NOT_FOUND',
                        message: 'O pedido indicado não existe.'
                    }
                });
            }

            const pedido = resultadoPedido.rows[0];

            // Um colaborador só pode consultar os seus próprios pedidos.
            if (
                perfil === 'colaborador' &&
                Number(pedido.id_colaborador) !== Number(id_utilizador)
            ) {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Não tens autorização para consultar este pedido.'
                    }
                });
            }

            // Consultar intervenções separadamente para evitar duplicações.
            const resultadoIntervencoes = await pool.query(`
                SELECT
                    i.id_intervencao,
                    i.data_hora,
                    i.data_edicao,
                    i.descricao
                FROM intervencao i
                WHERE i.id_pedido = $1
                ORDER BY i.data_hora ASC, i.id_intervencao ASC
            `, [idPedido]);

            // Consultar agendamentos separadamente.
            const resultadoAgendamentos = await pool.query(`
                SELECT
                    a.id_agendamento,
                    a.id_pedido,
                    a.id_responsavel,
                    a.tipo,
                    a.data_hora,
                    a.local,
                    CASE
                        WHEN p.estado = 'cancelado' AND a.estado IN ('agendado', 'aceite') THEN 'cancelado'::estado_agendamento
                        WHEN p.estado = 'recusado' AND a.estado IN ('agendado', 'aceite') THEN 'recusado'::estado_agendamento
                        ELSE a.estado
                    END AS estado,
                    responsavel.nome AS nome_responsavel
                FROM agendamento a
                INNER JOIN pedido p ON p.id_pedido = a.id_pedido
                LEFT JOIN utilizador responsavel
                    ON responsavel.id_utilizador = a.id_responsavel
                WHERE a.id_pedido = $1
                ORDER BY a.data_hora ASC, a.id_agendamento ASC
            `, [idPedido]);

            return res.status(200).json({
                pedido,
                intervencoes: resultadoIntervencoes.rows,
                agendamentos: resultadoAgendamentos.rows
            });

        } catch (error) {
            console.error('Erro ao consultar detalhe do pedido:', error.message);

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
                SELECT
                    a.id_agendamento,
                    a.id_pedido,
                    a.id_responsavel,
                    a.tipo,
                    a.data_hora,
                    a.local,
                    CASE
                        WHEN p.estado = 'cancelado' AND a.estado IN ('agendado', 'aceite') THEN 'cancelado'::estado_agendamento
                        WHEN p.estado = 'recusado' AND a.estado IN ('agendado', 'aceite') THEN 'recusado'::estado_agendamento
                        ELSE a.estado
                    END AS estado,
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
                SELECT
                    i.id_intervencao,
                    i.id_pedido,
                    i.data_hora,
                    i.data_edicao,
                    i.descricao
                FROM pedido p
                LEFT JOIN intervencao i ON i.id_pedido = p.id_pedido
                WHERE p.id_pedido = $1 AND ($2::boolean OR p.id_colaborador = $3)
                ORDER BY i.data_hora ASC NULLS LAST, i.id_intervencao ASC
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
                descricao = null,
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
                        urgencia,
                        descricao
                    )
                    VALUES ($1, $2, $3, $4, $5)
                    RETURNING
                        id_pedido,
                        id_colaborador,
                        id_tecnico,
                        id_software,
                        tipo,
                        urgencia,
                        descricao,
                        estado,
                        data_criacao_pedido
                    `,
                    [
                        idColaborador,
                        idSoftware,
                        tipo,
                        urgencia,
                        descricao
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

                await client.query(
                    `UPDATE agendamento
                     SET estado = 'cancelado'
                     WHERE id_pedido = $1
                       AND estado IN ('agendado', 'aceite')`,
                    [idPedido]
                );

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

    // Atribuir técnico: apenas Administradores.
    router.patch(
        '/:id/tecnico',
        autenticar,
        exigirPerfil('administrador'),
        async (req, res) => {
            const idPedidoValido =
                /^[1-9]\d*$/.test(req.params.id) &&
                Number.isSafeInteger(Number(req.params.id));
            const { idTecnico } = req.body ?? {};

            if (
                !idPedidoValido ||
                !Number.isSafeInteger(idTecnico) ||
                idTecnico < 1
            ) {
                return res.status(400).json({
                    error: {
                        code: 'INVALID_INPUT',
                        message: 'O pedido e o técnico indicados são inválidos.'
                    }
                });
            }

            try {
                const tecnico = await pool.query(
                    `SELECT id_utilizador, nome
                    FROM utilizador
                    WHERE id_utilizador = $1
                      AND perfil = 'tecnico'
                      AND ativo = TRUE`,
                    [idTecnico]
                );

                if (tecnico.rows.length === 0) {
                    return res.status(404).json({
                        error: {
                            code: 'TECHNICIAN_NOT_FOUND',
                            message: 'O técnico indicado não existe ou está inativo.'
                        }
                    });
                }

                const atualizacao = await pool.query(
                    `UPDATE pedido
                    SET id_tecnico = $1
                    WHERE id_pedido = $2
                      AND (
                          (estado = 'pendente' AND id_tecnico IS NULL)
                          OR estado = 'em_analise'
                      )
                    RETURNING id_pedido, id_tecnico`,
                    [idTecnico, Number(req.params.id)]
                );

                if (atualizacao.rows.length === 0) {
                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_CANNOT_BE_ASSIGNED',
                            message: 'Só é possível atribuir um pedido pendente sem técnico ou alterar o técnico de um pedido em análise.'
                        }
                    });
                }

                return res.status(200).json({
                    mensagem: 'Técnico atribuído com sucesso.',
                    pedido: {
                        ...atualizacao.rows[0],
                        nome_tecnico: tecnico.rows[0].nome
                    }
                });
            } catch (error) {
                console.error('Erro ao atribuir técnico:', error.message);
                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao atribuir o técnico.'
                    }
                });
            }
        }
    );

    // Assumir pedido: apenas Técnicos.
    router.patch(
        '/:id/responsavel',
        autenticar,
        exigirPerfil('tecnico'),
        async (req, res) => {
            const idPedidoValido =
                /^[1-9]\d*$/.test(req.params.id) &&
                Number.isSafeInteger(Number(req.params.id));

            if (!idPedidoValido) {
                return res.status(400).json({
                    error: {
                        code: 'INVALID_REQUEST_ID',
                        message: 'O identificador do pedido é inválido.'
                    }
                });
            }

            const idPedido = Number(req.params.id);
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
                    SELECT id_pedido, estado, id_tecnico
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

                if (['concluido', 'cancelado', 'recusado'].includes(rows[0].estado)) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_CANNOT_BE_ASSIGNED',
                            message: 'Não é possível assumir um pedido terminado.'
                        }
                    });
                }

                if (rows[0].id_tecnico !== null) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(409).json({
                        error: {
                            code: 'PEDIDO_ALREADY_ASSIGNED',
                            message: 'Este pedido já foi assumido por outro técnico.'
                        }
                    });
                }

                const atualizacao = await client.query(
                    `
                    UPDATE pedido
                    SET id_tecnico = $1
                    WHERE id_pedido = $2
                      AND id_tecnico IS NULL
                    RETURNING id_pedido, id_tecnico
                    `,
                    [idTecnico, idPedido]
                );

                await client.query('COMMIT');
                transactionStarted = false;

                return res.status(200).json({
                    mensagem: 'Pedido assumido com sucesso.',
                    pedido: atualizacao.rows[0]
                });
            } catch (error) {
                if (transactionStarted && client) {
                    try {
                        await client.query('ROLLBACK');
                    } catch (rollbackError) {
                        console.error(
                            'Erro ao reverter a atribuição do pedido:',
                            rollbackError.message
                        );
                    }
                }

                console.error('Erro ao assumir pedido:', error.message);

                return res.status(500).json({
                    error: {
                        code: 'INTERNAL_ERROR',
                        message: 'Ocorreu um erro interno ao assumir o pedido.'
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
        exigirPerfil('tecnico', 'administrador'),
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
                    SELECT estado, urgencia, id_tecnico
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

                if (
                    (req.auth.user.perfil === 'administrador' && rows[0].estado !== 'em_analise') ||
                    (req.auth.user.perfil !== 'administrador' &&
                        Number(rows[0].id_tecnico) !== Number(req.auth.user.id_utilizador))
                ) {
                    await client.query('ROLLBACK');
                    transactionStarted = false;

                    return res.status(403).json({
                        error: {
                            code: 'REQUEST_NOT_EDITABLE',
                            message: 'Só o técnico responsável pode alterar este pedido; o administrador só o pode alterar enquanto estiver em análise.'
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
                    urgencia ?? rows[0].urgencia,
                    alteracoes.data_conclusao ?? null,
                    idPedido
                ];

                const atualizacao = await client.query(
                    `
                    UPDATE pedido
                    SET estado = $1,
                        motivo_recusa = $2,
                        urgencia = $3,
                        data_conclusao = COALESCE($4::timestamptz, data_conclusao)
                    WHERE id_pedido = $5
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

                if (alteracoes.estado === 'recusado') {
                    await client.query(
                        `UPDATE agendamento
                         SET estado = 'recusado'
                         WHERE id_pedido = $1
                           AND estado IN ('agendado', 'aceite')`,
                        [idPedido]
                    );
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

    return router;
}

module.exports = criarRouterPedidos;

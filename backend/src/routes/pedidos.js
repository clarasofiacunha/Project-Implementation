
const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const { criarPedidoSchema } = require('../schemas/pedidos');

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

function criarRouterPedidos({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // Listagem de pedidos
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

        // O colaborador só pode consultar os seus próprios pedidos.
        // Técnicos e administradores podem consultar todos os pedidos.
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

        let ordenacao;

        if (req.query.ordenar_por === 'data_criacao') {
            ordenacao = `p.data_criacao_pedido ${direcao.toUpperCase()}, p.urgencia DESC`;
        } else {
            ordenacao = `p.urgencia ${direcao.toUpperCase()}, p.data_criacao_pedido DESC`;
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

    // Rota que qualquer utilizador autenticado pode ver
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

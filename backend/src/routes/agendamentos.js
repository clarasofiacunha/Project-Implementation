const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const { atualizarEstadoAgendamentoSchema, editarAgendamentoSchema } = require('../schemas/agendamentos');
const { SQL_ESTADO_AGENDAMENTO } = require('../sql/pedidos');
const { ESTADOS_PEDIDO_TERMINAL } = require('../services/pedidos');

function criarRouterAgendamentos({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // Avisos do colaborador: derivados dos agendamentos atuais, sem persistir
    // notificações ou leituras na base de dados.
    router.get('/meus/avisos', autenticar, exigirPerfil('colaborador'), async (req, res) => {
        try {
            const { rows } = await pool.query(
                `SELECT a.id_agendamento, a.id_pedido, a.tipo, a.data_hora, a.local, a.estado,
                        s.nome AS nome_software
                 FROM agendamento a
                 INNER JOIN pedido p ON p.id_pedido = a.id_pedido
                 INNER JOIN software s ON s.id_software = p.id_software
                 WHERE p.id_colaborador = $1
                   AND a.estado IN ('agendado', 'aceite')
                   AND a.data_hora >= now()
                 ORDER BY a.data_hora ASC, a.id_agendamento ASC`,
                [req.auth.user.id_utilizador]
            );

            return res.json({ agendamentos: rows });
        } catch (erro) {
            console.error('Erro ao consultar avisos de agendamentos:', erro.message);
            return res.status(503).json({ error: { code: 'DATABASE_UNAVAILABLE', message: 'Não foi possível consultar os avisos de agendamentos.' } });
        }
    });

    // Calendário pessoal do técnico. Esta listagem é apenas de consulta e nunca
    // devolve agendamentos atribuídos a outro técnico.
    router.get('/meus', autenticar, exigirPerfil('tecnico', 'administrador'), async (req, res) => {
        const isAdmin = req.auth.user.perfil === 'administrador';
        const technicianFilter = req.query.tecnico_id;

        if (technicianFilter !== undefined && (!isAdmin || !/^\d+$/.test(technicianFilter) || Number(technicianFilter) <= 0)) {
            return res.status(400).json({ error: { code: 'INVALID_TECHNICIAN', message: 'Técnico inválido.' } });
        }

        const tecnicoId = isAdmin && technicianFilter !== undefined
            ? Number(technicianFilter)
            : req.auth.user.id_utilizador;
        const scopeSql = isAdmin && technicianFilter === undefined
            ? 'p.id_tecnico IS NOT NULL'
            : 'p.id_tecnico = $1';
        const queryParams = isAdmin && technicianFilter === undefined ? [] : [tecnicoId];

        try {
            // Mantém os estados apresentados no calendário sincronizados mesmo
            // quando o técnico não abre o detalhe do pedido.
            await pool.query(
                `UPDATE agendamento a
                 SET estado = CASE
                     WHEN a.estado = 'aceite' THEN 'realizado'::estado_agendamento
                     ELSE 'recusado'::estado_agendamento
                 END
                 FROM pedido p
                 WHERE p.id_pedido = a.id_pedido
                   AND ${scopeSql}
                   AND a.estado IN ('agendado', 'aceite')
                   AND a.data_hora <= now()`,
                queryParams
            );

            const { rows } = await pool.query(
                `SELECT
                    a.id_agendamento,
                    a.id_pedido,
                    p.id_tecnico,
                    a.tipo,
                    a.data_hora,
                    a.local,
                    ${SQL_ESTADO_AGENDAMENTO} AS estado,
                    p.estado AS estado_pedido,
                    t.nome AS nome_tecnico,
                    s.nome AS nome_software,
                    c.nome AS nome_colaborador,
                    c.setor AS setor_colaborador
                 FROM agendamento a
                 INNER JOIN pedido p ON p.id_pedido = a.id_pedido
                 INNER JOIN utilizador t ON t.id_utilizador = p.id_tecnico
                 INNER JOIN software s ON s.id_software = p.id_software
                 INNER JOIN utilizador c ON c.id_utilizador = p.id_colaborador
                 WHERE ${scopeSql}
                 ORDER BY a.data_hora ASC, a.id_agendamento ASC`,
                queryParams
            );

            return res.json({ agendamentos: rows });
        } catch (erro) {
            console.error('Erro ao consultar o calendário do técnico:', erro.message);
            return res.status(503).json({ error: { code: 'DATABASE_UNAVAILABLE', message: 'Não foi possível consultar os agendamentos.' } });
        }
    });

    // PATCH /agendamentos/:id
    router.patch('/:id',
        autenticar,
        exigirPerfil('tecnico', 'colaborador'),
        async (req, res) => {
            // 1. Validar ID do URL 
            const id = Number(req.params.id);
            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Identificador de agendamento inválido.' } });
            }

            // 2. Validar Body com Zod
            const validacao = atualizarEstadoAgendamentoSchema.safeParse(req.body);
            if (!validacao.success) {
                return res.status(400).json({ error: validacao.error.issues[0].message });
            }
            const { estado } = validacao.data;

            try {
                // 3. Verificar se o agendamento existe e o seu estado atual
                const resultadoSelect = await pool.query(
                    `SELECT a.id_agendamento, a.estado, p.id_colaborador, p.id_tecnico, p.estado AS estado_pedido
                     FROM agendamento a
                     INNER JOIN pedido p ON p.id_pedido = a.id_pedido
                     WHERE a.id_agendamento = $1`,
                    [id]
                );

                if (resultadoSelect.rows.length === 0) {
                    return res.status(404).json({ error: { code: 'APPOINTMENT_NOT_FOUND', message: 'Agendamento não encontrado.' } });
                }

                const estadoAtual = resultadoSelect.rows[0].estado;
                const agendamento = resultadoSelect.rows[0];
                const utilizador = req.auth.user;

                if (['cancelado', 'recusado'].includes(agendamento.estado_pedido)) {
                    return res.status(409).json({ error: { code: 'PEDIDO_CLOSED', message: 'Não é possível alterar agendamentos de pedidos cancelados ou recusados.' } });
                }

                if (
                    (utilizador.perfil === 'colaborador' && Number(agendamento.id_colaborador) !== Number(utilizador.id_utilizador)) ||
                    (utilizador.perfil === 'tecnico' && Number(agendamento.id_tecnico) !== Number(utilizador.id_utilizador))
                ) {
                    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Não tens autorização para alterar este agendamento.' } });
                }

                if (
                    (utilizador.perfil === 'colaborador' && !['aceite', 'recusado'].includes(estado)) ||
                    (utilizador.perfil === 'tecnico' && !['realizado', 'cancelado'].includes(estado))
                ) {
                    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Este estado não pode ser definido pelo teu perfil.' } });
                }

                // 4. Regras de transição de estado
        
                if (
                    (utilizador.perfil === 'colaborador' && estadoAtual !== 'agendado') ||
                    (utilizador.perfil === 'tecnico' && !['agendado', 'aceite'].includes(estadoAtual))
                ) {
                    return res.status(409).json({ error: { code: 'APPOINTMENT_CLOSED', message: 'O agendamento já foi concluído ou cancelado e não pode ser alterado.' } });
                }

                // 5. Atualização atómica (garante que não muda entretanto por outro pedido)
                const resultadoUpdate = await pool.query(
                    `UPDATE agendamento 
                     SET estado = $1 
                     WHERE id_agendamento = $2 AND estado = 'agendado' 
                     RETURNING id_agendamento, id_pedido, id_responsavel, tipo, data_hora, local, estado`,
                    [estado, id]
                );

                // Se o update não afetou linhas, retornar 409
                if (resultadoUpdate.rows.length === 0) {
                    return res.status(409).json({ error: { code: 'APPOINTMENT_CONFLICT', message: 'Conflito ao atualizar o agendamento. O estado foi alterado entretanto.' } });
                }

                // 6. Devolver os dados atualizados
                res.json(resultadoUpdate.rows[0]);

            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro interno ao atualizar agendamento.' } });
            }
        }
    );

    router.patch('/:id/detalhes', autenticar, exigirPerfil('tecnico'), async (req, res) => {
        const id = Number(req.params.id);
        const validacao = editarAgendamentoSchema.safeParse(req.body);
        if (!Number.isSafeInteger(id) || id < 1 || !validacao.success) {
            return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Dados do agendamento inválidos.' } });
        }
        if (new Date(validacao.data.dataHora).getTime() <= Date.now()) {
            return res.status(400).json({ error: { code: 'APPOINTMENT_MUST_BE_FUTURE', message: 'A data e hora do agendamento têm de ser futuras.' } });
        }

        try {
            const { rows: [agendamento] } = await pool.query(
                `SELECT a.id_agendamento, a.estado, p.id_tecnico, p.estado AS estado_pedido
                 FROM agendamento a INNER JOIN pedido p ON p.id_pedido = a.id_pedido
                 WHERE a.id_agendamento = $1`, [id]
            );
            if (!agendamento) return res.status(404).json({ error: { code: 'APPOINTMENT_NOT_FOUND', message: 'Agendamento não encontrado.' } });
            if (Number(agendamento.id_tecnico) !== Number(req.auth.user.id_utilizador)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Só o técnico responsável pode editar este agendamento.' } });
            if (!['agendado', 'aceite', 'recusado'].includes(agendamento.estado) || ESTADOS_PEDIDO_TERMINAL.includes(agendamento.estado_pedido)) return res.status(409).json({ error: { code: 'APPOINTMENT_CLOSED', message: 'Este agendamento já não pode ser editado.' } });

            const { rows: [atualizado] } = await pool.query(
                `UPDATE agendamento SET data_hora = $1, local = $2, estado = 'agendado'
                 WHERE id_agendamento = $3
                 RETURNING id_agendamento, id_pedido, id_responsavel, tipo, data_hora, local, estado`,
                [validacao.data.dataHora, validacao.data.local ?? null, id]
            );
            return res.json({ mensagem: 'Agendamento atualizado com sucesso.', agendamento: atualizado });
        } catch (erro) {
            console.error(erro);
            return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro interno ao editar agendamento.' } });
        }
    });

    return router;
}

module.exports = criarRouterAgendamentos;

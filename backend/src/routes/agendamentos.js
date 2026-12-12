const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const { atualizarEstadoAgendamentoSchema, editarAgendamentoSchema } = require('../schemas/agendamentos');

function criarRouterAgendamentos({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // PATCH /agendamentos/:id
    router.patch('/:id',
        autenticar,
        exigirPerfil('tecnico', 'colaborador'),
        async (req, res) => {
            // 1. Validar ID do URL 
            const id = Number(req.params.id);
            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({ error: 'Identificador de agendamento inválido.' });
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
                    return res.status(404).json({ error: 'Agendamento nao encontrado.' });
                }

                const estadoAtual = resultadoSelect.rows[0].estado;
                const agendamento = resultadoSelect.rows[0];
                const utilizador = req.auth.user;

                if (['cancelado', 'recusado'].includes(agendamento.estado_pedido)) {
                    return res.status(409).json({ error: 'Não é possível alterar agendamentos de pedidos cancelados ou recusados.' });
                }

                if (
                    (utilizador.perfil === 'colaborador' && Number(agendamento.id_colaborador) !== Number(utilizador.id_utilizador)) ||
                    (utilizador.perfil === 'tecnico' && Number(agendamento.id_tecnico) !== Number(utilizador.id_utilizador))
                ) {
                    return res.status(403).json({ error: 'Não tens autorização para alterar este agendamento.' });
                }

                if (
                    (utilizador.perfil === 'colaborador' && !['aceite', 'recusado'].includes(estado)) ||
                    (utilizador.perfil === 'tecnico' && !['realizado', 'cancelado'].includes(estado))
                ) {
                    return res.status(403).json({ error: 'Este estado não pode ser definido pelo teu perfil.' });
                }

                // 4. Regras de transição de estado
        
                if (
                    (utilizador.perfil === 'colaborador' && estadoAtual !== 'agendado') ||
                    (utilizador.perfil === 'tecnico' && !['agendado', 'aceite'].includes(estadoAtual))
                ) {
                    return res.status(409).json({ error: 'O agendamento ja foi concluido ou cancelado e nao pode ser alterado.' });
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
                    return res.status(409).json({ error: 'Conflito ao atualizar o agendamento. O estado foi alterado entretanto.' });
                }

                // 6. Devolver os dados atualizados
                res.json(resultadoUpdate.rows[0]);

            } catch (erro) {
                console.error(erro);
                res.status(500).json({ error: 'Erro interno ao atualizar agendamento.' });
            }
        }
    );

    router.patch('/:id/detalhes', autenticar, exigirPerfil('tecnico'), async (req, res) => {
        const id = Number(req.params.id);
        const validacao = editarAgendamentoSchema.safeParse(req.body);
        if (!Number.isSafeInteger(id) || id < 1 || !validacao.success) {
            return res.status(400).json({ error: 'Dados do agendamento inválidos.' });
        }
        if (new Date(validacao.data.dataHora).getTime() <= Date.now()) {
            return res.status(400).json({ error: 'A data e hora do agendamento têm de ser futuras.' });
        }

        try {
            const { rows: [agendamento] } = await pool.query(
                `SELECT a.id_agendamento, a.estado, p.id_tecnico, p.estado AS estado_pedido
                 FROM agendamento a INNER JOIN pedido p ON p.id_pedido = a.id_pedido
                 WHERE a.id_agendamento = $1`, [id]
            );
            if (!agendamento) return res.status(404).json({ error: 'Agendamento não encontrado.' });
            if (Number(agendamento.id_tecnico) !== Number(req.auth.user.id_utilizador)) return res.status(403).json({ error: 'Só o técnico responsável pode editar este agendamento.' });
            if (!['agendado', 'aceite', 'recusado'].includes(agendamento.estado) || ['cancelado', 'recusado', 'concluido'].includes(agendamento.estado_pedido)) return res.status(409).json({ error: 'Este agendamento já não pode ser editado.' });

            const { rows: [atualizado] } = await pool.query(
                `UPDATE agendamento SET data_hora = $1, local = $2, estado = 'agendado'
                 WHERE id_agendamento = $3
                 RETURNING id_agendamento, id_pedido, id_responsavel, tipo, data_hora, local, estado`,
                [validacao.data.dataHora, validacao.data.local ?? null, id]
            );
            return res.json({ mensagem: 'Agendamento atualizado com sucesso.', agendamento: atualizado });
        } catch (erro) {
            console.error(erro);
            return res.status(500).json({ error: 'Erro interno ao editar agendamento.' });
        }
    });

    return router;
}

module.exports = criarRouterAgendamentos;

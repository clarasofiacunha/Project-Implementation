const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');
const { atualizarEstadoAgendamentoSchema } = require('../schemas/agendamentos');

function criarRouterAgendamentos({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // PATCH /agendamentos/:id
    router.patch('/:id',
        autenticar,
        exigirPerfil('tecnico'),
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
                    'SELECT id_agendamento, estado FROM agendamento WHERE id_agendamento = $1',
                    [id]
                );

                if (resultadoSelect.rows.length === 0) {
                    return res.status(404).json({ error: 'Agendamento nao encontrado.' });
                }

                const estadoAtual = resultadoSelect.rows[0].estado;

                // 4. Regras de transição de estado
        
                if (estadoAtual !== 'agendado') {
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

    return router;
}

module.exports = criarRouterAgendamentos;
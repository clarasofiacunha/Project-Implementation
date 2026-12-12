const { z } = require('zod');

// Só aceita "realizado" ou "cancelado"
const atualizarEstadoAgendamentoSchema = z.object({
    estado: z.enum(['realizado', 'cancelado', 'aceite', 'recusado'], {
        errorMap: () => ({ message: 'O estado deve ser "realizado" ou "cancelado".' })
    })
}).strict();

const editarAgendamentoSchema = z.object({
    dataHora: z.string().datetime({ offset: true }),
    local: z.string().trim().max(255).nullable().optional()
}).strict();

module.exports = { atualizarEstadoAgendamentoSchema, editarAgendamentoSchema };

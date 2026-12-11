const { z } = require('zod');

// Só aceita "realizado" ou "cancelado"
const atualizarEstadoAgendamentoSchema = z.object({
    estado: z.enum(['realizado', 'cancelado'], {
        errorMap: () => ({ message: 'O estado deve ser "realizado" ou "cancelado".' })
    })
}).strict();

module.exports = { atualizarEstadoAgendamentoSchema };
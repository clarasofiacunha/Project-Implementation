const { z } = require('zod');
const { ESTADOS_PEDIDO } = require('../services/maquinaEstadosPedidos');

const criarPedidoSchema = z.object({
    idSoftware: z.number()
        .int('O ID do software tem de ser um número inteiro.')
        .positive('O ID do software tem de ser positivo.'),

    tipo: z.enum(['instalacao', 'ativacao']),

    urgencia: z.number()
        .int('A urgência tem de ser um número inteiro.')
        .min(1, 'A urgência mínima é 1.')
        .max(5, 'A urgência máxima é 5.'),

    descricao: z.string().trim().max(5000).nullable().optional(),

    confirmar: z.boolean().optional()
}).strict();

const atualizarEstadoPedidoSchema = z.object({
    estado: z.enum(ESTADOS_PEDIDO),
    urgencia: z.number()
        .int('A urgência tem de ser um número inteiro.')
        .min(1, 'A urgência mínima é 1.')
        .max(5, 'A urgência máxima é 5.')
        .optional(),
    motivoRecusa: z.string().optional()
}).strict();

// Schema para recusa de pedidos.
const recusarPedidoSchema = z.object({
    motivoRecusa: z.string()
        .trim()
        .min(1, 'O motivo da recusa é obrigatório.')
        .max(500, 'O motivo da recusa não pode ultrapassar 500 caracteres.')
}).strict();

// Schema para criação de agendamentos.
const criarAgendamentoSchema = z.object({
    tipo: z.enum(['levantamento', 'entrega']),

    dataHora: z.string()
        .datetime({ offset: true }),

    local: z.string()
        .trim()
        .max(255, 'O local não pode ultrapassar 255 caracteres.')
        .nullable()
        .optional()
}).strict();

// Schema para criação de intervenções.
const criarIntervencaoSchema = z.object({
    descricao: z.string()
        .trim()
        .nullable()
        .optional()
}).strict();

module.exports = {
    criarPedidoSchema,
    atualizarEstadoPedidoSchema,
    recusarPedidoSchema,
    criarAgendamentoSchema,
    criarIntervencaoSchema
};
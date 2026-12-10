const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const {
    authConfig,
    criarToken
} = require('./helpers/auth');

const { iniciarServidor } = require('./helpers/server');

async function iniciarServidorComEstado(
    t,
    estadoInicial,
    perfil = 'tecnico'
) {
    const sessionId = randomUUID();

    const utilizador = {
        id_utilizador: 42,
        nome: 'Técnico Teste',
        email: 'tecnico@example.test',
        perfil
    };

    const queries = [];

    const pool = {
        async query(sql, parametros = []) {
            queries.push({ sql, parametros });

            if (sql.includes('FROM auth_sessao s')) {
                return { rows: [utilizador] };
            }

            if (
                sql.includes('SELECT estado') &&
                sql.includes('FOR UPDATE')
            ) {
                return {
                    rows: [{
                        estado: estadoInicial,
                        urgencia: 2
                    }]
                };
            }

            if (sql.includes('UPDATE pedido')) {
                return {
                    rows: [{
                        id_pedido: 12,
                        id_tecnico: parametros[2],
                        urgencia: parametros[3],
                        estado: parametros[0],
                        motivo_recusa: parametros[1],
                        data_conclusao: parametros[4] ?? null
                    }]
                };
            }

            return { rows: [] };
        }
    };

    const token = criarToken(
        utilizador.id_utilizador,
        sessionId
    );

    const { request } = await iniciarServidor(
        t,
        pool,
        authConfig
    );

    return {
        queries,

        atualizar(body) {
            return request(
                'PATCH',
                '/api/pedidos/12/estado',
                { token, body }
            );
        },

        recusar(body, id = 12) {
            return request(
                'POST',
                `/api/pedidos/${id}/recusar`,
                { token, body }
            );
        }
    };
}

// =====================================================
// POST /api/pedidos/:id/recusar
// =====================================================

test(
    'POST recusa pedido em análise com motivo e técnico autenticado',
    async t => {
        const { recusar, queries } =
            await iniciarServidorComEstado(t, 'em_analise');

        const response = await recusar({
            motivoRecusa: '  Não autorizado  '
        });

        assert.equal(response.status, 200);

        const pedido = response.body.pedido;

        assert.equal(pedido.estado, 'recusado');
        assert.equal(pedido.motivo_recusa, 'Não autorizado');
        assert.equal(pedido.id_tecnico, 42);

        const update = queries.find(
            query => query.sql.includes('UPDATE pedido')
        );

        assert.ok(update);

        assert.equal(
            update.parametros[0],
            'recusado'
        );

        assert.equal(
            update.parametros[1],
            'Não autorizado'
        );

        assert.equal(update.parametros[2], 42);

        assert.ok(
            queries.some(query => query.sql.includes('BEGIN'))
        );

        assert.ok(
            queries.some(query => query.sql.includes('COMMIT'))
        );
    }
);

test(
    'POST recusar exige motivo e rejeita corpos com campos adicionais',
    async t => {
        const { recusar, queries } =
            await iniciarServidorComEstado(t, 'em_analise');

        const missingReason = await recusar({});

        const emptyReason = await recusar({
            motivoRecusa: '   '
        });

        const extraFields = await recusar({
            motivoRecusa: 'Não autorizado',
            id_tecnico: 99,
            estado: 'recusado'
        });

        assert.equal(missingReason.status, 400);
        assert.equal(emptyReason.status, 400);
        assert.equal(extraFields.status, 400);

        assert.equal(
            queries.some(
                query => query.sql.includes('UPDATE pedido')
            ),
            false
        );

        // A validação acontece antes de iniciar a transação.
        assert.equal(
            queries.some(query => query.sql.includes('BEGIN')),
            false
        );
    }
);

test(
    'POST recusar rejeita pedidos fora de análise e reverte a transação',
    async t => {
        const { recusar, queries } =
            await iniciarServidorComEstado(t, 'pendente');

        const response = await recusar({
            motivoRecusa: 'Não autorizado'
        });

        assert.equal(response.status, 409);

        assert.equal(
            queries.some(
                query => query.sql.includes('UPDATE pedido')
            ),
            false
        );

        assert.ok(
            queries.some(query => query.sql.includes('ROLLBACK'))
        );
    }
);

test(
    'POST recusar valida o ID e exige perfil de técnico',
    async t => {
        const tecnico = await iniciarServidorComEstado(
            t,
            'em_analise'
        );

        const invalidId = await tecnico.recusar(
            { motivoRecusa: 'Motivo' },
            'abc'
        );

        assert.equal(invalidId.status, 400);

        assert.equal(
            tecnico.queries.some(
                query => query.sql.includes('BEGIN')
            ),
            false
        );

        const administrador = await iniciarServidorComEstado(
            t,
            'em_analise',
            'administrador'
        );

        const forbidden = await administrador.recusar({
            motivoRecusa: 'Motivo'
        });

        assert.equal(forbidden.status, 403);

        assert.equal(
            administrador.queries.some(
                query => query.sql.includes('BEGIN')
            ),
            false
        );
    }
);

// =====================================================
// PATCH /api/pedidos/:id/estado
// =====================================================

test(
    'PATCH conclui pedido e define data_conclusao no servidor',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'em_execucao');

        const response = await atualizar({
            estado: 'concluido'
        });

        assert.equal(response.status, 200);

        assert.equal(
            response.body.pedido.estado,
            'concluido'
        );

        assert.ok(
            Number.isFinite(
                Date.parse(
                    response.body.pedido.data_conclusao
                )
            )
        );

        const update = queries.find(
            query => query.sql.includes('UPDATE pedido')
        );

        assert.ok(update);

        assert.equal(update.parametros.length, 6);
        assert.equal(update.parametros[2], 42);
        assert.equal(update.parametros[3], 2);

        assert.ok(
            update.parametros[4] instanceof Date
        );
    }
);

test(
    'PATCH atribui o técnico autenticado e atualiza a urgência solicitada',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'pendente');

        const response = await atualizar({
            estado: 'em_analise',
            urgencia: 5
        });

        assert.equal(response.status, 200);

        assert.equal(
            response.body.pedido.id_tecnico,
            42
        );

        assert.equal(
            response.body.pedido.urgencia,
            5
        );

        const update = queries.find(
            query => query.sql.includes('UPDATE pedido')
        );

        assert.ok(update);

        assert.equal(update.parametros[2], 42);
        assert.equal(update.parametros[3], 5);
        assert.equal(update.parametros[4], null);

        assert.match(update.sql, /id_tecnico = \$3/);
        assert.match(update.sql, /urgencia = \$4/);

        assert.match(
            update.sql,
            /COALESCE\(\$5::timestamptz, data_conclusao\)/
        );
    }
);

test(
    'PATCH rejeita urgências inválidas e estados de cancelamento',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'pendente');

        const urgenciaInvalida = await atualizar({
            estado: 'em_analise',
            urgencia: 6
        });

        const cancelamento = await atualizar({
            estado: 'cancelado'
        });

        assert.equal(urgenciaInvalida.status, 400);
        assert.equal(cancelamento.status, 409);

        assert.equal(
            queries.some(
                query => query.sql.includes('UPDATE pedido')
            ),
            false
        );

        assert.ok(
            queries.some(query => query.sql.includes('ROLLBACK'))
        );
    }
);

test(
    'PATCH rejeita o ID do técnico enviado pelo cliente',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'pendente');

        const response = await atualizar({
            estado: 'em_analise',
            id_tecnico: 99
        });

        assert.equal(response.status, 400);

        assert.equal(
            queries.some(
                query => query.sql.includes('BEGIN')
            ),
            false
        );
    }
);

test(
    'PATCH permite apenas técnicos autenticados',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(
                t,
                'pendente',
                'administrador'
            );

        const response = await atualizar({
            estado: 'em_analise'
        });

        assert.equal(response.status, 403);

        assert.equal(
            queries.some(
                query => query.sql.includes('BEGIN')
            ),
            false
        );
    }
);

test(
    'PATCH exige motivo na recusa e guarda-o sem espaços exteriores',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'em_analise');

        const semMotivo = await atualizar({
            estado: 'recusado'
        });

        assert.equal(semMotivo.status, 400);

        assert.equal(
            queries.some(
                query => query.sql.includes('UPDATE pedido')
            ),
            false
        );

        const comMotivo = await atualizar({
            estado: 'recusado',
            motivoRecusa: '  Sem licença disponível  '
        });

        assert.equal(comMotivo.status, 200);

        assert.equal(
            comMotivo.body.pedido.motivo_recusa,
            'Sem licença disponível'
        );
    }
);

test(
    'PATCH rejeita data de conclusão fornecida pelo cliente sem alterar o pedido',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'em_execucao');

        const response = await atualizar({
            estado: 'concluido',
            data_conclusao: '2020-01-01T00:00:00.000Z'
        });

        assert.equal(response.status, 400);

        assert.equal(
            queries.some(
                query => query.sql.includes('BEGIN')
            ),
            false
        );
    }
);

test(
    'PATCH rejeita saltos de estado sem executar a atualização',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'pendente');

        const response = await atualizar({
            estado: 'concluido'
        });

        assert.equal(response.status, 409);

        // A transição inválida nunca deve executar UPDATE.
        assert.equal(
            queries.some(
                query => query.sql.includes('UPDATE pedido')
            ),
            false
        );

        // O controlador inicia a transação antes de validar a transição.
        assert.ok(
            queries.some(
                query => query.sql.includes('BEGIN')
            )
        );

        // A transação deve ser revertida.
        assert.ok(
            queries.some(
                query => query.sql.includes('ROLLBACK')
            )
        );

        assert.equal(
            queries.some(
                query => query.sql.includes('COMMIT')
            ),
            false
        );
    }
);

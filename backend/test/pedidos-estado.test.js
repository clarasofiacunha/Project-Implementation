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
    perfil = 'tecnico',
    responsavelId = 42,
    pedidoResponsavelId = null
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
                sql.includes('SELECT id_pedido, estado, id_tecnico') &&
                sql.includes('FOR UPDATE')
            ) {
                return {
                    rows: [{
                        id_pedido: 12,
                        estado: estadoInicial,
                        id_tecnico: pedidoResponsavelId
                    }]
                };
            }

            if (
                sql.includes('SELECT estado') &&
                sql.includes('FOR UPDATE')
            ) {
                return {
                    rows: [{
                        estado: estadoInicial,
                        urgencia: 2,
                        id_tecnico: responsavelId
                    }]
                };
            }

            if (sql.includes('SET id_tecnico = $1')) {
                return {
                    rows: [{
                        id_pedido: parametros[1],
                        id_tecnico: parametros[0]
                    }]
                };
            }

            if (sql.includes('UPDATE pedido')) {
                return {
                    rows: [{
                        id_pedido: 12,
                        id_tecnico: responsavelId,
                        urgencia: parametros[2],
                        estado: parametros[0],
                        motivo_recusa: parametros[1],
                        data_conclusao: parametros[3] ?? null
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

        assumir(id = 12) {
            return request(
                'PATCH',
                `/api/pedidos/${id}/responsavel`,
                { token }
            );
        },

        recusar(body, id = 12) {
            return request(
                'PATCH',
                `/api/pedidos/${id}/estado`,
                { token, body: { ...body, estado: 'recusado' } }
            );
        }
    };
}

// =====================================================
// PATCH /api/pedidos/:id/estado (recusa)
// =====================================================

test(
    'PATCH recusa pedido em análise com motivo sem alterar o responsável',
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

        assert.equal(update.parametros[2], 2);

        assert.ok(
            queries.some(query => query.sql.includes('BEGIN'))
        );

        assert.ok(
            queries.some(query => query.sql.includes('COMMIT'))
        );
    }
);

test(
    'PATCH de recusa exige motivo e rejeita corpos com campos adicionais',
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

    }
);

test(
    'PATCH de recusa rejeita pedidos fora de análise e reverte a transação',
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
    'PATCH de recusa valida o ID e permite o perfil de administrador',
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

        const permitido = await administrador.recusar({
            motivoRecusa: 'Motivo'
        });

        assert.equal(permitido.status, 200);

        assert.equal(
            administrador.queries.some(
                query => query.sql.includes('BEGIN')
            ),
            true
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

        assert.equal(update.parametros.length, 5);
        assert.equal(update.parametros[2], 2);

        assert.ok(
            update.parametros[3] instanceof Date
        );
    }
);

test(
    'PATCH atualiza a urgência sem alterar o técnico responsável',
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

        assert.equal(update.parametros[2], 5);
        assert.equal(update.parametros[3], null);

        assert.doesNotMatch(update.sql, /SET[\s\S]*id_tecnico\s*=/);
        assert.match(update.sql, /urgencia = \$3/);

        assert.match(
            update.sql,
            /COALESCE\(\$4::timestamptz, data_conclusao\)/
        );
    }
);

test(
    'PATCH responsável permite a um técnico assumir um pedido ativo',
    async t => {
        const { assumir, queries } =
            await iniciarServidorComEstado(t, 'em_execucao');

        const response = await assumir();

        assert.equal(response.status, 200);
        assert.equal(response.body.pedido.id_tecnico, 42);

        const update = queries.find(
            query => query.sql.includes('SET id_tecnico = $1')
        );

        assert.ok(update);
        assert.deepEqual(update.parametros, [42, 12]);
    }
);

test(
    'PATCH responsável impede assumir um pedido já atribuído',
    async t => {
        const { assumir, queries } = await iniciarServidorComEstado(
            t,
            'em_analise',
            'tecnico',
            42,
            17
        );

        const response = await assumir();

        assert.equal(response.status, 409);
        assert.equal(response.body.error.code, 'PEDIDO_ALREADY_ASSIGNED');
        assert.equal(
            queries.some(query => query.sql.includes('SET id_tecnico = $1')),
            false
        );
    }
);


test(
    'PATCH estado exige que o técnico tenha assumido o pedido',
    async t => {
        const { atualizar, queries } = await iniciarServidorComEstado(
            t,
            'em_analise',
            'tecnico',
            17
        );

        const response = await atualizar({ estado: 'em_execucao' });

        assert.equal(response.status, 403);
        assert.equal(
            response.body.error.code,
            'REQUEST_NOT_EDITABLE'
        );
        assert.equal(
            queries.some(query => query.sql.includes('UPDATE pedido')),
            false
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
    'PATCH permite administradores apenas enquanto o pedido está em análise',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(
                t,
                'em_analise',
                'administrador'
            );

        const response = await atualizar({
            estado: 'em_execucao'
        });

        assert.equal(response.status, 200);

        assert.equal(
            queries.some(
                query => query.sql.includes('BEGIN')
            ),
            true
        );
    }
);

test(
    'PATCH impede o administrador de alterar pedidos fora de análise',
    async t => {
        const { atualizar, queries } = await iniciarServidorComEstado(
            t,
            'em_execucao',
            'administrador'
        );

        const response = await atualizar({ estado: 'concluido' });

        assert.equal(response.status, 403);
        assert.equal(response.body.error.code, 'REQUEST_NOT_EDITABLE');
        assert.equal(
            queries.some(query => query.sql.includes('UPDATE pedido')),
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

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const {
    authConfig,
    criarToken
} = require('./helpers/auth');

const { iniciarServidor } = require('./helpers/server');

async function iniciarServidorComEstado(t, estadoInicial) {
    const sessionId = randomUUID();

    const utilizador = {
        id_utilizador: 42,
        nome: 'Técnico Teste',
        email: 'tecnico@example.test',
        perfil: 'tecnico'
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
                return { rows: [{ estado: estadoInicial }] };
            }

            if (sql.includes('UPDATE pedido')) {
                return {
                    rows: [{
                        id_pedido: 12,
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
        }
    };
}

test(
    'PATCH conclui pedido e define data_conclusao no servidor',
    async t => {
        const { atualizar, queries } =
            await iniciarServidorComEstado(t, 'em_execucao');

        const response = await atualizar({
            estado: 'concluido'
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.pedido.estado, 'concluido');

        assert.ok(
            Number.isFinite(
                Date.parse(response.body.pedido.data_conclusao)
            )
        );

        const update = queries.find(
            query => query.sql.includes('UPDATE pedido')
        );

        assert.ok(update);
        assert.equal(update.parametros.length, 4);
        assert.ok(update.parametros[3] instanceof Date);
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
            queries.some(query => query.sql.includes('UPDATE pedido')),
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
            queries.some(query => query.sql.includes('BEGIN')),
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

        assert.equal(
            queries.some(query => query.sql.includes('UPDATE pedido')),
            false
        );
    }
);

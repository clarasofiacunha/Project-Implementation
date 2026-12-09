const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

const { createApp } = require('../src/app');
const { loadAuthConfig } = require('../src/config/auth');

const authConfig = loadAuthConfig({
    JWT_SECRET: 'test-only-secret-with-at-least-32-bytes',
    JWT_EXPIRES_IN: '2m'
});

async function iniciarServidor(t, estadoInicial) {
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

            if (sql.includes('SELECT estado') && sql.includes('FOR UPDATE')) {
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

    const app = createApp({ pool, authConfig });
    const server = app.listen(0, '127.0.0.1');

    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));

    await once(server, 'listening');

    const token = jwt.sign(
        {
            sub: String(utilizador.id_utilizador),
            jti: sessionId,
            iat: Math.floor(Date.now() / 1000)
        },
        authConfig.secret,
        {
            algorithm: authConfig.algorithm,
            issuer: authConfig.issuer,
            audience: authConfig.audience,
            expiresIn: authConfig.expiresIn
        }
    );

    return {
        queries,
        async atualizar(body) {
            return fetch(
                `http://127.0.0.1:${server.address().port}/api/pedidos/12/estado`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(body)
                }
            );
        }
    };
}

test('PATCH conclui pedido e define data_conclusao no servidor', async t => {
    const { atualizar, queries } = await iniciarServidor(t, 'em_execucao');
    const response = await atualizar({ estado: 'concluido' });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.pedido.estado, 'concluido');
    assert.ok(Number.isFinite(Date.parse(body.pedido.data_conclusao)));

    const update = queries.find(query => query.sql.includes('UPDATE pedido'));
    assert.ok(update);
    assert.equal(update.parametros.length, 4);
    assert.ok(update.parametros[3] instanceof Date);
});

test('PATCH exige motivo na recusa e guarda-o sem espaços exteriores', async t => {
    const { atualizar, queries } = await iniciarServidor(t, 'em_analise');
    const semMotivo = await atualizar({ estado: 'recusado' });

    assert.equal(semMotivo.status, 400);
    assert.equal(queries.some(query => query.sql.includes('UPDATE pedido')), false);

    const comMotivo = await atualizar({
        estado: 'recusado',
        motivoRecusa: '  Sem licença disponível  '
    });

    assert.equal(comMotivo.status, 200);
    assert.equal((await comMotivo.json()).pedido.motivo_recusa, 'Sem licença disponível');
});

test('PATCH rejeita data de conclusão fornecida pelo cliente sem alterar o pedido', async t => {
    const { atualizar, queries } = await iniciarServidor(t, 'em_execucao');
    const response = await atualizar({
        estado: 'concluido',
        data_conclusao: '2020-01-01T00:00:00.000Z'
    });

    assert.equal(response.status, 400);
    assert.equal(queries.some(query => query.sql.includes('BEGIN')), false);
});

test('PATCH rejeita saltos de estado sem executar a atualização', async t => {
    const { atualizar, queries } = await iniciarServidor(t, 'pendente');
    const response = await atualizar({ estado: 'concluido' });

    assert.equal(response.status, 409);
    assert.equal(queries.some(query => query.sql.includes('UPDATE pedido')), false);
});

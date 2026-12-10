const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

const { createApp } = require('../src/app');
const { loadAuthConfig } = require('../src/config/auth');
const { createTestDatabase } = require('./helpers/database');

const authConfig = loadAuthConfig({
    JWT_SECRET: 'test-only-secret-with-at-least-32-bytes',
    JWT_EXPIRES_IN: '2m'
});

function criarToken(userId, sessionId) {
    return jwt.sign(
        {
            sub: String(userId),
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
}

async function criarUtilizador(client, nome, email, perfil) {
    const { rows: [user] } = await client.query(`
        INSERT INTO utilizador (
            nome, email, palavra_passe, cargo, perfil
        )
        VALUES ($1, $2, 'test-hash', 'Teste', $3)
        RETURNING id_utilizador, nome, perfil
    `, [nome, email, perfil]);

    return user;
}

async function criarSessao(client, userId) {
    const sessionId = randomUUID();

    await client.query(`
        INSERT INTO auth_sessao (
            id_sessao, id_utilizador, expira_em
        )
        VALUES ($1, $2, clock_timestamp() + interval '2 minutes')
    `, [sessionId, userId]);

    return sessionId;
}

async function criarSoftware(client) {
    const { rows: [software] } = await client.query(`
        INSERT INTO software (nome, versao)
        VALUES ('Software Teste', '1.0')
        RETURNING id_software
    `);

    return software.id_software;
}

async function criarPedido(client, colaboradorId, softwareId, estado = 'pendente') {
    const dataCriacao = new Date(Date.now() - 60000);
    const dataConclusao = estado === 'concluido'
        ? new Date()
        : null;

    const { rows: [pedido] } = await client.query(`
        INSERT INTO pedido (
            id_colaborador,
            id_software,
            tipo,
            urgencia,
            estado,
            data_criacao_pedido,
            data_conclusao,
            motivo_recusa
        )
        VALUES ($1, $2, 'instalacao', 3, $3, $4, $5, $6)
        RETURNING id_pedido
    `, [
        colaboradorId,
        softwareId,
        estado,
        dataCriacao,
        dataConclusao,
        estado === 'recusado' ? 'Motivo de teste' : null
    ]);

    return pedido;
}

async function criarAgendamento(client, pedidoId, dataHora, local) {
    await client.query(`
        INSERT INTO agendamento (
            id_pedido,
            id_responsavel,
            tipo,
            data_hora,
            local,
            estado
        )
        VALUES ($1, NULL, 'levantamento', $2, $3, 'agendado')
    `, [pedidoId, dataHora, local]);
}

async function iniciarServidor(t, pool) {
    const app = createApp({ pool, authConfig });
    const server = app.listen(0, '127.0.0.1');

    t.after(() => new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
    }));

    await once(server, 'listening');

    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    return async (method, path, token, body) => {
        const headers = {};

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const options = { method, headers };

        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        const response = await fetch(`${baseUrl}${path}`, options);

        return {
            status: response.status,
            body: await response.json()
        };
    };
}

test('rotas de agendamentos permitem criar e consultar agendamentos', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    // Utilizadores
    const colaborador = await criarUtilizador(
        client,
        'Colaborador Teste',
        'colaborador-agendamentos@example.test',
        'colaborador'
    );

    const tecnico = await criarUtilizador(
        client,
        'Técnico Teste',
        'tecnico-agendamentos@example.test',
        'tecnico'
    );

    const colaboradorSession = await criarSessao(
        client,
        colaborador.id_utilizador
    );

    const tecnicoSession = await criarSessao(
        client,
        tecnico.id_utilizador
    );

    const tokenColaborador = criarToken(
        colaborador.id_utilizador,
        colaboradorSession
    );

    const tokenTecnico = criarToken(
        tecnico.id_utilizador,
        tecnicoSession
    );

    // Pedidos
    const softwareId = await criarSoftware(client);

    const pedido = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId
    );

    const pedidoConcluido = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'concluido'
    );

    const pedidoCancelado = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'cancelado'
    );

    const pedidoRecusado = await criarPedido(
        client,
        colaborador.id_utilizador,
        softwareId,
        'recusado'
    );

    // Agendamentos existentes
    await criarAgendamento(
        client,
        pedido.id_pedido,
        '2027-01-10T10:00:00Z',
        'Sala A'
    );

    await criarAgendamento(
        client,
        pedido.id_pedido,
        '2027-01-12T10:00:00Z',
        'Sala B'
    );

    const request = await iniciarServidor(t, client);

    // 1. Criação de agendamento
    await t.test('técnico consegue criar um agendamento', async () => {
        const response = await request(
            'POST',
            `/api/pedidos/${pedido.id_pedido}/agendamentos`,
            tokenTecnico,
            {
                tipo: 'entrega',
                dataHora: '2027-01-15T10:00:00Z',
                local: 'Sala C'
            }
        );

        assert.equal(response.status, 201);
        assert.equal(
            response.body.mensagem,
            'Agendamento criado com sucesso.'
        );

        const agendamento = response.body.agendamento;

        assert.equal(agendamento.id_pedido, pedido.id_pedido);
        assert.equal(
            agendamento.id_responsavel,
            tecnico.id_utilizador
        );
        assert.equal(agendamento.nome_responsavel, tecnico.nome);
        assert.equal(agendamento.tipo, 'entrega');
        assert.equal(agendamento.local, 'Sala C');
        assert.equal(agendamento.estado, 'agendado');
    });

    // 2. Permissões
    await t.test('colaborador não pode criar agendamentos', async () => {
        const response = await request(
            'POST',
            `/api/pedidos/${pedido.id_pedido}/agendamentos`,
            tokenColaborador,
            {
                tipo: 'levantamento',
                dataHora: '2027-01-20T10:00:00Z',
                local: 'Sala A'
            }
        );

        assert.equal(response.status, 403);
    });

    // 3. Pedido inexistente
    await t.test('devolve 404 quando o pedido não existe', async () => {
        const response = await request(
            'POST',
            '/api/pedidos/2147483647/agendamentos',
            tokenTecnico,
            {
                tipo: 'levantamento',
                dataHora: '2027-01-20T10:00:00Z',
                local: 'Sala A'
            }
        );

        assert.equal(response.status, 404);
    });

    // 4. Pedidos em estados terminais
    await t.test('não permite agendar pedidos concluídos, cancelados ou recusados', async () => {
        const pedidosTerminados = [
            pedidoConcluido,
            pedidoCancelado,
            pedidoRecusado
        ];

        for (const pedidoTerminado of pedidosTerminados) {
            const response = await request(
                'POST',
                `/api/pedidos/${pedidoTerminado.id_pedido}/agendamentos`,
                tokenTecnico,
                {
                    tipo: 'levantamento',
                    dataHora: '2027-01-20T10:00:00Z',
                    local: 'Sala A'
                }
            );

            assert.equal(response.status, 409);
        }
    });

    // 5. Consulta dos agendamentos
    await t.test('técnico consegue consultar os agendamentos por ordem cronológica', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedido.id_pedido}/agendamentos`,
            tokenTecnico
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.agendamentos.length, 3);

        const datas = response.body.agendamentos.map(
            item => new Date(item.data_hora).toISOString()
        );

        assert.deepEqual(datas, [
            '2027-01-10T10:00:00.000Z',
            '2027-01-12T10:00:00.000Z',
            '2027-01-15T10:00:00.000Z'
        ]);

        assert.ok(response.body.agendamentos.every(
            item => item.id_pedido === pedido.id_pedido
        ));
    });

    // 6. Lista vazia
    await t.test('devolve uma lista vazia quando o pedido não tem agendamentos', async () => {
        const pedidoSemAgendamentos = await criarPedido(
            client,
            colaborador.id_utilizador,
            softwareId
        );

        const response = await request(
            'GET',
            `/api/pedidos/${pedidoSemAgendamentos.id_pedido}/agendamentos`,
            tokenTecnico
        );

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, {
            agendamentos: []
        });
    });
});
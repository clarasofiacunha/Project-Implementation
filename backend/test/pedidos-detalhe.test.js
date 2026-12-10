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

const unauthorized = {
    error: {
        code: 'UNAUTHORIZED',
        message: 'Autenticação inválida.'
    }
};

function criarToken(userId, sessionId) {
    const now = Math.floor(Date.now() / 1000);

    return jwt.sign(
        {
            sub: String(userId),
            jti: sessionId,
            iat: now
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
        RETURNING id_utilizador, nome, email, perfil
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

async function criarSoftware(client, nome, versao) {
    const { rows: [software] } = await client.query(`
        INSERT INTO software (nome, versao)
        VALUES ($1, $2)
        RETURNING id_software
    `, [nome, versao]);

    return software.id_software;
}

async function criarPedido(client, dados) {
    const {
        colaboradorId,
        tecnicoId = null,
        softwareId,
        tipo = 'instalacao',
        urgencia = 3,
        estado = 'pendente',
        dataCriacao,
        dataConclusao = null,
        motivoRecusa = null
    } = dados;

    const { rows: [pedido] } = await client.query(`
        INSERT INTO pedido (
            id_colaborador,
            id_tecnico,
            id_software,
            tipo,
            urgencia,
            estado,
            data_criacao_pedido,
            data_conclusao,
            motivo_recusa
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
    `, [
        colaboradorId,
        tecnicoId,
        softwareId,
        tipo,
        urgencia,
        estado,
        dataCriacao,
        dataConclusao,
        motivoRecusa
    ]);

    return pedido;
}

async function criarIntervencao(client, pedidoId, dataHora, descricao) {
    const { rows: [intervencao] } = await client.query(`
        INSERT INTO intervencao (
            id_pedido,
            data_hora,
            descricao
        )
        VALUES ($1, $2, $3)
        RETURNING id_intervencao, id_pedido, data_hora, descricao
    `, [pedidoId, dataHora, descricao]);

    return intervencao;
}

async function criarAgendamento(client, dados) {
    const {
        pedidoId,
        responsavelId = null,
        tipo,
        dataHora,
        local,
        estado = 'agendado'
    } = dados;

    const { rows: [agendamento] } = await client.query(`
        INSERT INTO agendamento (
            id_pedido,
            id_responsavel,
            tipo,
            data_hora,
            local,
            estado
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
    `, [
        pedidoId,
        responsavelId,
        tipo,
        dataHora,
        local,
        estado
    ]);

    return agendamento;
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

        const options = {
            method,
            headers
        };

        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        const response = await fetch(`${baseUrl}${path}`, options);

        const responseBody = response.status === 204
            ? null
            : await response.json();

        return {
            status: response.status,
            body: responseBody
        };
    };
}

test('GET /pedidos/:id devolve os detalhes do pedido e respeita as permissões', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    // UTILIZADORES

    const colaborador = await criarUtilizador(
        client,
        'Colaborador Teste',
        'colaborador-detalhe@example.test',
        'colaborador'
    );

    const segundoColaborador = await criarUtilizador(
        client,
        'Segundo Colaborador',
        'segundo-colaborador-detalhe@example.test',
        'colaborador'
    );

    const tecnico = await criarUtilizador(
        client,
        'Técnico Teste',
        'tecnico-detalhe@example.test',
        'tecnico'
    );

    const administrador = await criarUtilizador(
        client,
        'Administrador Teste',
        'administrador-detalhe@example.test',
        'administrador'
    );

    // SOFTWARE

    const softwareId = await criarSoftware(
        client,
        'Software Detalhe',
        '1.0'
    );

    // SESSÕES

    const colaboradorSession = await criarSessao(
        client,
        colaborador.id_utilizador
    );

    const segundoColaboradorSession = await criarSessao(
        client,
        segundoColaborador.id_utilizador
    );

    const tecnicoSession = await criarSessao(
        client,
        tecnico.id_utilizador
    );

    const administradorSession = await criarSessao(
        client,
        administrador.id_utilizador
    );

    const tokens = {
        colaborador: criarToken(
            colaborador.id_utilizador,
            colaboradorSession
        ),
        segundoColaborador: criarToken(
            segundoColaborador.id_utilizador,
            segundoColaboradorSession
        ),
        tecnico: criarToken(
            tecnico.id_utilizador,
            tecnicoSession
        ),
        administrador: criarToken(
            administrador.id_utilizador,
            administradorSession
        )
    };

    // PEDIDOS DE TESTE

    const pedidoProprio = await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        tecnicoId: tecnico.id_utilizador,
        softwareId,
        urgencia: 3,
        estado: 'pendente',
        dataCriacao: '2026-01-10T10:00:00Z'
    });

    const pedidoAlheio = await criarPedido(client, {
        colaboradorId: segundoColaborador.id_utilizador,
        tecnicoId: null,
        softwareId,
        urgencia: 2,
        estado: 'pendente',
        dataCriacao: '2026-01-11T10:00:00Z'
    });

    const pedidoConcluido = await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        tecnicoId: tecnico.id_utilizador,
        softwareId,
        urgencia: 4,
        estado: 'concluido',
        dataCriacao: '2026-01-12T10:00:00Z',
        dataConclusao: '2026-01-12T12:30:00Z'
    });

    const pedidoRecusado = await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        tecnicoId: tecnico.id_utilizador,
        softwareId,
        urgencia: 2,
        estado: 'recusado',
        dataCriacao: '2026-01-13T10:00:00Z',
        motivoRecusa: 'Pedido fora do âmbito de suporte'
    });

    const pedidoPorRecusar = await criarPedido(client, {
        colaboradorId: colaborador.id_utilizador,
        softwareId,
        urgencia: 3,
        estado: 'em_analise',
        dataCriacao: '2026-01-14T10:00:00Z'
    });

    // INTERVENÇÕES DO PEDIDO PRÓPRIO

    await criarIntervencao(
        client,
        pedidoProprio.id_pedido,
        '2026-01-10T11:00:00Z',
        'Primeira intervenção'
    );

    await criarIntervencao(
        client,
        pedidoProprio.id_pedido,
        '2026-01-10T12:00:00Z',
        'Segunda intervenção'
    );

    // AGENDAMENTOS DO PEDIDO PRÓPRIO

    await criarAgendamento(client, {
        pedidoId: pedidoProprio.id_pedido,
        responsavelId: tecnico.id_utilizador,
        tipo: 'levantamento',
        dataHora: '2026-01-13T10:00:00Z',
        local: 'Sala A',
        estado: 'agendado'
    });

    await criarAgendamento(client, {
        pedidoId: pedidoProprio.id_pedido,
        responsavelId: tecnico.id_utilizador,
        tipo: 'entrega',
        dataHora: '2026-01-14T10:00:00Z',
        local: 'Sala B',
        estado: 'realizado'
    });

    await criarAgendamento(client, {
        pedidoId: pedidoProprio.id_pedido,
        responsavelId: null,
        tipo: 'levantamento',
        dataHora: '2026-01-15T10:00:00Z',
        local: 'Sala C',
        estado: 'cancelado'
    });

    const request = await iniciarServidor(t, client);

    // AUTENTICAÇÃO

    await t.test('GET /pedidos/:id exige autenticação', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`
        );

        assert.equal(response.status, 401);
        assert.deepEqual(response.body, unauthorized);
    });

    await t.test('rejeita tokens inválidos', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            'token-invalido'
        );

        assert.equal(response.status, 401);
        assert.deepEqual(response.body, unauthorized);
    });

    // VALIDAÇÃO DO IDENTIFICADOR

    await t.test('rejeita um identificador não numérico', async () => {
        const response = await request(
            'GET',
            '/api/pedidos/abc',
            tokens.colaborador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita o identificador zero', async () => {
        const response = await request(
            'GET',
            '/api/pedidos/0',
            tokens.colaborador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita um identificador negativo', async () => {
        const response = await request(
            'GET',
            '/api/pedidos/-1',
            tokens.colaborador
        );

        assert.equal(response.status, 400);
    });

    await t.test('rejeita um identificador superior ao limite seguro', async () => {
        const response = await request(
            'GET',
            '/api/pedidos/9007199254740992',
            tokens.colaborador
        );

        assert.equal(response.status, 400);
    });

    // EXISTÊNCIA DO PEDIDO

    await t.test('devolve 404 quando o pedido não existe', async () => {
        const response = await request(
            'GET',
            '/api/pedidos/2147483647',
            tokens.colaborador
        );

        assert.equal(response.status, 404);
        assert.equal(response.body.error.code, 'PEDIDO_NOT_FOUND');
    });

    // AUTORIZAÇÃO

    await t.test('colaborador consegue consultar o seu próprio pedido', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(
            response.body.pedido.id_pedido,
            pedidoProprio.id_pedido
        );
        assert.equal(
            response.body.pedido.id_colaborador,
            colaborador.id_utilizador
        );
    });

    await t.test('colaborador recebe 403 ao consultar pedido alheio', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoAlheio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 403);
        assert.equal(response.body.error.code, 'FORBIDDEN');
    });

    await t.test('não aceita o ID do proprietário enviado na query como prova de autorização', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoAlheio.id_pedido}?id_colaborador=${colaborador.id_utilizador}`,
            tokens.colaborador
        );

        assert.equal(response.status, 403);
        assert.equal(response.body.error.code, 'FORBIDDEN');
    });

    await t.test('técnico consegue consultar pedido de outro colaborador', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoAlheio.id_pedido}`,
            tokens.tecnico
        );

        assert.equal(response.status, 200);
        assert.equal(
            response.body.pedido.id_pedido,
            pedidoAlheio.id_pedido
        );
    });

    await t.test('administrador consegue consultar pedido de outro colaborador', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoAlheio.id_pedido}`,
            tokens.administrador
        );

        assert.equal(response.status, 200);
        assert.equal(
            response.body.pedido.id_pedido,
            pedidoAlheio.id_pedido
        );
    });

    // DADOS DO PEDIDO E RELAÇÕES

    await t.test('devolve os campos do pedido e os dados relacionados', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);

        const pedido = response.body.pedido;

        assert.equal(pedido.id_pedido, pedidoProprio.id_pedido);
        assert.equal(pedido.id_colaborador, colaborador.id_utilizador);
        assert.equal(pedido.id_tecnico, tecnico.id_utilizador);
        assert.equal(pedido.id_software, softwareId);

        assert.equal(pedido.tipo, 'instalacao');
        assert.equal(pedido.urgencia, 3);
        assert.equal(pedido.estado, 'pendente');

        assert.equal(pedido.nome_colaborador, colaborador.nome);
        assert.equal(pedido.nome_tecnico, tecnico.nome);
        assert.equal(pedido.nome_software, 'Software Detalhe');
        assert.equal(pedido.versao_software, '1.0');

        assert.ok(pedido.data_criacao_pedido);
        assert.equal(pedido.data_conclusao, null);
    });

    await t.test('devolve o pedido mesmo quando não tem técnico atribuído', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoAlheio.id_pedido}`,
            tokens.tecnico
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedido.id_tecnico, null);
        assert.equal(response.body.pedido.nome_tecnico, null);
    });

    await t.test('colaborador consegue consultar o motivo de recusa do seu pedido', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoRecusado.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedido.estado, 'recusado');
        assert.equal(
            response.body.pedido.motivo_recusa,
            'Pedido fora do âmbito de suporte'
        );
    });

    await t.test('POST /recusar persiste o motivo visível para o colaborador', async () => {
        const recusa = await request(
            'POST',
            `/api/pedidos/${pedidoPorRecusar.id_pedido}/recusar`,
            tokens.tecnico,
            { motivoRecusa: 'Software não suportado' }
        );

        assert.equal(recusa.status, 200);
        assert.equal(recusa.body.pedido.estado, 'recusado');
        assert.equal(recusa.body.pedido.id_tecnico, tecnico.id_utilizador);
        assert.equal(recusa.body.pedido.motivo_recusa, 'Software não suportado');

        const detalhes = await request(
            'GET',
            `/api/pedidos/${pedidoPorRecusar.id_pedido}`,
            tokens.colaborador
        );
        assert.equal(detalhes.status, 200);
        assert.equal(detalhes.body.pedido.motivo_recusa, 'Software não suportado');
    });

    // DURAÇÃO DE RESOLUÇÃO

    await t.test('calcula a duração de resolução de um pedido concluído', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoConcluido.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);

        const pedido = response.body.pedido;

        assert.equal(pedido.estado, 'concluido');
        assert.ok(pedido.data_conclusao);

        // 2 horas e 30 minutos, em milissegundos.
        assert.equal(
            pedido.duracao_resolucao_ms,
            2.5 * 60 * 60 * 1000
        );
    });

    await t.test('devolve null na duração de um pedido não concluído', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.pedido.estado, 'pendente');
        assert.equal(response.body.pedido.data_conclusao, null);
        assert.equal(response.body.pedido.duracao_resolucao_ms, null);
    });

    // INTERVENÇÕES

    await t.test('devolve as intervenções associadas ao pedido', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.intervencoes.length, 2);

        assert.ok(response.body.intervencoes.every(
            intervencao =>
                intervencao.id_pedido === pedidoProprio.id_pedido
        ));

        assert.deepEqual(
            response.body.intervencoes.map(item => item.descricao),
            [
                'Primeira intervenção',
                'Segunda intervenção'
            ]
        );
    });

    await t.test('ordena as intervenções cronologicamente', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);

        const datas = response.body.intervencoes.map(
            item => new Date(item.data_hora).toISOString()
        );

        assert.deepEqual(datas, [
            '2026-01-10T11:00:00.000Z',
            '2026-01-10T12:00:00.000Z'
        ]);
    });

    // AGENDAMENTOS

    await t.test('devolve os agendamentos associados ao pedido', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.agendamentos.length, 3);

        assert.ok(response.body.agendamentos.every(
            agendamento =>
                agendamento.id_pedido === pedidoProprio.id_pedido
        ));
    });

    await t.test('devolve os tipos e estados definidos no modelo', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);

        assert.deepEqual(
            response.body.agendamentos.map(item => item.tipo),
            ['levantamento', 'entrega', 'levantamento']
        );

        assert.deepEqual(
            response.body.agendamentos.map(item => item.estado),
            ['agendado', 'realizado', 'cancelado']
        );
    });

    await t.test('inclui o responsável do agendamento quando existe', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);

        const agendamentos = response.body.agendamentos;

        assert.equal(
            agendamentos[0].id_responsavel,
            tecnico.id_utilizador
        );

        assert.equal(
            agendamentos[0].nome_responsavel,
            tecnico.nome
        );

        assert.equal(agendamentos[2].id_responsavel, null);
        assert.equal(agendamentos[2].nome_responsavel, null);
    });

    await t.test('ordena os agendamentos cronologicamente', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);

        const datas = response.body.agendamentos.map(
            item => new Date(item.data_hora).toISOString()
        );

        assert.deepEqual(datas, [
            '2026-01-13T10:00:00.000Z',
            '2026-01-14T10:00:00.000Z',
            '2026-01-15T10:00:00.000Z'
        ]);
    });

    // AUSÊNCIA DE DUPLICAÇÕES

    await t.test('não duplica intervenções nem agendamentos pelas relações entre tabelas', async () => {
        const response = await request(
            'GET',
            `/api/pedidos/${pedidoProprio.id_pedido}`,
            tokens.colaborador
        );

        assert.equal(response.status, 200);

        // Existem 2 intervenções e 3 agendamentos.
        // Um JOIN direto entre as duas relações poderia gerar 6 linhas.
        assert.equal(response.body.intervencoes.length, 2);
        assert.equal(response.body.agendamentos.length, 3);

        const idsIntervencoes = response.body.intervencoes.map(
            item => item.id_intervencao
        );

        const idsAgendamentos = response.body.agendamentos.map(
            item => item.id_agendamento
        );

        assert.equal(
            new Set(idsIntervencoes).size,
            idsIntervencoes.length
        );

        assert.equal(
            new Set(idsAgendamentos).size,
            idsAgendamentos.length
        );
    });

    // REGRESSÃO DA ORDEM DAS ROTAS

    await t.test('GET /meus-pedidos continua acessível depois de adicionar GET /:id', async () => {
        const response = await request(
            'GET',
            '/api/pedidos/meus-pedidos',
            tokens.colaborador
        );

        assert.equal(response.status, 200);
    });

    await t.test('GET /todos-pedidos continua acessível depois de adicionar GET /:id', async () => {
        const response = await request(
            'GET',
            '/api/pedidos/todos-pedidos',
            tokens.tecnico
        );

        assert.equal(response.status, 200);
    });
});

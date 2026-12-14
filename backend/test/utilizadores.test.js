const { test } = require('node:test');
const assert = require('node:assert/strict');

const { createTestDatabase } = require('./helpers/database');
const {
    authConfig,
    criarToken,
    criarUtilizador,
    criarSessao
} = require('./helpers/auth');
const { iniciarServidor } = require('./helpers/server');

test('rotas de utilizadores validam dados e permissões', {
    skip: !process.env.TEST_DATABASE_URL && !process.env.REQUIRE_TEST_DATABASE
}, async t => {
    const { client, migrate } = await createTestDatabase(t);
    await migrate();

    const administrador = await criarUtilizador(
        client, 'Administrador Teste', 'admin-utilizadores@example.test', 'administrador'
    );
    const tecnico = await criarUtilizador(
        client, 'Técnico Teste', 'tecnico-utilizadores@example.test', 'tecnico'
    );

    const tokenAdmin = criarToken(
        administrador.id_utilizador,
        await criarSessao(client, administrador.id_utilizador)
    );
    const tokenTecnico = criarToken(
        tecnico.id_utilizador,
        await criarSessao(client, tecnico.id_utilizador)
    );

    const { request } = await iniciarServidor(t, client, authConfig);
    const valido = {
        nome: 'Nova Pessoa',
        email: 'nova.pessoa@example.test',
        palavra_passe: 'segredo-forte',
        perfil: 'colaborador'
    };

    await t.test('as rotas estão montadas e exigem autenticação', async () => {
        assert.equal((await request('GET', '/api/utilizadores')).status, 401);
    });

    await t.test('apenas administradores acedem', async () => {
        assert.equal((await request('GET', '/api/utilizadores', { token: tokenTecnico })).status, 403);
    });

    let criado;
    await t.test('cria um utilizador sem expor o hash', async () => {
        const resposta = await request('POST', '/api/utilizadores', { token: tokenAdmin, body: valido });
        assert.equal(resposta.status, 201);
        assert.equal(resposta.body.email, valido.email);
        assert.equal(resposta.body.cargo, 'por definir');
        assert.equal('palavra_passe' in resposta.body, false);
        criado = resposta.body;
    });

    await t.test('rejeita email duplicado mesmo com outra capitalização', async () => {
        const resposta = await request('POST', '/api/utilizadores', {
            token: tokenAdmin,
            body: { ...valido, email: 'NOVA.PESSOA@example.test' }
        });
        assert.equal(resposta.status, 409);
    });

    await t.test('rejeita perfil inválido e corpo ausente com 400', async () => {
        const perfil = await request('POST', '/api/utilizadores', {
            token: tokenAdmin,
            body: { ...valido, email: 'outra@example.test', perfil: 'chefe' }
        });
        assert.equal(perfil.status, 400);
        assert.equal((await request('POST', '/api/utilizadores', { token: tokenAdmin })).status, 400);
    });

    await t.test('filtra por perfil e rejeita filtros inválidos', async () => {
        const resposta = await request('GET', '/api/utilizadores?perfil=colaborador', { token: tokenAdmin });
        assert.equal(resposta.status, 200);
        assert.deepEqual(resposta.body.map(u => u.id_utilizador), [criado.id_utilizador]);

        assert.equal((await request('GET', '/api/utilizadores?perfil=chefe', { token: tokenAdmin })).status, 400);
        assert.equal((await request('GET', '/api/utilizadores?ativo=talvez', { token: tokenAdmin })).status, 400);
    });

    await t.test('edita os dados de um utilizador e protege o perfil do próprio administrador', async () => {
        const edicao = await request('PATCH', `/api/utilizadores/${criado.id_utilizador}`, {
            token: tokenAdmin,
            body: {
                nome: 'Nova Pessoa Editada',
                email: 'nova.editada@example.test',
                cargo: 'Gestora de projeto',
                perfil: 'tecnico'
            }
        });

        assert.equal(edicao.status, 200);
        assert.equal(edicao.body.nome, 'Nova Pessoa Editada');
        assert.equal(edicao.body.email, 'nova.editada@example.test');
        assert.equal(edicao.body.cargo, 'Gestora de projeto');
        assert.equal(edicao.body.perfil, 'tecnico');

        const duplicado = await request('PATCH', `/api/utilizadores/${criado.id_utilizador}`, {
            token: tokenAdmin,
            body: {
                nome: 'Nova Pessoa Editada',
                email: 'admin-utilizadores@example.test',
                cargo: '',
                perfil: 'tecnico'
            }
        });
        assert.equal(duplicado.status, 409);
        assert.equal(duplicado.body.error.code, 'EMAIL_ALREADY_EXISTS');

        const proprioPerfil = await request('PATCH', `/api/utilizadores/${administrador.id_utilizador}`, {
            token: tokenAdmin,
            body: {
                nome: administrador.nome,
                // criarUtilizador não devolve o email; usar o valor com que foi criado
                email: 'admin-utilizadores@example.test',
                cargo: '',
                perfil: 'colaborador'
            }
        });
        assert.equal(proprioPerfil.status, 409);
        assert.equal(proprioPerfil.body.error.code, 'CANNOT_REMOVE_OWN_ADMIN');
    });

    await t.test('PATCH estado valida o identificador', async () => {
        const idInvalido = await request('PATCH', '/api/utilizadores/abc/estado', {
            token: tokenAdmin, body: { ativo: false }
        });
        assert.equal(idInvalido.status, 400);
        // Erros no formato comum da API: { error: { code, message } }
        assert.deepEqual(idInvalido.body, { error: { code: 'INVALID_ID', message: 'Identificador inválido.' } });

        const proprio = await request('PATCH', `/api/utilizadores/${administrador.id_utilizador}/estado`, {
            token: tokenAdmin, body: { ativo: false }
        });
        assert.equal(proprio.status, 409);

        const inexistente = await request('PATCH', '/api/utilizadores/999999/estado', {
            token: tokenAdmin, body: { ativo: false }
        });
        assert.equal(inexistente.status, 404);

        const desativado = await request('PATCH', `/api/utilizadores/${criado.id_utilizador}/estado`, {
            token: tokenAdmin, body: { ativo: false }
        });
        assert.equal(desativado.status, 200);
        assert.equal(desativado.body.ativo, false);
    });

    await t.test('PATCH palavra-passe valida os dados e guarda um hash argon2', async () => {
        const idInvalido = await request('PATCH', '/api/utilizadores/abc/palavra-passe', {
            token: tokenAdmin, body: { nova_palavra_passe: 'nova-palavra-passe' }
        });
        assert.equal(idInvalido.status, 400);

        const invalida = await request('PATCH', `/api/utilizadores/${tecnico.id_utilizador}/palavra-passe`, {
            token: tokenAdmin, body: { nova_palavra_passe: 12345678 }
        });
        assert.equal(invalida.status, 400);

        const resposta = await request('PATCH', `/api/utilizadores/${tecnico.id_utilizador}/palavra-passe`, {
            token: tokenAdmin, body: { nova_palavra_passe: 'nova-palavra-passe' }
        });
        assert.equal(resposta.status, 200);

        const { rows } = await client.query(
            'SELECT palavra_passe FROM utilizador WHERE id_utilizador = $1',
            [tecnico.id_utilizador]
        );
        assert.match(rows[0].palavra_passe, /^\$argon2/);

        // As sessões abertas antes da reposição deixam de funcionar.
        assert.equal((await request('GET', '/software', { token: tokenTecnico })).status, 401);
    });

    await t.test('o utilizador pode alterar a palavra-passe reposta (opcional)', async () => {
        const login = await request('POST', '/auth/login', {
            body: { email: 'tecnico-utilizadores@example.test', password: 'nova-palavra-passe' }
        });
        assert.equal(login.status, 200);
        const token = login.body.token;

        // Alterar não é obrigatório: a aplicação funciona logo após o login.
        assert.equal((await request('GET', '/software', { token })).status, 200);

        const outraSessao = (await request('POST', '/auth/login', {
            body: { email: 'tecnico-utilizadores@example.test', password: 'nova-palavra-passe' }
        })).body.token;

        const errada = await request('POST', '/auth/alterar-palavra-passe', {
            token, body: { palavra_passe_atual: 'errada-123', nova_palavra_passe: 'definitiva-123' }
        });
        assert.equal(errada.status, 400);
        assert.equal(errada.body.error.code, 'INVALID_CURRENT_PASSWORD');

        const igual = await request('POST', '/auth/alterar-palavra-passe', {
            token, body: { palavra_passe_atual: 'nova-palavra-passe', nova_palavra_passe: 'nova-palavra-passe' }
        });
        assert.equal(igual.status, 400);

        const curta = await request('POST', '/auth/alterar-palavra-passe', {
            token, body: { palavra_passe_atual: 'nova-palavra-passe', nova_palavra_passe: 'curta' }
        });
        assert.equal(curta.status, 400);

        const alterada = await request('POST', '/auth/alterar-palavra-passe', {
            token, body: { palavra_passe_atual: 'nova-palavra-passe', nova_palavra_passe: 'definitiva-123' }
        });
        assert.equal(alterada.status, 200);

        // A sessão atual continua válida; as outras sessões são terminadas.
        assert.equal((await request('GET', '/software', { token })).status, 200);
        assert.equal((await request('GET', '/software', { token: outraSessao })).status, 401);

        const novoLogin = await request('POST', '/auth/login', {
            body: { email: 'tecnico-utilizadores@example.test', password: 'definitiva-123' }
        });
        assert.equal(novoLogin.status, 200);
    });

    await t.test('alterar palavra-passe exige autenticação', async () => {
        const resposta = await request('POST', '/auth/alterar-palavra-passe', {
            body: { palavra_passe_atual: 'x', nova_palavra_passe: 'definitiva-123' }
        });
        assert.equal(resposta.status, 401);
    });
});


const { test } = require('node:test');
const assert = require('node:assert/strict');
const { criarExigirPerfil } = require('../src/middleware/perfis');

function executarMiddleware(middleware, utilizador) {
    const resultado = {
        status: null,
        body: null,
        nextChamado: false
    };

    const req = utilizador === undefined
        ? {}
        : { auth: { user: utilizador } };

    const res = {
        status(codigo) {
            resultado.status = codigo;
            return this;
        },
        json(body) {
            resultado.body = body;
            return this;
        }
    };

    middleware(req, res, () => {
        resultado.nextChamado = true;
    });

    return resultado;
}

test('middleware exige pelo menos um perfil autorizado', () => {
    const exigirPerfil = criarExigirPerfil();

    assert.throws(
        () => exigirPerfil(),
        /pelo menos um perfil autorizado/
    );
});

test('middleware rejeita valores de perfil inválidos na configuração', () => {
    const exigirPerfil = criarExigirPerfil();

    assert.throws(
        () => exigirPerfil('colaborador', 123),
        /pelo menos um perfil autorizado/
    );
});

test('middleware rejeita utilizadores não autenticados com HTTP 401', () => {
    const exigirPerfil = criarExigirPerfil();
    const resultado = executarMiddleware(
        exigirPerfil('colaborador')
    );

    assert.equal(resultado.status, 401);
    assert.deepEqual(resultado.body, {
        error: {
            code: 'UNAUTHORIZED',
            message: 'Utilizador não autenticado.'
        }
    });
    assert.equal(resultado.nextChamado, false);
});

test('middleware rejeita perfis não autorizados com HTTP 403', () => {
    const exigirPerfil = criarExigirPerfil();
    const resultado = executarMiddleware(
        exigirPerfil('administrador'),
        { id_utilizador: 1, perfil: 'colaborador' }
    );

    assert.equal(resultado.status, 403);
    assert.deepEqual(resultado.body, {
        error: {
            code: 'FORBIDDEN',
            message: 'Sem permissões para aceder a este recurso.'
        }
    });
    assert.equal(resultado.nextChamado, false);
});

test('middleware permite acesso ao perfil autorizado', () => {
    const exigirPerfil = criarExigirPerfil();
    const resultado = executarMiddleware(
        exigirPerfil('colaborador'),
        { id_utilizador: 1, perfil: 'colaborador' }
    );

    assert.equal(resultado.status, null);
    assert.equal(resultado.body, null);
    assert.equal(resultado.nextChamado, true);
});

test('middleware permite acesso a qualquer um dos vários perfis autorizados', () => {
    const exigirPerfil = criarExigirPerfil();
    const perfisAutorizados = exigirPerfil(
        'administrador',
        'tecnico'
    );

    for (const perfil of ['administrador', 'tecnico']) {
        const resultado = executarMiddleware(
            perfisAutorizados,
            { id_utilizador: 1, perfil }
        );

        assert.equal(resultado.nextChamado, true);
        assert.equal(resultado.status, null);
    }
});

test('middleware rejeita perfil diferente dos vários perfis autorizados', () => {
    const exigirPerfil = criarExigirPerfil();
    const resultado = executarMiddleware(
        exigirPerfil('administrador', 'tecnico'),
        { id_utilizador: 1, perfil: 'colaborador' }
    );

    assert.equal(resultado.status, 403);
    assert.equal(resultado.nextChamado, false);
});

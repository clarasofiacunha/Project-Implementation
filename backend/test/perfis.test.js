const { test } = require('node:test');
const assert = require('node:assert/strict');
const { criarExigirPerfil } = require('../src/middleware/perfis');

const exigirPerfil = criarExigirPerfil();

function executarMiddleware(middleware, perfil) {
    const resultado = { status: null, body: null, nextChamado: false };

    const req = perfil === undefined
        ? {}
        : { auth: { user: { id_utilizador: 1, perfil } } };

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

test('exige pelo menos um perfil autorizado', () => {
    assert.throws(
        () => exigirPerfil(),
        /pelo menos um perfil autorizado/
    );
});

test('rejeita valores de perfil inválidos na configuração', () => {
    assert.throws(
        () => exigirPerfil('colaborador', 123),
        /pelo menos um perfil autorizado/
    );
});

test('rejeita utilizadores não autenticados com HTTP 401', () => {
    const resultado = executarMiddleware(exigirPerfil('colaborador'));

    assert.equal(resultado.status, 401);
    assert.deepEqual(resultado.body, {
        error: {
            code: 'UNAUTHORIZED',
            message: 'Utilizador não autenticado.'
        }
    });
    assert.equal(resultado.nextChamado, false);
});

test('rejeita perfis não autorizados com HTTP 403', () => {
    const resultado = executarMiddleware(
        exigirPerfil('administrador'),
        'colaborador'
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

test('permite acesso ao perfil autorizado', () => {
    const resultado = executarMiddleware(
        exigirPerfil('colaborador'),
        'colaborador'
    );

    assert.equal(resultado.status, null);
    assert.equal(resultado.body, null);
    assert.equal(resultado.nextChamado, true);
});

test('permite acesso a qualquer um dos vários perfis autorizados', () => {
    const middleware = exigirPerfil('administrador', 'tecnico');

    for (const perfil of ['administrador', 'tecnico']) {
        const resultado = executarMiddleware(middleware, perfil);

        assert.equal(resultado.nextChamado, true);
        assert.equal(resultado.status, null);
    }
});

test('rejeita perfis diferentes dos vários perfis autorizados', () => {
    const resultado = executarMiddleware(
        exigirPerfil('administrador', 'tecnico'),
        'colaborador'
    );

    assert.equal(resultado.status, 403);
    assert.equal(resultado.nextChamado, false);
});

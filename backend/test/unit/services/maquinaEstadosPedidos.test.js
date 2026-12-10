const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    ESTADOS_PEDIDO,
    validarTransicaoPedido
} = require('../../../src/services/maquinaEstadosPedidos');

test('aceita todas as transições definidas para o ciclo de vida', () => {
    const transicoes = [
        ['pendente', 'em_analise'],
        ['pendente', 'cancelado'],
        ['em_analise', 'em_execucao'],
        ['em_analise', 'recusado'],
        ['em_execucao', 'concluido']
    ];

    for (const [estadoAtual, estadoPretendido] of transicoes) {
        const resultado = validarTransicaoPedido(
            estadoAtual,
            estadoPretendido,
            { motivoRecusa: 'Sem autorização' }
        );

        assert.equal(resultado.valida, true);
        assert.equal(resultado.alteracoes.estado, estadoPretendido);
    }
});

test('rejeita saltos de etapa e alterações a partir dos estados finais', () => {
    const transicoesInvalidas = [
        ['pendente', 'em_execucao'],
        ['pendente', 'concluido'],
        ['em_analise', 'concluido'],
        ['em_execucao', 'cancelado'],
        ['concluido', 'pendente'],
        ['cancelado', 'em_analise'],
        ['recusado', 'em_execucao']
    ];

    for (const [estadoAtual, estadoPretendido] of transicoesInvalidas) {
        assert.equal(
            validarTransicaoPedido(estadoAtual, estadoPretendido).valida,
            false,
            `${estadoAtual} -> ${estadoPretendido} deveria ser rejeitada`
        );
    }
});

test('rejeita cancelamento quando a atualização técnica não o permite', () => {
    const resultado = validarTransicaoPedido(
        'pendente',
        'cancelado',
        { permitirCancelamento: false }
    );

    assert.equal(resultado.valida, false);
    assert.equal(resultado.erro.code, 'INVALID_TRANSITION');
});

test('exige um motivo de recusa não vazio e guarda-o normalizado', () => {
    for (const motivoRecusa of [undefined, '', '   ']) {
        const resultado = validarTransicaoPedido(
            'em_analise',
            'recusado',
            { motivoRecusa }
        );

        assert.equal(resultado.valida, false);
        assert.equal(resultado.erro.code, 'MOTIVO_RECUSA_REQUIRED');
    }

    const resultado = validarTransicaoPedido(
        'em_analise',
        'recusado',
        { motivoRecusa: '  Sem licença disponível  ' }
    );

    assert.equal(resultado.valida, true);
    assert.equal(resultado.alteracoes.motivo_recusa, 'Sem licença disponível');
});

test('regista a data de conclusão a partir do relógio do servidor', () => {
    const dataConclusao = new Date('2026-12-09T09:00:00.000Z');
    const resultado = validarTransicaoPedido(
        'em_execucao',
        'concluido',
        { agora: () => dataConclusao }
    );

    assert.equal(resultado.valida, true);
    assert.equal(resultado.alteracoes.data_conclusao, dataConclusao);
});

test('rejeita estados atuais e pretendidos que não pertencem ao enum', () => {
    assert.equal(
        validarTransicaoPedido('desconhecido', 'pendente').erro.code,
        'INVALID_CURRENT_STATE'
    );
    assert.equal(
        validarTransicaoPedido('pendente', 'desconhecido').erro.code,
        'INVALID_TARGET_STATE'
    );
    assert.deepEqual(ESTADOS_PEDIDO, [
        'pendente',
        'em_analise',
        'em_execucao',
        'concluido',
        'cancelado',
        'recusado'
    ]);
});

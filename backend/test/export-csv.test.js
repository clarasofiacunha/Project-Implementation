const test = require('node:test');
const assert = require('node:assert/strict');
const {
    escapeCsvValue,
    toCsv
} = require('../scripts/export-csv');

test('escapeCsvValue protects delimiters, quotes and line breaks', () => {
    assert.equal(escapeCsvValue('normal'), 'normal');
    assert.equal(escapeCsvValue('Equipa;Financeiro'), '"Equipa;Financeiro"');
    assert.equal(escapeCsvValue('Texto "especial"', ';'), '"Texto ""especial"""');
    assert.equal(escapeCsvValue('linha1\nlinha2'), '"linha1\nlinha2"');
    assert.equal(escapeCsvValue(null), '');
    assert.equal(escapeCsvValue(undefined), '');
    assert.equal(escapeCsvValue(123), '123');
    assert.equal(escapeCsvValue(false), 'false');
});

test('toCsv adds UTF-8 BOM and exports explicit field names', () => {
    const csv = toCsv(
        [{ id: 1, nome: 'Joana; Lopes' }],
        [{ name: 'id' }, { name: 'nome' }]
    );

    assert.ok(csv.startsWith('\uFEFF'));
    assert.match(csv, /^\uFEFFid;nome\r\n/);
    assert.ok(csv.includes('1;"Joana; Lopes"'));
});
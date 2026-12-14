// Identificadores recebidos no URL ou na query: inteiro positivo, sem zeros à esquerda
// e dentro do intervalo seguro dos números em JavaScript.
function idValido(valor) {
    return typeof valor === 'string' &&
        /^[1-9]\d*$/.test(valor) &&
        Number.isSafeInteger(Number(valor));
}

module.exports = { idValido };

// Obtém uma ligação exclusiva quando recebe um pg.Pool.
// Se receber um pg.Client ou PoolClient, utiliza a ligação existente.
async function obterLigacao(pool) {
    if (
        typeof pool.connect === 'function' &&
        typeof pool.totalCount === 'number'
    ) {
        return {
            client: await pool.connect(),
            ownsClient: true
        };
    }

    return {
        client: pool,
        ownsClient: false
    };
}

// Abre uma transação (BEGIN) numa ligação exclusiva.
// Devolve o client e as operações para confirmar, reverter e libertar a ligação.
async function iniciarTransacao(pool) {
    const { client, ownsClient } = await obterLigacao(pool);
    let ativa = false;

    function libertar() {
        if (ownsClient && typeof client.release === 'function') client.release();
    }

    try {
        await client.query('BEGIN');
        ativa = true;
    } catch (error) {
        libertar();
        throw error;
    }

    return {
        client,
        async confirmar() {
            await client.query('COMMIT');
            ativa = false;
        },
        async reverter() {
            await client.query('ROLLBACK');
            ativa = false;
        },
        // Para usar no catch: reverte só se a transação ainda estiver aberta e regista falhas do ROLLBACK.
        async reverterSeAtiva(mensagemErro = 'Erro ao reverter a transação:') {
            if (!ativa) return;
            try {
                await client.query('ROLLBACK');
                ativa = false;
            } catch (rollbackError) {
                console.error(mensagemErro, rollbackError.message);
            }
        },
        libertar
    };
}

module.exports = { obterLigacao, iniciarTransacao };


-- Up Migration

-- Impede escritas durante a verificação de emails duplicados
-- e a criação do índice único.
LOCK TABLE utilizador IN SHARE ROW EXCLUSIVE MODE;

-- Verifica se existem emails duplicados,
-- ignorando diferenças entre maiúsculas e minúsculas.
DO $$
BEGIN
    IF EXISTS (
        SELECT lower(email)
        FROM utilizador
        GROUP BY lower(email)
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Existem emails duplicados sem distinção de capitalização; resolver as colisões antes de repetir a migration.';
    END IF;
END;
$$;

-- Garante que não existem emails duplicados,
-- independentemente de maiúsculas ou minúsculas.
CREATE UNIQUE INDEX idx_utilizador_email_lower
    ON utilizador (lower(email));

-- Cria a tabela de sessões de autenticação.
CREATE TABLE auth_sessao (
    id_sessao UUID PRIMARY KEY,
    id_utilizador UUID NOT NULL
        REFERENCES utilizador (id_utilizador),
    criada_em TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    expira_em TIMESTAMPTZ NOT NULL,
    revogada_em TIMESTAMPTZ,

    CONSTRAINT auth_sessao_expiracao
        CHECK (expira_em > criada_em),

    CONSTRAINT auth_sessao_revogacao
        CHECK (revogada_em IS NULL OR revogada_em >= criada_em)
);

-- Índices para otimizar as consultas às sessões.
CREATE INDEX idx_auth_sessao_utilizador
    ON auth_sessao (id_utilizador);

CREATE INDEX idx_auth_sessao_expiracao
    ON auth_sessao (expira_em);


-- Down Migration

-- Remove a tabela de sessões e os respetivos índices.
DROP TABLE IF EXISTS auth_sessao;

-- Remove o índice de email único.
DROP INDEX IF EXISTS idx_utilizador_email_lower;

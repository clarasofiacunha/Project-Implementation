-- Up Migration

-- Impede escritas entre a deteção de colisões e a criação do índice.
LOCK TABLE utilizador IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT lower(email) FROM utilizador
        GROUP BY lower(email) HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Existem emails duplicados sem distinção de capitalização; resolver as colisões antes de repetir a migration.';
    END IF;
END;
$$;

CREATE UNIQUE INDEX idx_utilizador_email_lower ON utilizador (lower(email));

CREATE TABLE auth_sessao (
    id_sessao UUID PRIMARY KEY,
    id_utilizador INTEGER NOT NULL REFERENCES utilizador (id_utilizador),
    criada_em TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    expira_em TIMESTAMPTZ NOT NULL,
    revogada_em TIMESTAMPTZ,
    CONSTRAINT auth_sessao_expiracao CHECK (expira_em > criada_em),
    CONSTRAINT auth_sessao_revogacao CHECK (revogada_em IS NULL OR revogada_em >= criada_em)
);

CREATE INDEX idx_auth_sessao_utilizador ON auth_sessao (id_utilizador);
CREATE INDEX idx_auth_sessao_expiracao ON auth_sessao (expira_em);

-- Down Migration

DROP TABLE auth_sessao;
DROP INDEX idx_utilizador_email_lower;

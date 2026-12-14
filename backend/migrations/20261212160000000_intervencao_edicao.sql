-- Up Migration

ALTER TABLE intervencao
    ADD COLUMN data_edicao TIMESTAMPTZ;

-- Down Migration

ALTER TABLE intervencao
    DROP COLUMN IF EXISTS data_edicao;

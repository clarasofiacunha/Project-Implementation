-- Up Migration

CREATE INDEX idx_pedido_ativos
    ON pedido (urgencia DESC, data_criacao_pedido DESC)
    WHERE estado IN ('pendente', 'em_analise', 'em_execucao');

ALTER TABLE pedido
    DROP CONSTRAINT pedido_recusa_com_motivo,
    ADD CONSTRAINT pedido_motivo_recusa_consistente
        CHECK (
            (
                estado = 'recusado'
                AND btrim(COALESCE(motivo_recusa, '')) <> ''
            )
            OR (
                estado <> 'recusado'
                AND motivo_recusa IS NULL
            )
        );

-- Down Migration

ALTER TABLE pedido
    DROP CONSTRAINT pedido_motivo_recusa_consistente,
    ADD CONSTRAINT pedido_recusa_com_motivo
        CHECK (estado <> 'recusado' OR motivo_recusa IS NOT NULL);

DROP INDEX idx_pedido_ativos;

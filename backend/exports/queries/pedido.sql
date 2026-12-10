SELECT
    id_pedido,
    id_colaborador,
    id_tecnico,
    id_software,
    tipo::text AS tipo,
    urgencia::text AS urgencia,
    estado::text AS estado,
    motivo_recusa,
    to_char(
        data_criacao_pedido AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ) AS data_criacao_pedido,
    CASE
        WHEN data_conclusao IS NULL THEN NULL
        ELSE to_char(
            data_conclusao AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        )
    END AS data_conclusao
FROM pedido
ORDER BY data_criacao_pedido, id_pedido;

SELECT
    id_agendamento,
    id_pedido,
    id_responsavel,
    tipo::text AS tipo,
    to_char(
        data_hora AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ) AS data_hora,
    local,
    estado::text AS estado
FROM agendamento
ORDER BY data_hora, id_agendamento;

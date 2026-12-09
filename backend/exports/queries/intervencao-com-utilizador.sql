SELECT
    id_intervencao,
    id_pedido,
    id_utilizador,
    to_char(
        data_hora AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ) AS data_hora,
    descricao
FROM intervencao
ORDER BY data_hora, id_intervencao;

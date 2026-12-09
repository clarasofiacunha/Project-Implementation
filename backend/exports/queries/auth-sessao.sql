SELECT
    id_sessao,
    id_utilizador,
    to_char(
        criada_em AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ) AS criada_em,
    to_char(
        expira_em AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ) AS expira_em,
    CASE
        WHEN revogada_em IS NULL THEN NULL
        ELSE to_char(
            revogada_em AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        )
    END AS revogada_em
FROM auth_sessao
ORDER BY criada_em, id_sessao;

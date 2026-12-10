SELECT
    id_software,
    nome::text AS nome,
    versao
FROM software
ORDER BY id_software;

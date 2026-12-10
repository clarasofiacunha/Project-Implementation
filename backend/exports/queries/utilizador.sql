SELECT
    id_utilizador,
    nome,
    email,
    cargo,
    equipa,
    setor,
    perfil::text AS perfil,
    ativo
FROM utilizador
ORDER BY id_utilizador;

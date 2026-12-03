-- Development and test data only. Do not run this seed in production.
-- All seed accounts use the same test-only bcrypt hash.

BEGIN;

INSERT INTO utilizador (
    nome,
    email,
    palavra_passe,
    cargo,
    equipa,
    setor,
    perfil,
    ativo
)
VALUES
    ('Marta Silva', 'seed.marta@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Analista', 'Finanças', 'Operações', 'colaborador', TRUE),
    ('Tiago Costa', 'seed.tiago@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Gestor', 'Recursos Humanos', 'Pessoas', 'colaborador', TRUE),
    ('Inês Rocha', 'seed.ines@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Assistente', 'Jurídico', 'Conformidade', 'colaborador', TRUE),
    ('Daniel Ferreira', 'seed.daniel@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Técnico de suporte', 'IT Support', 'Tecnologia', 'tecnico', TRUE),
    ('Sofia Mendes', 'seed.sofia@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Técnica de suporte', 'IT Support', 'Tecnologia', 'tecnico', TRUE),
    ('Admin Seed', 'seed.admin@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Administrador', 'IT Support', 'Tecnologia', 'administrador', TRUE)
ON CONFLICT (email) DO UPDATE
SET nome = EXCLUDED.nome,
    palavra_passe = EXCLUDED.palavra_passe,
    cargo = EXCLUDED.cargo,
    equipa = EXCLUDED.equipa,
    setor = EXCLUDED.setor,
    perfil = EXCLUDED.perfil,
    ativo = EXCLUDED.ativo;

WITH catalogo (nome, versao) AS (
    VALUES
        ('Microsoft 365', '2026'),
        ('Visual Studio Code', '1.105'),
        ('Power BI Desktop', '2.150'),
        ('Adobe Acrobat Reader', '2025'),
        ('Zoom Workplace', '6.6'),
        ('Jira', '10.3')
)
INSERT INTO software (nome, versao)
SELECT catalogo.nome, catalogo.versao
FROM catalogo
WHERE NOT EXISTS (
    SELECT 1
    FROM software existente
    WHERE existente.nome = catalogo.nome
      AND existente.versao IS NOT DISTINCT FROM catalogo.versao
);

WITH pedidos_seed (
    id_pedido,
    email_colaborador,
    email_tecnico,
    nome_software,
    versao_software,
    tipo,
    urgencia,
    estado,
    motivo_recusa,
    dias_atras
) AS (
    VALUES
        (1008, 'seed.marta@example.test', NULL, 'Microsoft 365', '2026', 'instalacao', 3, 'pendente', NULL, 2),
        (1009, 'seed.tiago@example.test', 'seed.daniel@example.test', 'Visual Studio Code', '1.105', 'ativacao', 4, 'em_analise', NULL, 4),
        (1010, 'seed.ines@example.test', 'seed.sofia@example.test', 'Power BI Desktop', '2.150', 'instalacao', 5, 'em_execucao', NULL, 1),
        (1011, 'seed.marta@example.test', 'seed.daniel@example.test', 'Adobe Acrobat Reader', '2025', 'instalacao', 2, 'concluido', NULL, 12),
        (1012, 'seed.tiago@example.test', 'seed.sofia@example.test', 'Zoom Workplace', '6.6', 'ativacao', 1, 'recusado', 'Licença indisponível para este perfil.', 8),
        (1013, 'seed.ines@example.test', 'seed.daniel@example.test', 'Jira', '10.3', 'instalacao', 2, 'cancelado', NULL, 20),
        (1014, 'seed.marta@example.test', NULL, 'Microsoft 365', '2026', 'ativacao', 4, 'pendente', NULL, 1),
        (1015, 'seed.tiago@example.test', 'seed.daniel@example.test', 'Visual Studio Code', '1.105', 'instalacao', 3, 'em_analise', NULL, 5),
        (1016, 'seed.ines@example.test', 'seed.sofia@example.test', 'Power BI Desktop', '2.150', 'ativacao', 5, 'em_execucao', NULL, 2),
        (1017, 'seed.marta@example.test', 'seed.daniel@example.test', 'Adobe Acrobat Reader', '2025', 'instalacao', 3, 'concluido', NULL, 7),
        (1018, 'seed.tiago@example.test', 'seed.sofia@example.test', 'Zoom Workplace', '6.6', 'instalacao', 4, 'recusado', 'Pedido fora do catálogo aprovado para a equipa.', 11),
        (1019, 'seed.ines@example.test', NULL, 'Jira', '10.3', 'ativacao', 2, 'pendente', NULL, 3),
        (1020, 'seed.marta@example.test', 'seed.daniel@example.test', 'Zoom Workplace', '6.6', 'instalacao', 4, 'em_analise', NULL, 6),
        (1021, 'seed.tiago@example.test', 'seed.sofia@example.test', 'Microsoft 365', '2026', 'ativacao', 5, 'em_execucao', NULL, 3),
        (1022, 'seed.ines@example.test', 'seed.daniel@example.test', 'Visual Studio Code', '1.105', 'instalacao', 1, 'concluido', NULL, 14),
        (1023, 'seed.marta@example.test', NULL, 'Adobe Acrobat Reader', '2025', 'ativacao', 2, 'cancelado', NULL, 9),
        (1024, 'seed.tiago@example.test', 'seed.daniel@example.test', 'Power BI Desktop', '2.150', 'instalacao', 3, 'pendente', NULL, 1),
        (1025, 'seed.ines@example.test', 'seed.sofia@example.test', 'Zoom Workplace', '6.6', 'ativacao', 4, 'em_analise', NULL, 4),
        (1026, 'seed.marta@example.test', 'seed.daniel@example.test', 'Jira', '10.3', 'instalacao', 5, 'concluido', NULL, 18),
        (1027, 'seed.tiago@example.test', 'seed.sofia@example.test', 'Adobe Acrobat Reader', '2025', 'ativacao', 2, 'recusado', 'A aprovação da licença necessária não foi concedida.', 10)
),
pedidos_resolvidos AS (
    SELECT
        pedido_seed.id_pedido,
        colaborador.id_utilizador AS id_colaborador,
        tecnico.id_utilizador AS id_tecnico,
        software.id_software,
        pedido_seed.tipo::tipo_pedido AS tipo,
        pedido_seed.urgencia,
        pedido_seed.estado::estado_pedido AS estado,
        pedido_seed.motivo_recusa,
        now() - pedido_seed.dias_atras * interval '1 day' AS data_criacao_pedido,
        CASE
            WHEN pedido_seed.estado = 'concluido'
            THEN now() - pedido_seed.dias_atras * interval '1 day' + interval '4 hours'
            ELSE NULL
        END AS data_conclusao
    FROM pedidos_seed pedido_seed
    JOIN utilizador colaborador
      ON colaborador.email = pedido_seed.email_colaborador
    LEFT JOIN utilizador tecnico
      ON tecnico.email = pedido_seed.email_tecnico
    JOIN LATERAL (
        SELECT existente.id_software
        FROM software existente
        WHERE existente.nome = pedido_seed.nome_software
          AND existente.versao IS NOT DISTINCT FROM pedido_seed.versao_software
        ORDER BY existente.id_software
        LIMIT 1
    ) software ON TRUE
)
INSERT INTO pedido (
    id_pedido,
    id_colaborador,
    id_tecnico,
    id_software,
    tipo,
    urgencia,
    estado,
    motivo_recusa,
    data_criacao_pedido,
    data_conclusao
)
OVERRIDING SYSTEM VALUE
SELECT
    id_pedido,
    id_colaborador,
    id_tecnico,
    id_software,
    tipo,
    urgencia,
    estado,
    motivo_recusa,
    data_criacao_pedido,
    data_conclusao
FROM pedidos_resolvidos
ON CONFLICT (id_pedido) DO NOTHING;

SELECT setval(
    pg_get_serial_sequence('pedido', 'id_pedido'),
    (SELECT MAX(id_pedido) FROM pedido),
    TRUE
);

COMMIT;

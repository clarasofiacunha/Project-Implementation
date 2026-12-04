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
    ('Daniel Ferreira', 'seed.daniel@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Técnico de Suporte', 'IT Support', 'Tecnologia', 'tecnico', TRUE),
    ('Sofia Mendes', 'seed.sofia@example.test', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Técnico de Suporte', 'IT Support', 'Tecnologia', 'tecnico', TRUE),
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
SELECT catalogo.nome::nome_software, catalogo.versao
FROM catalogo
WHERE NOT EXISTS (
    SELECT 1
    FROM software existente
    WHERE existente.nome::text = catalogo.nome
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
        ('00000000-0000-4000-8000-000000001008', 'seed.marta@example.test', NULL, 'Microsoft 365', '2026', 'instalacao', 3, 'pendente', NULL, 2),
        ('00000000-0000-4000-8000-000000001009', 'seed.tiago@example.test', 'seed.daniel@example.test', 'Visual Studio Code', '1.105', 'ativacao', 4, 'em_analise', NULL, 4),
        ('00000000-0000-4000-8000-000000001010', 'seed.ines@example.test', 'seed.sofia@example.test', 'Power BI Desktop', '2.150', 'instalacao', 5, 'em_execucao', NULL, 1),
        ('00000000-0000-4000-8000-000000001011', 'seed.marta@example.test', 'seed.daniel@example.test', 'Adobe Acrobat Reader', '2025', 'instalacao', 2, 'concluido', NULL, 12),
        ('00000000-0000-4000-8000-000000001012', 'seed.tiago@example.test', 'seed.sofia@example.test', 'Zoom Workplace', '6.6', 'ativacao', 1, 'recusado', 'Licença indisponível para este perfil.', 8),
        ('00000000-0000-4000-8000-000000001013', 'seed.ines@example.test', 'seed.daniel@example.test', 'Jira', '10.3', 'instalacao', 2, 'cancelado', NULL, 20),
        ('00000000-0000-4000-8000-000000001014', 'seed.marta@example.test', NULL, 'Microsoft 365', '2026', 'ativacao', 4, 'pendente', NULL, 1),
        ('00000000-0000-4000-8000-000000001015', 'seed.tiago@example.test', 'seed.daniel@example.test', 'Visual Studio Code', '1.105', 'instalacao', 3, 'em_analise', NULL, 5),
        ('00000000-0000-4000-8000-000000001016', 'seed.ines@example.test', 'seed.sofia@example.test', 'Power BI Desktop', '2.150', 'ativacao', 5, 'em_execucao', NULL, 2),
        ('00000000-0000-4000-8000-000000001017', 'seed.marta@example.test', 'seed.daniel@example.test', 'Adobe Acrobat Reader', '2025', 'instalacao', 3, 'concluido', NULL, 7),
        ('00000000-0000-4000-8000-000000001018', 'seed.tiago@example.test', 'seed.sofia@example.test', 'Zoom Workplace', '6.6', 'instalacao', 4, 'recusado', 'Pedido fora do catálogo aprovado para a equipa.', 11),
        ('00000000-0000-4000-8000-000000001019', 'seed.ines@example.test', NULL, 'Jira', '10.3', 'ativacao', 2, 'pendente', NULL, 3),
        ('00000000-0000-4000-8000-000000001020', 'seed.marta@example.test', 'seed.daniel@example.test', 'Zoom Workplace', '6.6', 'instalacao', 4, 'em_analise', NULL, 6),
        ('00000000-0000-4000-8000-000000001021', 'seed.tiago@example.test', 'seed.sofia@example.test', 'Microsoft 365', '2026', 'ativacao', 5, 'em_execucao', NULL, 3),
        ('00000000-0000-4000-8000-000000001022', 'seed.ines@example.test', 'seed.daniel@example.test', 'Visual Studio Code', '1.105', 'instalacao', 1, 'concluido', NULL, 14),
        ('00000000-0000-4000-8000-000000001023', 'seed.marta@example.test', NULL, 'Adobe Acrobat Reader', '2025', 'ativacao', 2, 'cancelado', NULL, 9),
        ('00000000-0000-4000-8000-000000001024', 'seed.tiago@example.test', 'seed.daniel@example.test', 'Power BI Desktop', '2.150', 'instalacao', 3, 'pendente', NULL, 1),
        ('00000000-0000-4000-8000-000000001025', 'seed.ines@example.test', 'seed.sofia@example.test', 'Zoom Workplace', '6.6', 'ativacao', 4, 'em_analise', NULL, 4),
        ('00000000-0000-4000-8000-000000001026', 'seed.marta@example.test', 'seed.daniel@example.test', 'Jira', '10.3', 'instalacao', 5, 'concluido', NULL, 18),
        ('00000000-0000-4000-8000-000000001027', 'seed.tiago@example.test', 'seed.sofia@example.test', 'Adobe Acrobat Reader', '2025', 'ativacao', 2, 'recusado', 'A aprovação da licença necessária não foi concedida.', 10)
),
pedidos_resolvidos AS (
    SELECT
        pedido_seed.id_pedido::uuid AS id_pedido,
        colaborador.id_utilizador AS id_colaborador,
        tecnico.id_utilizador AS id_tecnico,
        software.id_software,
        pedido_seed.tipo::tipo_pedido AS tipo,
        pedido_seed.urgencia::text::urgencia AS urgencia,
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
        WHERE existente.nome::text = pedido_seed.nome_software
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

INSERT INTO intervencao (
    id_intervencao,
    id_pedido,
    id_utilizador,
    data_hora,
    descricao
)
VALUES
    ('00000000-0000-4000-8000-000000002001', '00000000-0000-4000-8000-000000001008', (SELECT id_utilizador FROM utilizador WHERE email = 'seed.daniel@example.test'), now() - interval '1 day', 'Pedido validado e encaminhado para preparação.'),
    ('00000000-0000-4000-8000-000000002002', '00000000-0000-4000-8000-000000001009', (SELECT id_utilizador FROM utilizador WHERE email = 'seed.daniel@example.test'), now() - interval '3 days', 'Verificadas as permissões necessárias para a ativação.'),
    ('00000000-0000-4000-8000-000000002003', '00000000-0000-4000-8000-000000001009', (SELECT id_utilizador FROM utilizador WHERE email = 'seed.daniel@example.test'), now() - interval '2 days', 'Ativação concluída com sucesso.'),
    ('00000000-0000-4000-8000-000000002004', '00000000-0000-4000-8000-000000001010', (SELECT id_utilizador FROM utilizador WHERE email = 'seed.sofia@example.test'), now() - interval '20 hours', 'Instalação iniciada no equipamento do utilizador.'),
    ('00000000-0000-4000-8000-000000002005', '00000000-0000-4000-8000-000000001011', (SELECT id_utilizador FROM utilizador WHERE email = 'seed.daniel@example.test'), now() - interval '12 days' + interval '2 hours', 'Software instalado e validado com o colaborador.'),
    ('00000000-0000-4000-8000-000000002006', '00000000-0000-4000-8000-000000001018', (SELECT id_utilizador FROM utilizador WHERE email = 'seed.sofia@example.test'), now() - interval '10 days', 'Pedido analisado; catálogo não aprovado para esta equipa.')
ON CONFLICT (id_intervencao) DO NOTHING;

INSERT INTO agendamento (
    id_agendamento,
    id_pedido,
    id_responsavel,
    tipo,
    data_hora,
    local,
    estado
)
VALUES
    (
        '00000000-0000-4000-8000-000000003001',
        '00000000-0000-4000-8000-000000001008',
        (SELECT id_utilizador FROM utilizador WHERE email = 'seed.daniel@example.test'),
        'levantamento',
        now() + interval '1 day',
        'Receção - Edifício A',
        'agendado'
    ),
    (
        '00000000-0000-4000-8000-000000003002',
        '00000000-0000-4000-8000-000000001009',
        (SELECT id_utilizador FROM utilizador WHERE email = 'seed.sofia@example.test'),
        'entrega',
        now() + interval '2 days',
        'Escritório do colaborador',
        'agendado'
    ),
    (
        '00000000-0000-4000-8000-000000003003',
        '00000000-0000-4000-8000-000000001011',
        (SELECT id_utilizador FROM utilizador WHERE email = 'seed.daniel@example.test'),
        'entrega',
        now() - interval '11 days',
        'Receção - Edifício A',
        'realizado'
    ),
    (
        '00000000-0000-4000-8000-000000003004',
        '00000000-0000-4000-8000-000000001012',
        (SELECT id_utilizador FROM utilizador WHERE email = 'seed.sofia@example.test'),
        'levantamento',
        now() - interval '7 days',
        'Receção - Edifício B',
        'cancelado'
    )
ON CONFLICT (id_agendamento) DO NOTHING;

COMMIT;

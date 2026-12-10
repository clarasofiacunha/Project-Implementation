-- Dados fictícios

BEGIN;

DROP TABLE IF EXISTS seed_pedidos_gerados;
DROP TABLE IF EXISTS seed_intervencoes_geradas;
DROP TABLE IF EXISTS seed_intervencoes_segunda;


-- Eliminar primeiro os registos dependentes dos pedidos.

DELETE FROM intervencao
WHERE id_pedido IN (
    SELECT id_pedido
    FROM pedido
    WHERE id_colaborador IN (
        SELECT id_utilizador
        FROM utilizador
        WHERE email LIKE 'seed.%@example.test'
    )
    OR id_tecnico IN (
        SELECT id_utilizador
        FROM utilizador
        WHERE email LIKE 'seed.%@example.test'
    )
);

DELETE FROM agendamento
WHERE id_pedido IN (
    SELECT id_pedido
    FROM pedido
    WHERE id_colaborador IN (
        SELECT id_utilizador
        FROM utilizador
        WHERE email LIKE 'seed.%@example.test'
    )
    OR id_tecnico IN (
        SELECT id_utilizador
        FROM utilizador
        WHERE email LIKE 'seed.%@example.test'
    )
);

-- Eliminar os pedidos

DELETE FROM pedido
WHERE id_colaborador IN (
    SELECT id_utilizador FROM utilizador
    WHERE lower(email) LIKE 'seed.%@example.test'
)
OR id_tecnico IN (
    SELECT id_utilizador FROM utilizador
    WHERE lower(email) LIKE 'seed.%@example.test'
);

DO $$
BEGIN
    IF to_regclass('public.auth_sessao') IS NOT NULL THEN
        DELETE FROM auth_sessao
        WHERE id_utilizador IN (
            SELECT id_utilizador FROM utilizador
            WHERE lower(email) LIKE 'seed.%@example.test'
        );
    END IF;
END;
$$;

INSERT INTO utilizador (nome, email, palavra_passe, cargo, equipa, setor, perfil, ativo)
VALUES
('Marta Silva','seed.marta@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Finanças','Operações','colaborador',TRUE),
('Tiago Costa','seed.tiago@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Recursos Humanos','Pessoas','colaborador',TRUE),
('Inês Rocha','seed.ines@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Jurídico','Conformidade','colaborador',TRUE),
('André Santos','seed.andre@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Finanças','Operações','colaborador',TRUE),
('Beatriz Lima','seed.beatriz@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Comercial','Comercial','colaborador',TRUE),
('Bruno Alves','seed.bruno@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Comercial','Comercial','colaborador',TRUE),
('Carolina Dias','seed.carolina@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Designer','Marketing','Produto','colaborador',TRUE),
('Carlos Neves','seed.carlos@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Suporte ao Cliente','Operações','colaborador',TRUE),
('Daniela Tavares','seed.daniela@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Suporte ao Cliente','Operações','colaborador',TRUE),
('Duarte Martins','seed.duarte@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Produto','Tecnologia','colaborador',TRUE),
('Eva Carvalho','seed.eva@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Dados','Dados e Analytics','Tecnologia','colaborador',TRUE),
('Fábio Pires','seed.fabio@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Engenharia','Tecnologia','colaborador',TRUE),
('Francisca Gomes','seed.francisca@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Jurídico','Conformidade','colaborador',TRUE),
('Gabriel Sousa','seed.gabriel@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Comercial','Comercial','colaborador',TRUE),
('Helena Vieira','seed.helena@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Recursos Humanos','Pessoas','colaborador',TRUE),
('Hugo Faria','seed.hugo@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Segurança','Conformidade','colaborador',TRUE),
('Joana Lopes','seed.joana@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Designer','Marketing','Produto','colaborador',TRUE),
('Leonor Cunha','seed.leonor@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor de Produto','Produto','Produto','colaborador',TRUE),
('Lucas Pereira','seed.lucas@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Técnico de Suporte','IT Support','Operações','colaborador',TRUE),
('Manuela Ramos','seed.manuela@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Finanças','Financeiro','colaborador',TRUE),
('Nuno Barros','seed.nuno@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de QA','QA','Tecnologia','colaborador',TRUE),
('Daniel Ferreira','seed.daniel@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Técnico de Suporte','IT Support','Tecnologia','tecnico',TRUE),
('Sofia Mendes','seed.sofia@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Técnico de Suporte','IT Support','Tecnologia','tecnico',TRUE),
('Ricardo Baptista','seed.ricardo@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Técnico de Suporte','IT Support','Tecnologia','tecnico',TRUE),
('Admin Seed','seed.admin@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Administrador','IT Support','Tecnologia','administrador',TRUE)
ON CONFLICT (email) DO UPDATE SET
nome=EXCLUDED.nome, palavra_passe=EXCLUDED.palavra_passe,
cargo=EXCLUDED.cargo, equipa=EXCLUDED.equipa, setor=EXCLUDED.setor,
perfil=EXCLUDED.perfil, ativo=EXCLUDED.ativo;

DO $$
BEGIN
    IF to_regtype('public.nome_software') IS NOT NULL THEN
        EXECUTE $seed$
            WITH catalogo(nome, versao) AS (
                VALUES
                ('Microsoft 365','2026'),('Visual Studio Code','1.105'),
                ('Power BI Desktop','2.150'),('Adobe Acrobat Reader','2025'),
                ('Zoom Workplace','6.6'),('Jira','10.3'),
                ('Confluence','8.9'),('GitHub Desktop','3.5'),
                ('Figma','2025'),('Notion','2025'),
                ('Slack','4.46'),('Docker Desktop','4.45')
            )
            INSERT INTO software (nome, versao)
            SELECT c.nome::nome_software, c.versao FROM catalogo c
            WHERE NOT EXISTS (
                SELECT 1 FROM software s
                WHERE s.nome=c.nome::nome_software
                  AND s.versao IS NOT DISTINCT FROM c.versao
            )
        $seed$;
    ELSE
        WITH catalogo(nome, versao) AS (
            VALUES
            ('Microsoft 365','2026'),('Visual Studio Code','1.105'),
            ('Power BI Desktop','2.150'),('Adobe Acrobat Reader','2025'),
            ('Zoom Workplace','6.6'),('Jira','10.3'),
            ('Confluence','8.9'),('GitHub Desktop','3.5'),
            ('Figma','2025'),('Notion','2025'),
            ('Slack','4.46'),('Docker Desktop','4.45')
        )
        INSERT INTO software (nome, versao)
        SELECT c.nome, c.versao FROM catalogo c
        WHERE NOT EXISTS (
            SELECT 1 FROM software s
            WHERE s.nome=c.nome AND s.versao IS NOT DISTINCT FROM c.versao
        );
    END IF;
END;
$$;

WITH config AS (
 SELECT COALESCE(NULLIF(current_setting('app.seed_reference_date', true),'')::date,
                 clock_timestamp()::date) AS ref_date
),
numeros AS (SELECT i FROM generate_series(1,400) g(i)),
colaboradores AS (
 SELECT id_utilizador, row_number() OVER (ORDER BY id_utilizador) pos
 FROM utilizador
 WHERE perfil='colaborador'
   AND lower(email) LIKE 'seed.%@example.test'
),
tecnicos AS (
 SELECT id_utilizador, row_number() OVER (ORDER BY id_utilizador) pos
 FROM utilizador
 WHERE perfil='tecnico'
   AND lower(email) LIKE 'seed.%@example.test'
),
softwares AS (
 SELECT id_software, row_number() OVER (ORDER BY id_software) pos
 FROM software
 WHERE (nome::text, versao) IN (
  ('Microsoft 365','2026'),
  ('Visual Studio Code','1.105'),
  ('Power BI Desktop','2.150'),
  ('Adobe Acrobat Reader','2025'),
  ('Zoom Workplace','6.6'),
  ('Jira','10.3'),
  ('Confluence','8.9'),
  ('GitHub Desktop','3.5'),
  ('Figma','2025'),
  ('Notion','2025'),
  ('Slack','4.46'),
  ('Docker Desktop','4.45')
 )
),
gerados AS (
 SELECT n.i,
 c.id_utilizador id_colaborador,
 CASE WHEN n.i%100<30 THEN NULL
      ELSE t.id_utilizador END id_tecnico,
 sw.id_software,
 CASE WHEN n.i%2=0 THEN 'instalacao' ELSE 'ativacao' END::tipo_pedido tipo,
 CASE
  WHEN abs(hashtext('u'||n.i::text))%100<10 THEN 1
  WHEN abs(hashtext('u'||n.i::text))%100<30 THEN 2
  WHEN abs(hashtext('u'||n.i::text))%100<60 THEN 3
  WHEN abs(hashtext('u'||n.i::text))%100<85 THEN 4 ELSE 5
 END urgencia,
 CASE
  WHEN n.i%100<30 THEN 'pendente'
  WHEN n.i%100<55 THEN 'em_analise'
  WHEN n.i%100<70 THEN 'em_execucao'
  WHEN n.i%100<90 THEN 'concluido'
  WHEN n.i%100<95 THEN 'cancelado' ELSE 'recusado'
 END::estado_pedido estado,
 cfg.ref_date::timestamp AT TIME ZONE 'UTC'
  - ((abs(hashtext('d'||n.i::text))%180)*interval '1 day')
  - ((abs(hashtext('h'||n.i::text))%16)*interval '1 hour') data_criacao
 FROM numeros n CROSS JOIN config cfg
 JOIN colaboradores c ON c.pos=1+(abs(hashtext('c'||n.i::text))%21)
 JOIN tecnicos t ON t.pos=1+(abs(hashtext('t'||n.i::text))%3)
 JOIN softwares sw ON sw.pos=1+(abs(hashtext('s'||n.i::text))%12)
),
finalizados AS (
 SELECT g.*,
 CASE WHEN estado='concluido'
 THEN data_criacao+
      LEAST(
       (1+abs(hashtext('r'||i::text))%14)*interval '1 day',
       cfg.ref_date::timestamp AT TIME ZONE 'UTC'-data_criacao
      )
 ELSE NULL END data_conclusao,
 CASE WHEN estado='recusado'
 THEN (ARRAY[
  'Licença indisponível para este perfil.',
  'Pedido fora do catálogo aprovado.',
  'Configuração não autorizada.',
  'Já existe uma instalação equivalente.',
  'A aprovação da segurança não foi concedida.'
 ])[1+abs(hashtext('m'||i::text))%5] ELSE NULL END motivo_recusa
 FROM gerados g CROSS JOIN config cfg
)
SELECT *
INTO TEMP seed_pedidos_gerados
FROM finalizados;

DO $$
BEGIN
   IF to_regtype('public.urgencia') IS NOT NULL THEN
       EXECUTE $seed$
           INSERT INTO pedido
           (id_colaborador,id_tecnico,id_software,tipo,urgencia,estado,motivo_recusa,data_criacao_pedido,data_conclusao)
           SELECT id_colaborador,id_tecnico,id_software,tipo,
                  urgencia::text::urgencia,estado,motivo_recusa,data_criacao,data_conclusao
           FROM seed_pedidos_gerados
       $seed$;
   ELSE
       INSERT INTO pedido
       (id_colaborador,id_tecnico,id_software,tipo,urgencia,estado,motivo_recusa,data_criacao_pedido,data_conclusao)
       SELECT id_colaborador,id_tecnico,id_software,tipo,
              urgencia::smallint,estado,motivo_recusa,data_criacao,data_conclusao
       FROM seed_pedidos_gerados;
   END IF;
END;
$$;

WITH config AS (
 SELECT COALESCE(NULLIF(current_setting('app.seed_reference_date', true),'')::date,
                 clock_timestamp()::date) ref_date
),
seed_pedidos AS (
 SELECT p.*, row_number() OVER (ORDER BY p.id_pedido) ordem
 FROM pedido p JOIN utilizador u ON u.id_utilizador=p.id_colaborador
 WHERE lower(u.email) LIKE 'seed.%@example.test'
),
selecionados AS (
 SELECT *,
 COALESCE(id_tecnico,(SELECT id_utilizador FROM utilizador WHERE perfil='tecnico' AND lower(email) LIKE 'seed.%@example.test' ORDER BY id_utilizador LIMIT 1)) id_utilizador,
 CASE
      WHEN estado='concluido'
      THEN data_conclusao-((2+abs(hashtext('i'||id_pedido::text))%20)*interval '1 hour')
      ELSE LEAST(
        (cfg.ref_date + 1)::timestamp AT TIME ZONE 'UTC' - interval '1 second',
        data_criacao_pedido+((1+abs(hashtext('i'||id_pedido::text))%72)*interval '1 hour')
        )
 END data_intervencao
 FROM seed_pedidos CROSS JOIN config cfg
 WHERE estado IN ('em_analise','em_execucao','concluido')
   AND (ordem%4<>0 OR estado='concluido')
)
SELECT *
INTO TEMP seed_intervencoes_geradas
FROM selecionados;

DO $$
BEGIN
IF EXISTS (
 SELECT 1 FROM information_schema.columns
 WHERE table_schema='public' AND table_name='intervencao' AND column_name='id_utilizador'
) THEN
 INSERT INTO intervencao (id_pedido,id_utilizador,data_hora,descricao)
 SELECT id_pedido,id_utilizador,data_intervencao,
 CASE ordem%5
  WHEN 0 THEN 'Pedido validado e encaminhado para a equipa técnica.'
  WHEN 1 THEN 'Verificadas as dependências e configurações do equipamento.'
  WHEN 2 THEN 'Instalação ou ativação executada junto do utilizador.'
  WHEN 3 THEN 'Estado atualizado após validação técnica.'
  ELSE 'Intervenção registada com nota de acompanhamento.'
 END
 FROM seed_intervencoes_geradas;
ELSE
 INSERT INTO intervencao (id_pedido,data_hora,descricao)
 SELECT id_pedido,data_intervencao,
 CASE ordem%5
  WHEN 0 THEN 'Pedido validado e encaminhado para a equipa técnica.'
  WHEN 1 THEN 'Verificadas as dependências e configurações do equipamento.'
  WHEN 2 THEN 'Instalação ou ativação executada junto do utilizador.'
  WHEN 3 THEN 'Estado atualizado após validação técnica.'
  ELSE 'Intervenção registada com nota de acompanhamento.'
 END
 FROM seed_intervencoes_geradas;
END IF;
END;
$$;

DROP TABLE IF EXISTS seed_intervencoes_geradas;

WITH seed_pedidos AS (
 SELECT p.*, row_number() OVER (ORDER BY p.id_pedido) ordem
 FROM pedido p JOIN utilizador u ON u.id_utilizador=p.id_colaborador
 WHERE lower(u.email) LIKE 'seed.%@example.test'
),
selecionados AS (
 SELECT *, COALESCE(id_tecnico,(SELECT id_utilizador FROM utilizador WHERE perfil='tecnico' AND lower(email) LIKE 'seed.%@example.test' ORDER BY id_utilizador LIMIT 1)) id_utilizador,
 data_conclusao-((1+abs(hashtext('x'||id_pedido::text))%12)*interval '1 hour') data_seg
 FROM seed_pedidos
 WHERE estado='concluido' AND ordem%3=0
)
SELECT *
INTO TEMP seed_intervencoes_segunda
FROM selecionados;

DO $$
BEGIN
IF EXISTS (
 SELECT 1 FROM information_schema.columns
 WHERE table_schema='public' AND table_name='intervencao' AND column_name='id_utilizador'
) THEN
 INSERT INTO intervencao (id_pedido,id_utilizador,data_hora,descricao)
 SELECT id_pedido,id_utilizador,data_seg,'Seguimento concluído e informação confirmada com o utilizador.'
 FROM seed_intervencoes_segunda;
ELSE
 INSERT INTO intervencao (id_pedido,data_hora,descricao)
 SELECT id_pedido,data_seg,'Seguimento concluído e informação confirmada com o utilizador.'
 FROM seed_intervencoes_segunda;
END IF;
END;
$$;

DROP TABLE IF EXISTS seed_intervencoes_segunda;

WITH config AS (
 SELECT COALESCE(NULLIF(current_setting('app.seed_reference_date', true),'')::date,
                 clock_timestamp()::date) ref_date
),
seed_pedidos AS (
 SELECT p.*, row_number() OVER (ORDER BY p.id_pedido) ordem
 FROM pedido p JOIN utilizador u ON u.id_utilizador=p.id_colaborador
 WHERE lower(u.email) LIKE 'seed.%@example.test'
),
responsaveis AS (
 SELECT id_utilizador,row_number() OVER (ORDER BY id_utilizador) pos
 FROM utilizador
 WHERE perfil IN ('tecnico','administrador')
   AND lower(email) LIKE 'seed.%@example.test'
),
selecionados AS (
 SELECT s.*, r.id_utilizador id_responsavel, cfg.ref_date
 FROM seed_pedidos s CROSS JOIN config cfg
 JOIN responsaveis r ON r.pos=1+(abs(hashtext('r'||s.id_pedido::text))%4)
 WHERE s.ordem%100<45 AND s.estado <> 'recusado'
),
gerados AS (
 SELECT *,
 CASE WHEN estado='concluido' THEN 'realizado'
      WHEN estado='cancelado' THEN 'cancelado'
      ELSE 'agendado' END::estado_agendamento estado_agendamento,
  CASE
   WHEN estado='concluido'
   THEN data_criacao_pedido
     + (data_conclusao-data_criacao_pedido)
     * (0.25+(abs(hashtext('a'||id_pedido::text))%50)/100.0)
   WHEN estado='cancelado'
   THEN data_criacao_pedido+((1+abs(hashtext('a'||id_pedido::text))%5)*interval '1 day')
   ELSE GREATEST(data_criacao_pedido+interval '1 day',
        ref_date::timestamp AT TIME ZONE 'UTC'
        +((1+abs(hashtext('a'||id_pedido::text))%30)*interval '1 day'))
  END data_agendamento
 FROM selecionados
 WHERE estado <> 'recusado'
)
INSERT INTO agendamento (id_pedido,id_responsavel,tipo,data_hora,local,estado)
SELECT id_pedido,id_responsavel,
CASE WHEN ordem%2=0 THEN 'levantamento' ELSE 'entrega' END::tipo_agendamento,
data_agendamento,
CASE WHEN ordem%3=0 THEN 'Receção - Edifício A'
     WHEN ordem%3=1 THEN 'Escritório do colaborador'
     ELSE 'Receção - Edifício B' END,
estado_agendamento
FROM gerados;

COMMIT;

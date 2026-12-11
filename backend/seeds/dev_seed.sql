-- Dados fictícios

BEGIN;

DROP TABLE IF EXISTS seed_pedidos_gerados;
DROP TABLE IF EXISTS seed_intervencoes_geradas;
DROP TABLE IF EXISTS seed_intervencoes_segunda;
DROP TABLE IF EXISTS seed_base;
DROP TABLE IF EXISTS seed_intervencoes_plano;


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
('Helena Vieira','seed.helena@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Recursos Humanos','Pessoas','colaborador',FALSE),
('Hugo Faria','seed.hugo@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Segurança','Conformidade','colaborador',TRUE),
('Joana Lopes','seed.joana@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Designer','Marketing','Produto','colaborador',TRUE),
('Leonor Cunha','seed.leonor@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor de Produto','Produto','Produto','colaborador',TRUE),
('Lucas Pereira','seed.lucas@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Técnico de Suporte','IT Support','Operações','colaborador',TRUE),
('Manuela Ramos','seed.manuela@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Finanças','Financeiro','colaborador',TRUE),
('Nuno Barros','seed.nuno@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de QA','QA','Tecnologia','colaborador',FALSE),
('Afonso Rodrigues','seed.afonso@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Engenharia','Tecnologia','colaborador',TRUE),
('Alice Moreira','seed.alice@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Designer','Marketing','Produto','colaborador',TRUE),
('Ana Correia','seed.ana@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Finanças','Operações','colaborador',TRUE),
('António Teixeira','seed.antonio@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Finanças','Financeiro','colaborador',TRUE),
('Bárbara Nunes','seed.barbara@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Recursos Humanos','Pessoas','colaborador',TRUE),
('Catarina Mota','seed.catarina@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Dados','Dados e Analytics','Tecnologia','colaborador',TRUE),
('Cláudia Pinto','seed.claudia@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Comercial','Comercial','colaborador',TRUE),
('Diana Fonseca','seed.diana@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor de Produto','Produto','Produto','colaborador',TRUE),
('Diogo Matos','seed.diogo@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Engenharia','Tecnologia','colaborador',TRUE),
('Filipa Henriques','seed.filipa@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Jurídico','Conformidade','colaborador',TRUE),
('Gonçalo Ribeiro','seed.goncalo@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de QA','QA','Tecnologia','colaborador',TRUE),
('Guilherme Antunes','seed.guilherme@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Produto','Tecnologia','colaborador',TRUE),
('Isabel Marques','seed.isabel@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Recursos Humanos','Pessoas','colaborador',TRUE),
('João Cardoso','seed.joao@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Segurança','Conformidade','colaborador',TRUE),
('Jorge Simões','seed.jorge@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Suporte ao Cliente','Operações','colaborador',TRUE),
('Laura Machado','seed.laura@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Designer','Marketing','Produto','colaborador',TRUE),
('Luís Gaspar','seed.luis@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Dados','Dados e Analytics','Tecnologia','colaborador',TRUE),
('Madalena Rosa','seed.madalena@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Comercial','Comercial','colaborador',TRUE),
('Margarida Lobo','seed.margarida@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Jurídico','Conformidade','colaborador',TRUE),
('Mariana Coelho','seed.mariana@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Finanças','Financeiro','colaborador',TRUE),
('Mário Brito','seed.mario@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Técnico de Suporte','IT Support','Operações','colaborador',TRUE),
('Matilde Fernandes','seed.matilde@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Engenharia','Tecnologia','colaborador',TRUE),
('Miguel Castro','seed.miguel@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Comercial','Comercial','colaborador',TRUE),
('Patrícia Valente','seed.patricia@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Suporte ao Cliente','Operações','colaborador',TRUE),
('Paulo Branco','seed.paulo@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de QA','QA','Tecnologia','colaborador',TRUE),
('Pedro Amaral','seed.pedro@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Engenharia','Tecnologia','colaborador',TRUE),
('Raquel Sequeira','seed.raquel@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor de Produto','Produto','Produto','colaborador',TRUE),
('Rita Lourenço','seed.rita@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Suporte ao Cliente','Operações','colaborador',TRUE),
('Rodrigo Esteves','seed.rodrigo@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Dados e Analytics','Tecnologia','colaborador',TRUE),
('Rui Oliveira','seed.rui@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Jurídico','Conformidade','colaborador',TRUE),
('Salvador Leite','seed.salvador@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Produto','Tecnologia','colaborador',TRUE),
('Sara Monteiro','seed.sara@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Designer','Produto','Produto','colaborador',TRUE),
('Sérgio Paiva','seed.sergio@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Comercial','Comercial','colaborador',TRUE),
('Tânia Godinho','seed.tania@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Finanças','Operações','colaborador',TRUE),
('Teresa Calado','seed.teresa@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Analista','Recursos Humanos','Pessoas','colaborador',FALSE),
('Tomás Freitas','seed.tomas@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Dados','Dados e Analytics','Tecnologia','colaborador',TRUE),
('Vasco Morais','seed.vasco@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Engenheiro de Software','Engenharia','Tecnologia','colaborador',TRUE),
('Vera Domingues','seed.vera@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Assistente','Marketing','Produto','colaborador',TRUE),
('Vítor Sá','seed.vitor@example.test','$argon2id$v=19$m=65536,t=3,p=4$Vu+Vx6KLpIeNWs82HGpHDw$lP/rz1Nlcg0R6w3YipeHmMHBt1zvOKVrKqFebmiZMx0','Gestor','Segurança','Conformidade','colaborador',TRUE),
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


CREATE FUNCTION pg_temp.seed_dia_util_anterior(d timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $f$
 SELECT d - (CASE extract(isodow FROM d) WHEN 6 THEN 1 WHEN 7 THEN 2 ELSE 0 END)*interval '1 day'
$f$;

CREATE FUNCTION pg_temp.seed_dia_util_seguinte(d timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $f$
 SELECT d + (CASE extract(isodow FROM d) WHEN 6 THEN 2 WHEN 7 THEN 1 ELSE 0 END)*interval '1 day'
$f$;

-- Momento passado -> dia útil em horário de expediente, sem sair de [mínimo, máximo].
CREATE FUNCTION pg_temp.seed_horario(t timestamptz, minimo timestamptz, maximo timestamptz, h bigint)
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $f$
 SELECT GREATEST(minimo, LEAST(maximo - interval '1 minute',
        pg_temp.seed_dia_util_anterior(date_trunc('day', t))
        + (9 + h%9)*interval '1 hour' + (h%4)*interval '15 minutes'))
$f$;


WITH config AS (
 SELECT COALESCE(NULLIF(current_setting('app.seed_reference_date', true),'')::date,
                 clock_timestamp()::date) AS ref_date
),
numeros AS (SELECT i FROM generate_series(1,400) g(i)),
colaboradores AS (
 SELECT id_utilizador, cargo::text AS cargo, ativo, row_number() OVER (ORDER BY id_utilizador) pos
 FROM utilizador
 WHERE perfil='colaborador'
   AND lower(email) LIKE 'seed.%@example.test'
),
-- Ordem: 1 Daniel Ferreira, 2 Sofia Mendes, 3 Ricardo Baptista (usada na carga dos técnicos).
tecnicos AS (
 SELECT id_utilizador, row_number() OVER (ORDER BY id_utilizador) pos
 FROM utilizador
 WHERE perfil='tecnico'
   AND lower(email) LIKE 'seed.%@example.test'
),
softwares AS (
 SELECT id_software, nome::text AS nome, row_number() OVER (ORDER BY id_software) pos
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
perfis_software(cargo, nome) AS (
 VALUES
 ('Analista','Power BI Desktop'),('Analista','Confluence'),
 ('Gestor','Power BI Desktop'),('Gestor','Jira'),('Gestor','Confluence'),
 ('Assistente','Notion'),
 ('Designer','Figma'),('Designer','Notion'),
 ('Engenheiro de Software','Visual Studio Code'),('Engenheiro de Software','GitHub Desktop'),
 ('Engenheiro de Software','Docker Desktop'),('Engenheiro de Software','Jira'),
 ('Engenheiro de Dados','Power BI Desktop'),('Engenheiro de Dados','Visual Studio Code'),
 ('Engenheiro de Dados','Docker Desktop'),('Engenheiro de Dados','GitHub Desktop'),
 ('Gestor de Produto','Jira'),('Gestor de Produto','Confluence'),
 ('Gestor de Produto','Figma'),('Gestor de Produto','Notion'),
 ('Técnico de Suporte','Jira'),('Técnico de Suporte','Confluence'),('Técnico de Suporte','Docker Desktop'),
 ('Engenheiro de QA','Jira'),('Engenheiro de QA','Visual Studio Code'),
 ('Engenheiro de QA','GitHub Desktop'),('Engenheiro de QA','Docker Desktop')
),
ferramentas_comuns(nome) AS (
 VALUES ('Microsoft 365'),('Slack'),('Zoom Workplace'),('Adobe Acrobat Reader')
),
preferencias AS (
 SELECT c.id_utilizador id_colaborador, s.id_software,
        row_number() OVER (
          PARTITION BY c.id_utilizador
          ORDER BY (s.nome IN (SELECT nome FROM ferramentas_comuns)
                    OR EXISTS (SELECT 1 FROM perfis_software ps WHERE ps.cargo=c.cargo AND ps.nome=s.nome)) DESC,
                   abs(hashtext('p'||c.id_utilizador::text||'-'||s.id_software::text))
        ) pref_pos,
        count(*) FILTER (WHERE s.nome IN (SELECT nome FROM ferramentas_comuns)
                         OR EXISTS (SELECT 1 FROM perfis_software ps WHERE ps.cargo=c.cargo AND ps.nome=s.nome))
          OVER (PARTITION BY c.id_utilizador) n_perfil
 FROM colaboradores c CROSS JOIN softwares s
),
-- Combinações software+tipo de cada colaborador, as do seu cargo primeiro.
combos AS (
 SELECT p.id_colaborador, p.id_software, p.pref_pos, tp.tipo,
        row_number() OVER (
          PARTITION BY p.id_colaborador
          ORDER BY p.pref_pos, abs(hashtext('k'||p.id_colaborador::text||'-'||p.id_software::text||tp.tipo::text))
        ) combo_pos
 FROM preferencias p
 CROSS JOIN (VALUES ('instalacao'::tipo_pedido),('ativacao'::tipo_pedido)) tp(tipo)
),
sorteio AS (
 SELECT n.i,
 c.id_utilizador id_colaborador, c.ativo colaborador_ativo,
 CASE WHEN n.i%2=0 THEN 'instalacao' ELSE 'ativacao' END::tipo_pedido tipo_sorteado,
 CASE
  WHEN abs(hashtext('u'||n.i::text))%100<10 THEN 1
  WHEN abs(hashtext('u'||n.i::text))%100<30 THEN 2
  WHEN abs(hashtext('u'||n.i::text))%100<60 THEN 3
  WHEN abs(hashtext('u'||n.i::text))%100<85 THEN 4 ELSE 5
 END urgencia,
 -- ~30% ativos (pedidos em aberto) e ~70% fechados.
 CASE
  WHEN n.i%100<10 THEN 'pendente'
  WHEN n.i%100<20 THEN 'em_analise'
  WHEN n.i%100<30 THEN 'em_execucao'
  WHEN n.i%100<85 THEN 'concluido'
  WHEN n.i%100<93 THEN 'cancelado' ELSE 'recusado'
 END estado_sorteado,
 abs(hashtext('t'||n.i::text))%100 ht
 FROM numeros n
 JOIN colaboradores c ON c.pos=1+(abs(hashtext('c'||n.i::text))%(SELECT count(*) FROM colaboradores))
),
base AS (
 SELECT s.*,
 CASE WHEN NOT s.colaborador_ativo AND s.estado_sorteado IN ('pendente','em_analise','em_execucao')
      THEN 'concluido' ELSE s.estado_sorteado END::estado_pedido estado
 FROM sorteio s
),
numerados AS (
 SELECT b.*,
 row_number() OVER (
   PARTITION BY id_colaborador, estado IN ('pendente','em_analise','em_execucao')
   ORDER BY i) ordem,
 (SELECT max(n_perfil) FROM preferencias p WHERE p.id_colaborador=b.id_colaborador) n_perfil
 FROM base b
),
-- A aplicação não deixa ter dois pedidos ativos para o mesmo software: cada pedido ativo
-- usa um software diferente, a contar do fim da lista do cargo, e os fechados percorrem as
-- combinações software+tipo a partir do início, para não se repetirem.
escolhas AS (
 SELECT n.*,
 CASE WHEN n.estado IN ('pendente','em_analise','em_execucao') THEN pa.id_software ELSE cb.id_software END id_software,
 CASE WHEN n.estado IN ('pendente','em_analise','em_execucao') THEN pa.pref_pos ELSE cb.pref_pos END pref_pos,
 CASE WHEN n.estado IN ('pendente','em_analise','em_execucao') THEN n.tipo_sorteado ELSE cb.tipo END tipo
 FROM numerados n
 LEFT JOIN preferencias pa
   ON n.estado IN ('pendente','em_analise','em_execucao')
  AND pa.id_colaborador=n.id_colaborador
  AND pa.pref_pos = CASE WHEN n.ordem<=n.n_perfil THEN n.n_perfil-n.ordem+1 ELSE n.ordem END
 LEFT JOIN combos cb
   ON n.estado NOT IN ('pendente','em_analise','em_execucao')
  AND cb.id_colaborador=n.id_colaborador
  AND cb.combo_pos = CASE
    WHEN abs(hashtext('y'||n.i::text))%100<90 OR n.n_perfil>=12 THEN 1+((n.ordem-1)%(2*n.n_perfil))
    ELSE 2*n.n_perfil+1+abs(hashtext('s'||n.i::text))%(24-2*n.n_perfil)
  END
 WHERE n.estado NOT IN ('pendente','em_analise','em_execucao') OR n.ordem<=12
),
atribuidos AS (
 SELECT e.*,
 -- Daniel: instalações urgentes; Sofia: ativações; Ricardo: instalações simples.
 CASE
  WHEN e.tipo='ativacao' THEN CASE WHEN e.ht<60 THEN 2 WHEN e.ht<80 THEN 1 ELSE 3 END
  WHEN e.urgencia>=4     THEN CASE WHEN e.ht<60 THEN 1 WHEN e.ht<85 THEN 2 ELSE 3 END
  ELSE                        CASE WHEN e.ht<40 THEN 3 WHEN e.ht<75 THEN 1 ELSE 2 END
 END pos_tecnico
 FROM escolhas e
),
idades AS (
 SELECT n.*,
 GREATEST(
  CASE n.estado
   WHEN 'pendente'    THEN CASE WHEN n.urgencia>=4 THEN 1+abs(hashtext('d'||n.i::text))%4
                                ELSE 1+abs(hashtext('d'||n.i::text))%10 END
   WHEN 'em_analise'  THEN CASE WHEN n.urgencia>=4 THEN 2+abs(hashtext('d'||n.i::text))%10
                                ELSE 2+abs(hashtext('d'||n.i::text))%29 END
   WHEN 'em_execucao' THEN CASE WHEN n.urgencia>=4 THEN 3+abs(hashtext('d'||n.i::text))%15
                                ELSE 5+abs(hashtext('d'||n.i::text))%41 END
   WHEN 'concluido'   THEN 22+abs(hashtext('d'||n.i::text))%159
   WHEN 'cancelado'   THEN 1+abs(hashtext('d'||n.i::text))%180
   ELSE                    3+abs(hashtext('d'||n.i::text))%178
  END,
  -- Contas inativas saíram há ~2 meses: os pedidos (até ~3 semanas de duração) terminaram antes.
  CASE WHEN n.colaborador_ativo THEN 0 ELSE 90+abs(hashtext('d'||n.i::text))%90 END
 ) idade
 FROM atribuidos n
),
gerados AS (
 SELECT n.i,
 n.id_colaborador,
 -- Pendentes ainda não foram atribuídos e os cancelados só o podem ser enquanto pendentes.
 CASE WHEN n.estado IN ('pendente','cancelado') THEN NULL ELSE t.id_utilizador END id_tecnico,
 n.id_software,
 n.pref_pos <= n.n_perfil AS software_do_perfil,
 n.tipo,
 n.urgencia,
 n.estado,
 CASE WHEN abs(hashtext('x'||n.i::text))%100<95
  THEN pg_temp.seed_dia_util_anterior((cfg.ref_date - n.idade)::timestamp AT TIME ZONE 'UTC')
       + (8+abs(hashtext('h'||n.i::text))%10)*interval '1 hour'
       + (abs(hashtext('h'||n.i::text))/10%4)*interval '15 minutes'
  ELSE (cfg.ref_date - n.idade)::timestamp AT TIME ZONE 'UTC'
       + (18+abs(hashtext('h'||n.i::text))%4)*interval '1 hour'
 END data_criacao,
 cfg.ref_date::timestamp AT TIME ZONE 'UTC' ref_ts
 FROM idades n CROSS JOIN config cfg
 JOIN tecnicos t ON t.pos=n.pos_tecnico
),
finalizados AS (
 SELECT g.i, g.id_colaborador, g.id_tecnico, g.id_software, g.tipo, g.urgencia, g.estado, g.data_criacao,
 CASE WHEN estado='concluido'
 THEN GREATEST(g.data_criacao + interval '1 hour', LEAST(g.ref_ts - interval '1 hour',
       pg_temp.seed_dia_util_seguinte(date_trunc('day', g.data_criacao + ((CASE g.urgencia
         WHEN 5 THEN 0.25 + (abs(hashtext('r'||i::text))%7)*0.25
         WHEN 4 THEN 1 + abs(hashtext('r'||i::text))%4
         WHEN 3 THEN 3 + abs(hashtext('r'||i::text))%6
         WHEN 2 THEN 5 + abs(hashtext('r'||i::text))%10
         ELSE        7 + abs(hashtext('r'||i::text))%15
       END)*(CASE WHEN g.tipo='ativacao' THEN 0.5 ELSE 1 END)
         -- Uma instalação com levantamento e entrega do equipamento demora pelo menos um dia.
         + CASE WHEN g.tipo='instalacao' AND g.urgencia=5 THEN 0.75 ELSE 0 END)*interval '1 day'))
       + (9 + abs(hashtext('r'||i::text))%9)*interval '1 hour'
       + (abs(hashtext('r'||i::text))%4)*interval '15 minutes'))
 ELSE NULL END data_conclusao,
 CASE WHEN estado<>'recusado' THEN NULL
  WHEN NOT g.software_do_perfil
  THEN 'Software não previsto para as funções do colaborador. Pedido deve ser validado pela chefia.'
  WHEN g.tipo='instalacao'
  THEN (ARRAY[
   'O equipamento não cumpre os requisitos mínimos (memória ou disco) para este software.',
   'Software não suportado no sistema operativo do equipamento do colaborador.',
   'A equipa de Segurança não aprovou a instalação neste equipamento.',
   'Existe uma alternativa aprovada já disponível (versão web incluída na conta da empresa).',
   'Instalação não autorizada em equipamentos partilhados.'
  ])[1+abs(hashtext('m'||i::text))%5]
  ELSE (ARRAY[
   'Sem licenças disponíveis para atribuir neste momento.',
   'A chefia não aprovou o custo da licença.',
   'O colaborador já tem uma licença ativa deste software.',
   'Licença em fim de contrato com o fornecedor; não estão a ser atribuídas novas licenças.',
   'O tipo de licença pedido não está previsto para o perfil do colaborador.'
  ])[1+abs(hashtext('m'||i::text))%5]
 END motivo_recusa
 FROM gerados g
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
           ORDER BY data_criacao
       $seed$;
   ELSE
       INSERT INTO pedido
       (id_colaborador,id_tecnico,id_software,tipo,urgencia,estado,motivo_recusa,data_criacao_pedido,data_conclusao)
       SELECT id_colaborador,id_tecnico,id_software,tipo,
              urgencia::smallint,estado,motivo_recusa,data_criacao,data_conclusao
       FROM seed_pedidos_gerados ORDER BY data_criacao;
   END IF;
END;
$$;

-- Pendentes e cancelados não têm agendamentos nem intervenções; recusados explicam-se em motivo_recusa.

WITH config AS (
 SELECT COALESCE(NULLIF(current_setting('app.seed_reference_date', true),'')::date,
                 clock_timestamp()::date)::timestamp AT TIME ZONE 'UTC' AS ref_ts
),
seed_pedidos AS (
 SELECT p.id_pedido, p.id_colaborador, p.tipo, p.estado, p.data_criacao_pedido AS criado,
        COALESCE(p.data_conclusao, cfg.ref_ts) AS fim,
        cfg.ref_ts,
        COALESCE(p.id_tecnico,(SELECT id_utilizador FROM utilizador WHERE perfil='tecnico' AND lower(email) LIKE 'seed.%@example.test' ORDER BY id_utilizador LIMIT 1)) AS id_tecnico,
        abs(hashtext('seed'||p.id_pedido::text)) AS h,
        row_number() OVER (ORDER BY p.id_pedido) AS ordem
 FROM pedido p
 JOIN utilizador u ON u.id_utilizador=p.id_colaborador
 CROSS JOIN config cfg
 WHERE lower(u.email) LIKE 'seed.%@example.test'
   AND p.estado IN ('em_analise','em_execucao','concluido')
)
SELECT s.*,
       -- Um colaborador só tem um portátil: só um pedido em execução pode tê-lo levantado agora;
       -- nos restantes o portátil já foi devolvido (com_problema).
       (s.estado='em_execucao' AND NOT s.faltou
        AND (s.h%2=0 OR row_number() OVER (
              PARTITION BY s.id_colaborador, s.estado='em_execucao' AND NOT s.faltou AND s.h%2=1
              ORDER BY s.id_pedido) > 1)) AS com_problema
INTO TEMP seed_base
FROM (
 SELECT *,
        (estado='em_execucao' AND h%5=0) AS faltou,
        (estado='concluido' AND h%5=0) AS faltou_entrega,
        (estado='concluido' AND h%10<3) AS problema_concluido,
        -- Problemas que dependem de terceiros obrigam a uma segunda visita: só em pedidos com tempo para isso.
        (estado='concluido' AND h%10<3 AND fim-criado >= interval '7 days' AND (h/3)%2=0) AS segunda_visita
 FROM seed_pedidos
) s;

-- O portátil fica fora no máximo 1 dia útil: ativações e metade das instalações
-- são entregues no próprio dia do levantamento.
WITH plano AS (
 SELECT id_pedido, id_tecnico, 'levantamento' AS tipo, 'agendado' AS estado,
        pg_temp.seed_dia_util_seguinte(date_trunc('day', ref_ts) + (1+h%10)*interval '1 day') + (9+h%8)*interval '1 hour' AS data_hora,
        ordem
 FROM seed_base WHERE estado='em_analise' AND h%2=0 AND h%3<>0
 UNION ALL
 SELECT id_pedido, id_tecnico, 'levantamento', 'cancelado',
        criado + (ref_ts-criado)*0.3, ordem
 FROM seed_base WHERE estado='em_analise' AND h%2=1 AND h%3=0
 UNION ALL
 SELECT id_pedido, id_tecnico, 'levantamento', 'cancelado',
        criado + (ref_ts-criado)*0.5, ordem
 FROM seed_base WHERE faltou
 UNION ALL
 SELECT id_pedido, id_tecnico, 'levantamento', 'agendado',
        pg_temp.seed_dia_util_seguinte(date_trunc('day', ref_ts) + (1+h%6)*interval '1 day') + (9+(h/5)%8)*interval '1 hour', ordem
 FROM seed_base WHERE faltou
 UNION ALL
 -- Em execução sem problemas: portátil levantado no último dia útil, entrega no próximo.
 SELECT id_pedido, id_tecnico, 'levantamento', 'realizado',
        ref_ts - interval '1 day', ordem
 FROM seed_base WHERE estado='em_execucao' AND NOT faltou AND NOT com_problema
 UNION ALL
 SELECT id_pedido, id_tecnico, 'entrega', 'agendado',
        pg_temp.seed_dia_util_seguinte(date_trunc('day', ref_ts) + interval '1 day') + (9+(h/7)%8)*interval '1 hour', ordem
 FROM seed_base WHERE estado='em_execucao' AND NOT faltou AND NOT com_problema
 UNION ALL
 -- Em execução com problema: o portátil foi devolvido e há novo levantamento marcado.
 SELECT id_pedido, id_tecnico, 'levantamento', 'realizado',
        criado + (ref_ts-criado)*0.4, ordem
 FROM seed_base WHERE com_problema
 UNION ALL
 SELECT id_pedido, id_tecnico, 'entrega', 'realizado',
        criado + (ref_ts-criado)*0.4 + (CASE WHEN tipo='ativacao' OR h%2=0 THEN 0 ELSE 1 END)*interval '1 day', ordem
 FROM seed_base WHERE com_problema
 UNION ALL
 SELECT id_pedido, id_tecnico, 'levantamento', 'agendado',
        pg_temp.seed_dia_util_seguinte(date_trunc('day', ref_ts) + (1+h%6)*interval '1 day') + (9+(h/5)%8)*interval '1 hour', ordem
 FROM seed_base WHERE com_problema
 UNION ALL
 -- Concluído: a espera fica antes do levantamento e o pedido fecha no dia da entrega.
 SELECT id_pedido, id_tecnico, 'levantamento', 'realizado',
        fim - (CASE WHEN tipo='ativacao' OR h%2=0 THEN 0 ELSE 1 END + CASE WHEN faltou_entrega THEN 1 ELSE 0 END)*interval '1 day', ordem
 FROM seed_base WHERE estado='concluido'
 UNION ALL
 SELECT id_pedido, id_tecnico, 'entrega', 'cancelado', fim - interval '1 day', ordem
 FROM seed_base WHERE faltou_entrega
 UNION ALL
 SELECT id_pedido, id_tecnico, 'entrega', 'realizado', fim, ordem
 FROM seed_base WHERE estado='concluido'
 UNION ALL
 -- Primeira visita dos pedidos com problema demorado: portátil levantado e devolvido sem concluir.
 SELECT id_pedido, id_tecnico, 'levantamento', 'realizado', criado + (fim-criado)*0.2, ordem
 FROM seed_base WHERE segunda_visita
 UNION ALL
 SELECT id_pedido, id_tecnico, 'entrega', 'realizado',
        criado + (fim-criado)*0.2 + (CASE WHEN tipo='ativacao' OR h%2=0 THEN 0 ELSE 1 END)*interval '1 day', ordem
 FROM seed_base WHERE segunda_visita
)
INSERT INTO agendamento (id_pedido,id_responsavel,tipo,data_hora,local,estado)
SELECT id_pedido, id_tecnico, tipo::tipo_agendamento,
       CASE WHEN estado='agendado' OR estado_pedido='concluido' THEN slot
            ELSE GREATEST(criado + interval '30 minutes', LEAST(fim - interval '30 minutes', slot)) END,
       CASE WHEN tipo='entrega' AND ordem%2=0 THEN 'Posto de trabalho do colaborador'
            WHEN ordem%3=0 THEN 'Receção - Edifício A'
            WHEN ordem%3=1 THEN 'Sala de IT - Piso 2'
            ELSE 'Receção - Edifício B' END,
       estado::estado_agendamento
FROM (
 -- Um técnico não tem dois agendamentos à mesma hora: cada um ocupa o primeiro horário livre
 -- de 30 minutos do dia (09:00-12:00 e 14:00-17:30) a partir da hora prevista.
 SELECT z.*,
        -- Sem horários livres no dia: passa para o dia útil seguinte.
        CASE WHEN z.indice < 15 THEN z.dia
             ELSE pg_temp.seed_dia_util_seguinte(z.dia + (z.indice/15)*interval '1 day') END
        + (ARRAY[9,9.5,10,10.5,11,11.5,12,14,14.5,15,15.5,16,16.5,17,17.5])[z.indice%15+1]*interval '1 hour' AS slot
 FROM (
  SELECT y.*,
         y.rn0 + max(y.k0 - y.rn0) OVER (PARTITION BY y.id_tecnico, y.dia ORDER BY y.data_hora, y.sequencia, y.id_pedido
                                          ROWS UNBOUNDED PRECEDING) AS indice
  FROM (
   SELECT d.*,
          row_number() OVER (PARTITION BY d.id_tecnico, d.dia ORDER BY d.data_hora, d.sequencia, d.id_pedido) - 1 AS rn0
   FROM (
   SELECT d.*,
          -- Primeiro horário possível: depois da criação do pedido.
          (SELECT count(*) FROM unnest(ARRAY[9,9.5,10,10.5,11,11.5,12,14,14.5,15,15.5,16,16.5,17,17.5]) h
           WHERE d.dia + h*interval '1 hour' < d.criado + interval '30 minutes') AS k0
   FROM (
    SELECT x.*,
           CASE WHEN x.data_hora > date_trunc('day', x.data_hora) + interval '17 hours'
                THEN pg_temp.seed_dia_util_seguinte(date_trunc('day', x.data_hora) + interval '1 day')
                ELSE date_trunc('day', x.data_hora) END AS dia
    FROM (
  SELECT p.id_pedido, p.id_tecnico, p.tipo, p.estado, p.ordem, b.criado, b.fim, b.estado AS estado_pedido,
         CASE WHEN p.estado='agendado' THEN p.data_hora
              ELSE pg_temp.seed_horario(p.data_hora, b.criado,
                     CASE WHEN b.estado='concluido' THEN b.ref_ts ELSE b.fim END, b.h + b.ordem) END AS data_hora,
         CASE WHEN p.tipo='levantamento' THEN CASE WHEN p.estado='cancelado' THEN 1 ELSE 2 END
              ELSE CASE WHEN p.estado='cancelado' THEN 3 ELSE 4 END END AS sequencia
  FROM plano p JOIN seed_base b USING (id_pedido)
    ) x
   ) d
   ) d
  ) y
 ) z
) agendados;

-- Um colaborador só tem um portátil: se dois pedidos o tiveram fora ao mesmo tempo,
-- o segundo passa para o dia útil seguinte à devolução do primeiro.
DO $$
DECLARE movidos integer;
BEGIN
 FOR passo IN 1..5 LOOP
  WITH janelas AS (
   SELECT b.id_pedido, b.id_colaborador, l.id_agendamento lev_id, l.data_hora lev,
          e.id_agendamento ent_id, e.data_hora ent
   FROM seed_base b
   JOIN agendamento l ON l.id_pedido=b.id_pedido AND l.tipo='levantamento' AND l.estado='realizado'
   JOIN LATERAL (
    SELECT id_agendamento, data_hora FROM agendamento e
    WHERE e.id_pedido=b.id_pedido AND e.tipo='entrega' AND e.estado='realizado' AND e.data_hora >= l.data_hora
    ORDER BY e.data_hora LIMIT 1
   ) e ON true
  ),
  mover AS (
   SELECT DISTINCT ON (j2.id_pedido) j2.id_pedido,
          pg_temp.seed_dia_util_seguinte(date_trunc('day', j1.ent) + interval '1 day')
          + (j2.lev - date_trunc('day', j2.lev)) - j2.lev AS deslocamento
   FROM janelas j1
   JOIN janelas j2 ON j1.id_colaborador=j2.id_colaborador AND j1.id_pedido<>j2.id_pedido
    AND (j1.lev, j1.id_pedido) < (j2.lev, j2.id_pedido)
    AND j2.lev < j1.ent + interval '1 hour' AND j2.ent > j1.lev
   ORDER BY j2.id_pedido, j1.ent DESC
  )
  UPDATE agendamento a SET data_hora = a.data_hora + m.deslocamento
  FROM mover m
  WHERE a.id_pedido=m.id_pedido AND a.estado<>'agendado';
  GET DIAGNOSTICS movidos = ROW_COUNT;
  EXIT WHEN movidos = 0;
 END LOOP;
END;
$$;

-- Último acerto: um técnico não fica com dois agendamentos exatamente à mesma hora.
UPDATE agendamento a SET data_hora = a.data_hora + (d.rn - 1)*interval '15 minutes'
FROM (
 SELECT id_agendamento,
        row_number() OVER (PARTITION BY id_responsavel, data_hora
                           ORDER BY CASE tipo WHEN 'levantamento' THEN 1 ELSE 2 END, id_pedido) rn
 FROM agendamento WHERE id_pedido IN (SELECT id_pedido FROM seed_base)
) d
WHERE d.id_agendamento=a.id_agendamento AND d.rn > 1;

-- O técnico fecha o pedido logo a seguir à última entrega.
UPDATE pedido p
SET data_conclusao = a.ultimo + interval '30 minutes'
FROM (SELECT id_pedido, max(data_hora) ultimo FROM agendamento GROUP BY id_pedido) a
WHERE a.id_pedido=p.id_pedido AND p.estado='concluido'
  AND p.id_pedido IN (SELECT id_pedido FROM seed_base);


WITH textos AS (
 SELECT
  ARRAY[
   'Instalador bloqueado pela política de grupo (GPO) da empresa. Pedido de exceção enviado à equipa de Segurança; portátil devolvido até haver resposta.',
   'O antivírus colocou o instalador em quarentena. Aberto pedido à Segurança para validar e libertar o ficheiro; portátil devolvido entretanto.',
   'Versão pedida incompatível com o sistema operativo do portátil (Windows 10). É necessário atualizar o sistema antes de instalar; nova visita marcada.',
   'O instalador não está disponível no repositório interno de software. Pedido à equipa de Sistemas para o disponibilizar; portátil devolvido.',
   'Colaborador sem permissões de administrador local. A aguardar elevação temporária de privilégios; portátil devolvido entretanto.'
  ] AS instalacao_demorada,
  ARRAY[
   'Instalação falhou por falta de espaço em disco (menos de 2 GB livres). Feita limpeza de ficheiros temporários e instalação repetida.',
   'Instalação interrompida por atualizações do Windows pendentes de reinício. Equipamento reiniciado e instalação retomada.',
   'O software requer virtualização ativa na BIOS, que estava desativada. Configuração alterada antes de instalar.',
   'Conflito com uma versão antiga já instalada. Desinstalada a versão anterior e instalação repetida.',
   'O equipamento pediu a chave de recuperação do BitLocker após reinício. Chave obtida junto da Segurança antes de continuar.'
  ] AS instalacao_rapida,
  ARRAY[
   'Sem licenças disponíveis no portal do fabricante. Pedido de compra de licença adicional enviado às Compras; portátil devolvido.',
   'Ativação falhou: a conta do colaborador não tem licença atribuída no Active Directory. Pedido enviado ao gestor de licenças.',
   'A chave de licença já está em uso noutro equipamento. A aguardar a libertação da licença antiga.',
   'Servidor de licenças indisponível no momento da ativação. Nova tentativa marcada para depois da janela de manutenção.',
   'A licença ativada é da edição errada (Standard em vez de Pro). Pedida a troca ao fornecedor.',
   'Para concluir a ativação é necessário o colaborador iniciar sessão com as suas credenciais, mas não estava disponível. Portátil devolvido; nova visita marcada.'
  ] AS ativacao_demorada,
  ARRAY[
   'Erro de autenticação SSO durante a ativação. MFA do colaborador reposto pelo apoio e ativação repetida.',
   'O serviço de licenciamento do equipamento estava parado. Serviço reiniciado antes de concluir a ativação.',
   'Data e hora do portátil desacertadas impediam a validação da licença. Corrigidas e ativação repetida.'
  ] AS ativacao_rapida,
  ARRAY[
   'A aguardar aprovação da chefia do colaborador para o custo da licença.',
   'A validar com a equipa de Segurança se o software cumpre as políticas internas.',
   'Pedido de orçamento enviado ao fornecedor; ainda sem resposta.'
  ] AS analise
),
primeiro_levantamento AS (
 SELECT id_pedido, min(data_hora) data_hora
 FROM agendamento WHERE tipo='levantamento' AND estado='realizado'
 GROUP BY id_pedido
),
plano AS (
 SELECT b.id_pedido, b.id_tecnico, b.criado + (b.ref_ts-b.criado)*0.5 AS data_hora,
        t.analise[1+b.h%3] AS descricao, false AS hora_exata
 FROM seed_base b CROSS JOIN textos t
 WHERE b.estado='em_analise' AND b.h%3=0
 UNION ALL
 -- Registada logo a seguir ao agendamento a que o colaborador faltou.
 SELECT b.id_pedido, b.id_tecnico, a.data_hora + interval '20 minutes',
        'Colaborador não compareceu no local e hora combinados para a recolha do equipamento. Recolha cancelada e remarcada.', true
 FROM seed_base b JOIN agendamento a ON a.id_pedido=b.id_pedido AND a.tipo='levantamento' AND a.estado='cancelado'
 WHERE b.faltou
 UNION ALL
 -- Os problemas são registados enquanto o técnico tem o portátil. Os que dependem de terceiros
 -- obrigam a devolvê-lo e a marcar nova visita; os rápidos resolvem-se na mesma visita.
 SELECT b.id_pedido, b.id_tecnico, l.data_hora + interval '15 minutes',
        CASE WHEN b.tipo='instalacao' THEN t.instalacao_demorada[1+b.h%5] ELSE t.ativacao_demorada[1+b.h%6] END, true
 FROM seed_base b CROSS JOIN textos t JOIN primeiro_levantamento l ON l.id_pedido=b.id_pedido
 WHERE b.com_problema
 UNION ALL
 SELECT b.id_pedido, b.id_tecnico, a.data_hora + interval '20 minutes',
        'Colaborador não compareceu à devolução do equipamento. Devolução cancelada, remarcada e concluída numa segunda visita.', true
 FROM seed_base b JOIN agendamento a ON a.id_pedido=b.id_pedido AND a.tipo='entrega' AND a.estado='cancelado'
 WHERE b.faltou_entrega
 UNION ALL
 SELECT b.id_pedido, b.id_tecnico, l.data_hora + interval '15 minutes',
        CASE WHEN b.segunda_visita
             THEN CASE WHEN b.tipo='instalacao' THEN t.instalacao_demorada[1+(b.h/3)%5] ELSE t.ativacao_demorada[1+(b.h/3)%6] END
             ELSE CASE WHEN b.tipo='instalacao' THEN t.instalacao_rapida[1+(b.h/3)%5] ELSE t.ativacao_rapida[1+(b.h/3)%3] END
        END, true
 FROM seed_base b CROSS JOIN textos t JOIN primeiro_levantamento l ON l.id_pedido=b.id_pedido
 WHERE b.problema_concluido
)
SELECT p.id_pedido, p.id_tecnico, p.descricao,
       CASE WHEN p.hora_exata THEN p.data_hora
            ELSE pg_temp.seed_horario(p.data_hora, b.criado, b.fim, b.h + b.ordem) END AS data_hora
INTO TEMP seed_intervencoes_plano
FROM plano p JOIN seed_base b USING (id_pedido);

DO $$
BEGIN
IF EXISTS (
 SELECT 1 FROM information_schema.columns
 WHERE table_schema='public' AND table_name='intervencao' AND column_name='id_utilizador'
) THEN
 INSERT INTO intervencao (id_pedido,id_utilizador,data_hora,descricao)
 SELECT id_pedido,id_tecnico,data_hora,descricao FROM seed_intervencoes_plano;
ELSE
 INSERT INTO intervencao (id_pedido,data_hora,descricao)
 SELECT id_pedido,data_hora,descricao FROM seed_intervencoes_plano;
END IF;
END;
$$;

DROP TABLE IF EXISTS seed_intervencoes_plano;
DROP TABLE IF EXISTS seed_base;

COMMIT;

-- Up Migration

-- Enums
CREATE TYPE perfil AS ENUM ('colaborador', 'tecnico', 'administrador');

CREATE TYPE estado_pedido AS ENUM (
    'pendente', 'em_analise', 'em_execucao',
    'concluido', 'cancelado', 'recusado'
);

CREATE TYPE tipo_pedido AS ENUM ('instalacao', 'ativacao');

CREATE TYPE estado_agendamento AS ENUM ('agendado', 'realizado', 'cancelado');

-- Entidade 1: Utilizador
CREATE TABLE utilizador (
    id_utilizador   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome            VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    palavra_passe   VARCHAR(255) NOT NULL,  -- hash (bcrypt/argon2), nunca texto simples
    cargo           VARCHAR(100) NOT NULL,
    equipa          VARCHAR(100),
    setor           VARCHAR(100),
    perfil          perfil NOT NULL DEFAULT 'colaborador',
    ativo           BOOLEAN NOT NULL DEFAULT TRUE
);

-- Entidade 2: Software
CREATE TABLE software (
    id_software     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome            VARCHAR(150) NOT NULL,
    versao          VARCHAR(50)
);

-- Down Migration

DROP TABLE IF EXISTS software;
DROP TABLE IF EXISTS utilizador;
DROP TYPE IF EXISTS estado_agendamento;
DROP TYPE IF EXISTS tipo_pedido;
DROP TYPE IF EXISTS estado_pedido;
DROP TYPE IF EXISTS perfil;
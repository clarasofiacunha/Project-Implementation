-- Up Migration

-- Enum novo (tipo de agendamento)
CREATE TYPE tipo_agendamento AS ENUM ('levantamento', 'entrega');

-- Pedido
CREATE TABLE pedido (
    id_pedido            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_colaborador       INTEGER NOT NULL REFERENCES utilizador (id_utilizador),
    id_tecnico           INTEGER REFERENCES utilizador (id_utilizador),
    id_software          INTEGER NOT NULL REFERENCES software (id_software),
    tipo                 tipo_pedido NOT NULL,
    urgencia             SMALLINT NOT NULL,
    estado               estado_pedido NOT NULL DEFAULT 'pendente',
    motivo_recusa        TEXT,
    data_criacao_pedido  TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_conclusao       TIMESTAMPTZ,
    CONSTRAINT pedido_tecnico_diferente_colaborador
        CHECK (id_tecnico IS NULL OR id_tecnico <> id_colaborador),
    CONSTRAINT pedido_urgencia_valida
        CHECK (urgencia BETWEEN 1 AND 5),
    CONSTRAINT pedido_recusa_com_motivo
        CHECK (
            estado <> 'recusado'
            OR btrim(COALESCE(motivo_recusa, '')) <> ''
        ),
    CONSTRAINT pedido_conclusao_apos_criacao
        CHECK (data_conclusao IS NULL OR data_conclusao >= data_criacao_pedido)
);

CREATE INDEX idx_pedido_colaborador ON pedido (id_colaborador);
CREATE INDEX idx_pedido_tecnico     ON pedido (id_tecnico);
CREATE INDEX idx_pedido_software    ON pedido (id_software);
CREATE INDEX idx_pedido_estado      ON pedido (estado);
CREATE INDEX idx_pedido_urgencia    ON pedido (urgencia);
CREATE INDEX idx_pedido_ativos
    ON pedido (urgencia DESC, data_criacao_pedido DESC)
    WHERE estado IN ('pendente', 'em_analise', 'em_execucao');

-- Observação (histórico de observações do pedido)
CREATE TABLE observacao (
    id_observacao  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido      INTEGER NOT NULL REFERENCES pedido (id_pedido) ON DELETE CASCADE,
    id_utilizador  INTEGER NOT NULL REFERENCES utilizador (id_utilizador),
    texto          TEXT NOT NULL,
    data_hora      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_observacao_pedido ON observacao (id_pedido);
CREATE INDEX idx_observacao_utilizador ON observacao (id_utilizador);

-- Intervenção
CREATE TABLE intervencao (
    id_intervencao  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido       INTEGER NOT NULL REFERENCES pedido (id_pedido) ON DELETE CASCADE,
    data_hora       TIMESTAMPTZ NOT NULL DEFAULT now(),
    descricao       TEXT
);

CREATE INDEX idx_intervencao_pedido ON intervencao (id_pedido);

-- Agendamento
CREATE TABLE agendamento (
    id_agendamento  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido       INTEGER NOT NULL REFERENCES pedido (id_pedido) ON DELETE CASCADE,
    id_responsavel  INTEGER REFERENCES utilizador (id_utilizador),
    tipo            tipo_agendamento NOT NULL,
    data_hora       TIMESTAMPTZ NOT NULL,
    local           VARCHAR(255),
    estado          estado_agendamento NOT NULL DEFAULT 'agendado'
);

CREATE INDEX idx_agendamento_pedido      ON agendamento (id_pedido);
CREATE INDEX idx_agendamento_responsavel ON agendamento (id_responsavel);

-- Down Migration

DROP TABLE IF EXISTS agendamento;
DROP TABLE IF EXISTS intervencao;
DROP TABLE IF EXISTS observacao;
DROP TABLE IF EXISTS pedido;
DROP TYPE IF EXISTS tipo_agendamento;
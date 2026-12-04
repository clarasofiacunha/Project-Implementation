-- Up Migration

CREATE TYPE perfil AS ENUM ('colaborador', 'tecnico', 'administrador');

CREATE TYPE estado_pedido AS ENUM (
    'pendente', 'em_analise', 'em_execucao',
    'concluido', 'cancelado', 'recusado'
);

CREATE TYPE tipo_pedido AS ENUM ('instalacao', 'ativacao');
CREATE TYPE estado_agendamento AS ENUM ('agendado', 'realizado', 'cancelado');
CREATE TYPE tipo_agendamento AS ENUM ('levantamento', 'entrega');

-- Job titles: gender-neutral, with seniority separated out
CREATE TYPE cargo AS ENUM (
    'Estagiário',
    'Assistente',
    'Analista',
    'Engenheiro de Software',
    'Engenheiro de Dados',
    'Engenheiro DevOps',
    'Engenheiro de QA',
    'Designer',
    'Product Manager',
    'Técnico de Suporte',
    'Gestor',
    'Diretor',
    'Administrador'
);

-- Teams: where people actually work day to day
CREATE TYPE equipa AS ENUM (
    'Engenharia',
    'Produto',
    'Design',
    'Dados e Analytics',
    'Infraestrutura e DevOps',
    'Segurança',
    'QA',
    'IT Support',
    'Suporte ao Cliente',
    'Comercial',
    'Marketing',
    'Finanças',
    'Recursos Humanos',
    'Jurídico'
);

-- Sectors: broader groupings that teams roll up into
CREATE TYPE setor AS ENUM (
    'Tecnologia',
    'Produto',
    'Operações',
    'Comercial',
    'Pessoas',
    'Financeiro',
    'Conformidade'
);

CREATE TYPE nome_software AS ENUM (
    'Microsoft 365',
    'Visual Studio Code',
    'IntelliJ IDEA',
    'Power BI Desktop',
    'Adobe Acrobat Reader',
    'Zoom Workplace',
    'Slack',
    'Jira',
    'Confluence',
    'GitHub Desktop',
    'Docker Desktop',
    'Postman',
    'Figma',
    'Notion',
    '1Password'
);

CREATE TYPE urgencia AS ENUM ('1', '2', '3', '4', '5');

CREATE TABLE utilizador (
    id_utilizador UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome          VARCHAR(150) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    palavra_passe VARCHAR(255) NOT NULL,
    cargo         cargo NOT NULL,
    equipa        equipa,
    setor         setor,
    perfil        perfil NOT NULL DEFAULT 'colaborador',
    ativo         BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE FUNCTION normalizar_email_utilizador()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.email := lower(NEW.email);
    RETURN NEW;
END;
$$;

CREATE TRIGGER utilizador_email_lowercase
BEFORE INSERT OR UPDATE OF email ON utilizador
FOR EACH ROW
EXECUTE FUNCTION normalizar_email_utilizador();

CREATE TABLE software (
    id_software UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome        nome_software NOT NULL,
    versao      VARCHAR(50)
);

CREATE TABLE pedido (
    id_pedido            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_colaborador       UUID NOT NULL REFERENCES utilizador (id_utilizador),
    id_tecnico           UUID REFERENCES utilizador (id_utilizador),
    id_software          UUID NOT NULL REFERENCES software (id_software),
    tipo                 tipo_pedido NOT NULL,
    urgencia             urgencia NOT NULL,
    estado               estado_pedido NOT NULL DEFAULT 'pendente',
    motivo_recusa        TEXT,
    data_criacao_pedido  TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_conclusao       TIMESTAMPTZ,
    CONSTRAINT pedido_tecnico_diferente_colaborador
        CHECK (id_tecnico IS NULL OR id_tecnico <> id_colaborador),
    CONSTRAINT pedido_motivo_recusa_consistente
        CHECK (
            (
                estado = 'recusado'
                AND btrim(COALESCE(motivo_recusa, '')) <> ''
            )
            OR (
                estado <> 'recusado'
                AND motivo_recusa IS NULL
            )
        ),
    CONSTRAINT pedido_conclusao_apos_criacao
        CHECK (data_conclusao IS NULL OR data_conclusao >= data_criacao_pedido)
);

CREATE INDEX idx_pedido_colaborador ON pedido (id_colaborador);
CREATE INDEX idx_pedido_tecnico ON pedido (id_tecnico);
CREATE INDEX idx_pedido_software ON pedido (id_software);
CREATE INDEX idx_pedido_estado ON pedido (estado);
CREATE INDEX idx_pedido_urgencia ON pedido (urgencia);
CREATE INDEX idx_pedido_ativos
    ON pedido (urgencia DESC, data_criacao_pedido DESC)
    WHERE estado IN ('pendente', 'em_analise', 'em_execucao');

CREATE TABLE intervencao (
    id_intervencao UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pedido      UUID NOT NULL REFERENCES pedido (id_pedido) ON DELETE CASCADE,
    id_utilizador  UUID NOT NULL REFERENCES utilizador (id_utilizador),
    data_hora      TIMESTAMPTZ NOT NULL DEFAULT now(),
    descricao          TEXT NOT NULL
);

CREATE INDEX idx_intervencao_pedido ON intervencao (id_pedido);
CREATE INDEX idx_intervencao_utilizador ON intervencao (id_utilizador);

CREATE TABLE agendamento (
    id_agendamento UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pedido      UUID NOT NULL REFERENCES pedido (id_pedido) ON DELETE CASCADE,
    id_responsavel UUID REFERENCES utilizador (id_utilizador),
    tipo           tipo_agendamento NOT NULL,
    data_hora      TIMESTAMPTZ NOT NULL,
    local          VARCHAR(255),
    estado         estado_agendamento NOT NULL DEFAULT 'agendado'
);

CREATE INDEX idx_agendamento_pedido ON agendamento (id_pedido);
CREATE INDEX idx_agendamento_responsavel ON agendamento (id_responsavel);

-- Down Migration

DROP TABLE IF EXISTS agendamento;
DROP TABLE IF EXISTS intervencao;
DROP TABLE IF EXISTS pedido;
DROP TABLE IF EXISTS software;
DROP TABLE IF EXISTS utilizador;

DROP FUNCTION IF EXISTS normalizar_email_utilizador();
DROP TYPE IF EXISTS urgencia;
DROP TYPE IF EXISTS nome_software;
DROP TYPE IF EXISTS setor;
DROP TYPE IF EXISTS equipa;
DROP TYPE IF EXISTS cargo;
DROP TYPE IF EXISTS tipo_agendamento;
DROP TYPE IF EXISTS estado_agendamento;
DROP TYPE IF EXISTS tipo_pedido;
DROP TYPE IF EXISTS estado_pedido;
DROP TYPE IF EXISTS perfil;

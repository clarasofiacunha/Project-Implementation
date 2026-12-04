# Sistema Interno de Pedidos de Instalacao e Ativacao de Software

Projeto desenvolvido no ambito das Academias Natixis - CVDA

**Turma**: Dev Stream 2

**Grupo**: 2

**Data**: novembro de 2026

---

## Equipa

| Nome          | Função no projeto        |
|---------------|--------------------------|
| Ana Silva     | Desenvolvimento e testes |
| Clara Cunha   | Desenvolvimento e testes |
| Daunisia Jone | Desenvolvimento e testes |
| Paulo Barbosa | Desenvolvimento e testes |

---

## Sobre o projeto

O Sistema Interno de Pedidos de Instalação e Ativação de Software é uma aplicação web destinada a centralizar e simplificar a gestão de pedidos de software numa organização.

Anteriormente, os pedidos eram realizados através de diferentes canais de comunicação, como email, Microsoft Teams ou contacto presencial, dificultando o seu acompanhamento, priorização e controlo.

Este sistema pretende centralizar todo o processo, permitindo registar pedidos, acompanhar o respetivo estado, consultar o histórico de interações e organizar as intervenções técnicas.

---

## Funcionalidades previstas

- Autenticação de utilizadores com perfis (colaborador, suporte, administrador).
- Registo, edição e cancelamento de pedidos de instalação e ativação de software.
- Consulta de pedidos e respetivos detalhes.
- Definição de níveis de urgência.
- Acompanhamento e atualização do estado dos pedidos.
- Registo de intervenções com observações.
- Gestão de agendamentos para levantamento e entrega de equipamento.
- Registo de motivos de recusa.

---

## Perfis de utilizador

A base de dados contempla três perfis:

| Perfil        | Descrição                                                     |
|---------------|---------------------------------------------------------------|
| Colaborador   | Utilizador que solicita a instalação ou ativação de software. |
| Técnico       | Responsável pelo acompanhamento e tratamento dos pedidos.     |
| Administrador | Perfil destinado à administração do sistema.                  |

---

## Arquitetura

O sistema segue uma arquitetura organizada em três camadas:

| Camada       | Conteudo                                                                          |
|--------------|-----------------------------------------------------------------------------------|
| Apresentação | Interface de utilizador, formulários e visualização de pedidos.                   |
| Lógica       | Validações, regras de negócio, gestão de estados e processamento dos pedidos.     |
| Dados        | Persistência e integridade da informação através do PostgreSQL.                   |

---

## Tecnologias

- Backend: Node.js & Express
- Frontend: React
- Base de dados: PostgreSQL
- Contentorização: Docker Compose

---

## Tipos de dados

Todas as chaves primárias e estrangeiras usam UUID. O email dos utilizadores é guardado em minúsculas. Cargo, equipa, setor, nome de software e urgência são enums PostgreSQL. Os valores iniciais de cargo, equipa e setor, e o catálogo de software, estão definidos na migration e no seed. A urgência aceita os níveis de 1 a 5.

---

## Estrutura do repositório

```
Project-Implementation/
│
├── backend/
│   ├── migrations/
│   │   └── 20261204112814814_initial_schema.sql
│   │
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   └── Dockerfile
│
├── frontend/
│   └── ...
│
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Como executar o projeto

### Pré-requisitos

- Git
- Docker e Docker Compose 
- Node.js (versao LTS recomendada)
- npm

### Passos

1. Clonar o repositorio:

```bash
git clone https://github.com/clarasofiacunha/Project-Implementation.git
cd Project-Implementation
```

2. Na raiz do projeto, criar o ficheiro local de configuracao:

```powershell
Copy-Item .env.example .env
```

Editar `.env` e substituir `POSTGRES_PASSWORD` por uma password local. O ficheiro `.env` nao deve ser partilhado nem incluido no Git.

3. Para recriar uma base de dados ja existente com o novo esquema, apagar primeiro o volume persistente (esta operacao elimina todos os dados):

```bash
docker compose down -v
```

4. Iniciar PostgreSQL e backend:

```bash
docker compose up -d --build
```

5. Verificar os servicos e a ligacao do backend a base de dados:

```bash
docker compose ps
```

Para acompanhar os logs do PostgreSQL:

```bash
docker compose logs -f postgres
```

Para confirmar a ligacao a partir do backend:

```bash
curl http://localhost:3000/health/db
```

O endpoint `/health/db` deve responder com `{"status":"success","database":"connected"}`.

6. Executar as migrations:

```bash
docker compose exec backend npm run migrate:up
```

7. Inserir dados iniciais e de exemplo (opcional, apenas para desenvolvimento):

```bash
docker compose exec postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /seeds/dev_seed.sql'
```

O seed cria contas de exemplo para os tres perfis, um catalogo inicial de software, pedidos, intervenções e agendamentos com UUIDs estaveis. Pode ser executado novamente sem duplicar estes dados. Nao executar em producao.

Para confirmar os pedidos de exemplo no `psql`:

```sql
SELECT COUNT(*)
FROM pedido
WHERE id_colaborador IN (
    SELECT id_utilizador
    FROM utilizador
    WHERE email LIKE 'seed.%@example.test'
);
```

8. Instalar e iniciar o frontend (num novo terminal):

```bash
cd frontend
npm install
npm run dev
```

Para parar os containers sem apagar os dados:

```bash
docker compose down
```

Para remover tambem o volume persistente e apagar todos os dados da base de dados:

```bash
docker compose down -v
```

Para aceder ao sistema, abrir a URL apresentada pelo frontend no terminal.

---

## Requisitos

### Funcionais

- RF01 - Autenticacao de utilizadores
- RF02 - Registo de pedidos (software, tipo, contexto, urgencia)
- RF03 - Adicao de observacoes nas intervencoes
- RF04 - Edicao e cancelamento de pedidos
- RF05 / RF06 - Consulta da lista e detalhes dos pedidos
- RF07 - Atualizacao do estado do pedido pelo responsavel

### Nao funcionais

- RNF01 - Confidencialidade dos dados (acesso apenas a utilizadores autenticados)
- RNF02 - Interface simples e intuitiva
- RNF03 - Integridade dos dados
- RNF04 - Tempo de resposta maximo de 10 segundos
- RNF05 - Validacao de campos obrigatorios e formatos

### Regras de negocio

- Apenas colaboradores autenticados podem submeter pedidos
- A instalacao/ativacao depende da verificacao de permissoes
- Cada pedido esta associado a um colaborador, software, tipo e urgencia
- O pedido segue um ciclo de estados valido (nao se salta de pendente para concluido)
- A data de conclusao so e registada quando o pedido e efetivamente resolvido

---

## Ecras principais

1. Registar novo pedido (ator: colaborador)
2. Lista e detalhes dos pedidos (atores: colaborador e suporte)
3. Atualizacao do estado do pedido (ator: suporte)
4. Intervencoes e agendamentos (ator: suporte)

---

## Estado do projeto

| Fase                       | Estado      |
|----------------------------|-------------|
| Levantamento de requisitos | Concluida   |
| Casos de uso e fluxos      | Concluida   |
| Modelacao de dados         | Concluida   |
| Wireframes e arquitetura   | Concluida   |
| Desenvolvimento            | Em curso    |
| Testes                     | A aguardar  |
| Entrada em producao        | A aguardar  |

---

## Proximos passos (v2)

- Notificacoes automaticas por email a cada mudanca de estado
- Integricao com sistema de permissoes externo
- Painel de gestao com tempos de resolucao e volume de pedidos
- Alertas de pedidos atrasados
- Catalogo de software aprovado e gestao de licencas

---

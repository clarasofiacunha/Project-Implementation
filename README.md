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
- Gestão de agendamentos para recolha e devolução de equipamento.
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
|-- backend/
|   |-- src/
|   |   |-- config/
|   |   |   `-- auth.js
|   |   |-- app.js
|   |   `-- index.js
|   |-- migrations/
|   |-- scripts/
|   |-- seeds/
|   |-- test/
|   |-- Dockerfile
|   |-- package.json
|   `-- package-lock.json
|-- frontend/
|-- .env.example
|-- docker-compose.yml
`-- README.md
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

Preencher tambem `JWT_SECRET` com um segredo aleatorio de pelo menos 32 bytes
(sem espacos exteriores). Para gerar um valor local:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

`JWT_EXPIRES_IN` aceita um inteiro positivo em segundos ou um sufixo `s`, `m`,
`h` ou `d`; o valor por omissao e `15m` (900 segundos). Uma configuracao JWT
invalida impede o arranque.

Para executar o backend fora do Docker, definir `DATABASE_URL`, `JWT_SECRET`
e, opcionalmente, `JWT_EXPIRES_IN` e `PORT` no ambiente ou em `backend/.env`,
e executar `npm start` em `backend`. Os testes da aplicacao e configuracao
correm com `cd backend` seguido de `npm test`, sem base de dados externa.

Os testes de persistencia da autenticacao usam PostgreSQL e exigem uma base
exclusiva cujo nome termine em `_test`. Em PowerShell, dentro de `backend`:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://<utilizador>:<password>@localhost:<porta>/auth_test'
npm run test:integration
```

Criar previamente essa base PostgreSQL, separada da base de desenvolvimento, e
instalar dependencias com `npm ci` em `backend`. Usar credenciais locais de testes.
O comando recusa configuracao ausente ou nomes
de base sem o sufixo `_test`. Cada execucao cria um schema aleatorio, aplica as
migrations reais e elimina apenas esse schema no final. Nao usa `DATABASE_URL`
nem carrega `.env`. `npm test` omite a integracao quando `TEST_DATABASE_URL` nao
esta definida; se estiver definida, tambem executa esses testes.

A migration `004_auth_sessao.sql` acrescenta sessoes com expiracao
e revogacao persistidas, alem de um indice unico sobre `lower(email)`. Se houver
emails existentes que so diferem na capitalizacao, a migration falha sem alterar
os registos; as colisoes exigem resolucao explicita antes de repetir. O rollback
remove a tabela de sessoes (incluindo os seus dados) e esse indice.

`POST /auth/login` limita a 10 pedidos por IP em cada janela fixa de 15 minutos,
contada desde o primeiro pedido desse IP. Todas as tentativas contam, incluindo
credenciais invalidas, entradas malformadas e logins bem sucedidos. O pedido
seguinte recebe `429` com `Retry-After` em segundos e uma mensagem generica;
o limite volta a abrir quando termina a janela. As outras rotas nao consomem
este limite. O contador e guardado em memoria por instancia do backend; com
varias instancias e necessario um armazenamento partilhado para manter o mesmo
limite global. Por omissao, Express identifica o IP pela ligacao de rede e nao
confia em `X-Forwarded-For`. Atras de um proxy, configurar `trust proxy` apenas
para os proxies conhecidos antes de depender do IP do cliente; nunca confiar
indiscriminadamente em headers enviados pelo cliente.

3. Iniciar PostgreSQL e backend:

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

6. Criar um utilizador de desenvolvimento num terminal interativo:

```bash
docker compose exec backend npm run user:create:dev
```

O script pede nome, email, cargo, perfil e password duas vezes. A password nao
aparece no terminal nem e passada em argumentos; o script guarda apenas o hash
Argon2id na tabela `utilizador`. O perfil deve ser `colaborador`, `tecnico` ou
`administrador`. O email deve ser unico, ignorando maiusculas/minusculas.
Executar apenas numa base de desenvolvimento com migrations aplicadas. Para
executar fora do Docker, definir `DATABASE_URL` no ambiente ou em `backend/.env`
e correr `npm run user:create:dev` em `backend`. O script exige um terminal TTY.

### Contrato da autenticacao

O backend usa JWT Bearer no header `Authorization`. Nao usa cookies; por isso,
a limpeza de cookies no logout nao se aplica. O frontend ainda nao integra estas
rotas nem define onde guardar o token. Usar HTTPS fora do ambiente local.

| Pedido | Entrada | Sucesso |
| --- | --- | --- |
| `POST /auth/login` | JSON com `email` e `password` | `200` com `token`, `tokenType: "Bearer"`, `expiresIn` em segundos e `utilizador` (`id_utilizador`, `nome`, `email`, `perfil`) |
| `POST /auth/logout` | `Authorization: Bearer <token>` | `204` sem corpo |

### Atualizacao do estado dos pedidos

`PATCH /pedidos/:id/estado` permite ao técnico responsável, ou ao administrador
enquanto o pedido estiver em análise, atualizar o
estado de um pedido autenticado com Bearer. O corpo aceita `estado` e,
obrigatoriamente ao recusar, `motivoRecusa`. A API rejeita campos adicionais,
incluindo `data_conclusao`, que e definida pelo servidor quando o pedido passa
a `concluido`.

Um técnico só pode assumir um pedido sem responsável. Depois de assumido, o
responsável deixa de poder ser trocado por técnicos; o administrador só pode
atribuir um técnico a pedidos `pendente` sem responsável, ou alterar a
atribuição enquanto o pedido estiver em `em_analise`. A atribuição usa
`PATCH /pedidos/:id/tecnico` com `idTecnico` de um técnico ativo. Intervenções e
agendamentos podem ser registados apenas pelo técnico responsável pelo pedido.

As transicoes permitidas sao `pendente` para `em_analise` ou `cancelado`,
`em_analise` para `em_execucao` ou `recusado`, e `em_execucao` para `concluido`.
Estados finais (`concluido`, `cancelado` e `recusado`) nao podem ser alterados.
Transicoes invalidas devolvem `409`; entrada invalida devolve `400` e pedido
inexistente devolve `404`.

O email e aparado e comparado sem distinguir maiusculas/minusculas. A password
nao e alterada. O email aceita ate 255 caracteres e a password ate 1024 bytes
UTF-8; campos em falta, tipos errados e JSON invalido devolvem `400`. Email
inexistente, password errada e conta inativa devolvem o mesmo `401`. Tokens
ausentes, invalidos, expirados ou revogados tambem devolvem `401`. Falha da base
de dados devolve `503`; erro inesperado devolve `500`. Os erros usam
`{"error":{"code":"...","message":"..."}}`. O limite por IP devolve `429`
com `Retry-After`. A resposta de login inclui `Cache-Control: no-store`.

Exemplo PowerShell depois de criar o utilizador:

```powershell
$securePassword = Read-Host 'Password' -AsSecureString
$passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr) }
$login = Invoke-RestMethod -Method Post -Uri http://localhost:3000/auth/login -ContentType 'application/json' -Body (@{ email = 'pessoa@example.test'; password = $password } | ConvertTo-Json)
$login.utilizador
Invoke-WebRequest -Method Post -Uri http://localhost:3000/auth/logout -Headers @{ Authorization = "Bearer $($login.token)" }
```

O token expira ao fim de `JWT_EXPIRES_IN` (15 minutos por omissao). Cada login
cria uma sessao persistida; logout revoga so a sessao desse token. Um token
revogado continua inutilizavel depois de reiniciar o backend. Uma rota que exija
autenticacao deve usar o middleware `createAuthenticate`.

### Listagem de software

`GET http://localhost:3000/software` devolve o catalogo a qualquer utilizador
autenticado, independentemente do perfil. Enviar o token obtido em
`POST /auth/login` no header `Authorization: Bearer <token>`:

```powershell
Invoke-RestMethod -Method Get -Uri http://localhost:3000/software -Headers @{ Authorization = "Bearer $($login.token)" }
```

Exemplo de resposta `200`:

```json
{
  "software": [
    { "id_software": 1, "nome": "Figma", "versao": "2.0" },
    { "id_software": 2, "nome": "Postman", "versao": null }
  ]
}
```

Cada item contem apenas `id_software`, `nome` e `versao`; `versao` pode ser
`null`. A lista vem por `nome` ascendente e, em caso de empate, por
`id_software` ascendente. Sem registos, a resposta `200` e `{"software":[]}`.
Sem token valido, a rota devolve `401` (`UNAUTHORIZED`). Se a base de dados
estiver indisponivel, devolve `503` (`DATABASE_UNAVAILABLE`). Os erros seguem
o formato `{"error":{"code":"...","message":"..."}}`.

### Agendamentos de um pedido

`GET /api/pedidos/:id/agendamentos` exige um token Bearer. Devolve `200` com
`{"agendamentos":[...]}`, ordenados por data e identificador. Cada agendamento
inclui `id_agendamento`, `tipo` (`levantamento` ou `entrega`), `data_hora`,
`local`, `estado` (`agendado`, `realizado` ou `cancelado`) e `nome_responsavel`.
`local` e `nome_responsavel` podem ser `null`; sem agendamentos, a lista e vazia.

Colaboradores consultam apenas os seus pedidos; tecnicos e administradores
consultam qualquer pedido. Um pedido inexistente ou sem acesso devolve `404`.
Um identificador invalido devolve `400`, falta de autenticacao devolve `401` e
falha da base de dados devolve `503`.

### Intervencoes de um pedido

`GET /api/pedidos/:id/intervencoes` exige um token Bearer e devolve `200` com
`{"intervencoes":[...]}`, ordenadas da mais recente para a mais antiga. Cada
intervencao inclui `id_intervencao`, `data_hora` e `descricao` (que pode ser
`null`). Sem intervencoes, a lista e vazia. As regras de acesso e os erros sao
os mesmos da rota de agendamentos acima.

### Verificacao final do backend

```powershell
cd backend
npm ci
npm test
$env:TEST_DATABASE_URL = 'postgresql://<utilizador>:<password>@localhost:<porta>/auth_test'
npm run test:integration
Remove-Item Env:TEST_DATABASE_URL
cd ..
docker compose config --quiet
docker compose build backend
docker compose up -d
docker compose exec backend npm run migrate:up
curl http://localhost:3000/health/db
```

`/health/db` deve responder com `{"status":"success","database":"connected"}`.
O teste de integracao cobre login valido e invalido, JWT, logout persistente,
falhas da base e limite de tentativas. O token e devolvido no corpo; nao se
gravam passwords, hashes nem segredos nas respostas.

### Dados de exemplo opcionais

Para inserir dados de exemplo apenas em desenvolvimento:

```bash
docker compose exec postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /seeds/dev_seed.sql'
```

O seed cria 64 utilizadores (60 colaboradores, 3 deles com a conta inativa, 3 tecnicos e 1 administrador),
12 softwares e aproximadamente 400 pedidos distribuidos pelos ultimos seis meses.
Inclui intervencoes e agendamentos coerentes com os estados dos pedidos. Para
executar fora do Docker, definir `APP_ENV=development` e `DATABASE_URL`, depois:

```bash
cd backend
npm run seed:dev
```

Uma data de referencia configuravel pode ser definida com
`SEED_REFERENCE_DATE=2026-12-09 npm run seed:dev`. O script elimina apenas os
pedidos associados aos emails `seed.*@example.test` e volta a gerar os dados
relacionados, pelo que pode ser executado novamente sem duplicacoes. Nao executar
em producao. Todas as contas do seed usam a password de desenvolvimento `Seed123!`
e um hash Argon2id valido.

### Exportação dos dados para CSV

Os queries versionados por tabela estão em `backend/exports/queries/`. Para
exportar os dados em ambiente de desenvolvimento, configurar `APP_ENV=development`
e `DATABASE_URL`, e executar:

```bash
cd backend
npm run export:csv
```

Os ficheiros são escritos em `backend/exports/csv/`, com separador `;`, codificação
UTF-8 e datas em ISO 8601 UTC. O ficheiro `utilizador.csv` não inclui
`palavra_passe`. O ficheiro `export-manifest.json` indica o número de registos
por tabela.

Para executar no Docker, é necessário que o backend esteja iniciado e que a
variável `DATABASE_URL` aponte para a base de dados local. A exportação só é
executada em `APP_ENV=development`.

Pode ser necessário adicionar `auth_sessao.csv` em sistemas que tenham esta
tabela aplicada pelas migrations. Este ficheiro não contém passwords.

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

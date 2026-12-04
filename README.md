# Sistema Interno de Pedidos de Instalacao e Ativacao de Software

Projeto desenvolvido no ambito das Academias Natixis - CVDA
Turma: Dev Stream 2
Grupo 2 - novembro de 2026

---

## Sobre o projeto

Sistema web interno que resolve a gestao caotica de pedidos de software numa organizacao. Antes, os pedidos chegavam por email, Teams ou de viva voz, sem registo, sem fila, sem prioridades e sem historico. Agora, cada pedido tem dono, estado e prazo visiveis, permitindo ao colaborador pedir e acompanhar, ao suporte analisar e resolver, e a gestao ter dados para decidir.

---

## Equipa

| Nome          | Funcao no projeto        |
|---------------|--------------------------|
| Ana Silva     | Desenvolvimento e testes |
| Clara Cunha   | Desenvolvimento e testes |
| Daunisia Jone | Desenvolvimento e testes |
| Paulo Barbosa | Desenvolvimento e testes |

---

## Problema resolvido

- Pedidos perdidos ou duplicados
- Falta de prioridades e de fila de atendimento
- Decisoes sem registo nem historico
- Colaborador sem visibilidade sobre o estado do pedido
- Gestao sem dados para decidir

---

## Funcionalidades (v1)

- Autenticacao de utilizadores com perfis (colaborador, suporte, administrador)
- Registo, edicao e cancelamento de pedidos de software
- Consulta da lista e detalhes dos pedidos com filtros por estado, urgencia e software
- Analise de permissoes e confirmacao de urgencia pelo suporte
- Ciclo de estados: pendente, em analise, em execucao, concluido (ou cancelado/recusado)
- Registo de intervencoes e agendamentos (levantamento/entrega de equipamento)
- Calculo automatico do tempo de resolucao

### Fora da v1 (previsto para v2)

- Notificacoes automaticas por email
- Permissoes automaticas (ligacao a sistema externo)
- Relatorios e painel de gestao
- Catalogo de software e gestao de licencas

---

## Arquitetura

O sistema segue uma arquitetura em 3 camadas:

| Camada       | Conteudo                                                                   |
|--------------|----------------------------------------------------------------------------|
| Apresentacao | Ecras de login, registo de pedidos, lista/detalhes, gestao de utilizadores |
| Logica       | Validacoes, regras de negocio, transicoes de estado, calculos de datas     |
| Dados        | PostgreSQL com entidades: Utilizador, Software, Pedido, Intervencoes, Agendamento |

---

## Tecnologias

- Backend: Node.js
- Frontend: React
- Base de dados: PostgreSQL
- Contentorizacao: Docker Compose
- Migrations: enums (perfil, estado_pedido, tipo_pedido, estado_agendamento) e tabelas (utilizador, software, pedido, observacao, intervencao, agendamento)

---

## Estrutura do repositorio

```
Project-Implementation/
|-- backend/
|   |-- src/
|   |   |-- config/
|   |   |   `-- auth.js
|   |   |-- app.js
|   |   `-- index.js
|   |-- migrations/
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

### Pre-requisitos

- Docker e Docker Compose instalados
- Node.js (versao LTS recomendada)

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

4. Verificar os servicos e a ligacao do backend a base de dados:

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

5. Executar as migrations:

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
autenticacao deve usar o middleware `createAuthenticate`; nao existem ainda
endpoints de negocio protegidos nesta entrega.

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

7. Instalar e iniciar o frontend (num novo terminal):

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
- RF03 - Adicao de observacoes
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

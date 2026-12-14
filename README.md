# Sistema Interno de Pedidos de Instalação e Ativação de Software

Aplicação web para registar e acompanhar pedidos de instalação ou ativação de
software. O projeto usa React/Vite no frontend, Node.js/Express no backend e
PostgreSQL como base de dados.

## Identificação da equipa

Projeto desenvolvido no âmbito da Academia Natixis - CVDA.

- Turma: Dev Stream 2
- Grupo: 2

| Membro | Função |
| --- | --- |
| Ana Silva | Desenvolvimento e testes |
| Clara Cunha | Desenvolvimento e testes |
| Daunísia Jone | Desenvolvimento e testes |
| Paulo Barbosa | Desenvolvimento e testes |

## Requisitos

- Git
- Node.js 22.12 ou superior (ou 20.19 ou superior) e npm
- Docker Desktop com Docker Compose v2

O PostgreSQL é executado num contentor Docker; não é necessário instalá-lo
separadamente.

## Instalação e execução

1. Clonar o repositório:

   ```bash
   git clone https://github.com/clarasofiacunha/Project-Implementation.git
   cd Project-Implementation
   ```

2. Criar o ficheiro local de configuração. Em PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   Em macOS/Linux:

   ```bash
   cp .env.example .env
   ```

3. Editar `.env`:

   - Substituir `POSTGRES_PASSWORD` por uma palavra-passe local sem caracteres
     reservados em URLs, como `@` ou `:`.
   - Definir `JWT_SECRET` com pelo menos 32 bytes. Gerar um valor com:

     ```bash
     node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
     ```

   Copiar o resultado para `JWT_SECRET` no `.env`. Não partilhar nem versionar
   esse ficheiro.

4. Iniciar a base de dados e o backend e aplicar as migrações:

   ```bash
   docker compose up -d --build
   docker compose exec backend npm run migrate:up
   ```

5. (Opcional, recomendado para experimentar a aplicação) Carregar os dados de
   exemplo, incluindo utilizadores e catálogo de software:

   ```bash
   docker compose exec -e APP_ENV=development backend npm run seed:dev
   ```

   Este seed destina-se apenas a desenvolvimento local. As contas de exemplo
   usam a palavra-passe `Seed123!`; por exemplo, `seed.marta@example.test`.

6. Instalar e iniciar o frontend, num novo terminal:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

   Abrir no browser o endereço apresentado pelo Vite (normalmente
   `http://localhost:5173`). O frontend encaminha os pedidos da API para
   `http://localhost:3000`.

## Comandos úteis

Ver o estado dos serviços e os logs:

```bash
docker compose ps
docker compose logs -f backend
docker compose logs -f postgres
```

Parar os serviços sem apagar os dados:

```bash
docker compose down
```

Apagar também o volume da base de dados (remove os dados locais):

```bash
docker compose down -v
```

## Testes do backend

Instalar as dependências e executar os testes:

```bash
cd backend
npm ci
npm test
```

Os testes de integração com PostgreSQL requerem uma base de dados de teste
separada, cujo nome termine em `_test`. Consulte `backend/package.json` para os
comandos disponíveis.

## Dependências

As dependências da aplicação são Node.js e estão definidas nos `package.json` e
`package-lock.json`. Instale-as com `npm ci` nas pastas `backend` e `frontend`.

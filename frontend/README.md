# Frontend do SIPIAS

## Desenvolvimento

1. Inicie o backend e a base de dados conforme descrito no [README principal](../README.md).
2. Na pasta `frontend`, execute `npm ci` e `npm run dev`.
3. Abra o endereço apresentado pelo Vite. O servidor de desenvolvimento encaminha `/auth`, `/software` e `/api` para `http://localhost:3000`.

## Estrutura

- `src/App.jsx` e `src/routes.js`: configuração da aplicação e navegação.
- `src/auth/`: sessão, autenticação e proteção de rotas.
- `src/components/`: componentes partilhados e estrutura das páginas autenticadas.
- `src/pages/`: componentes das páginas.
- `src/styles/`: estilos globais, do login e da área autenticada.
- `public/images/`: imagens servidas diretamente pelo Vite.

Para usar o backend noutro endereço, defina `VITE_API_URL` (por exemplo, `http://localhost:3000`) antes de iniciar ou compilar o frontend. Em produção, configure `index.html` como resposta para rotas internas e encaminhe `/auth`, `/software` e `/api` para o backend, ou configure `VITE_API_URL` e CORS.

O token e os dados públicos do utilizador ficam em `sessionStorage` até fechar o separador ou a sessão expirar. Atualizar a página mantém a sessão nesse separador. Terminar sessão chama `POST /auth/logout` antes de limpar a sessão local. As verificações de perfil no frontend controlam a navegação; os endpoints de dados também devem validar sessão e permissões no backend.

A página Novo pedido carrega as aplicações com `GET /software`. O colaborador escolhe uma aplicação e o campo de versão é preenchido com a versão numericamente mais alta do catálogo. Pode alterar esse texto para pré-visualização, mas a alteração não é enviada nem guardada: a API recebe apenas o `idSoftware` do registo do catálogo. Sem datas de lançamento, a ordenação numérica não garante que essa seja a versão mais recente publicada. Os cartões das aplicações usam ícones guardados em `public/images` e mostram iniciais quando não há ícone. A associação entre nome e ícone está em `NewRequestPage.jsx`, sem alterações à base de dados.

A criação usa `POST /api/pedidos` e trata pedidos duplicados devolvidos com `409 Conflict`. A lista e os detalhes usam `GET /api/pedidos` e `GET /api/pedidos/:id`. As páginas da equipa e de administração ainda são exemplos visuais. O perfil apresenta os dados públicos devolvidos no login e a Ajuda explica como usar a plataforma. Os URLs antigos em português redirecionam para os URLs atuais em inglês.

Os pedidos animados na página de login são exemplos visuais e não chamam a API. A imagem de fundo (`public/images/office-background.png`) foi gerada como cena conceptual e não representa instalações reais.

# Frontend SIPIAS

## Desenvolvimento

1. Iniciar o backend e a base de dados conforme o [README principal](../README.md).
2. Na pasta `frontend`, executar `npm ci` e `npm run dev`.
3. Abrir o endereço indicado pelo Vite. O servidor de desenvolvimento encaminha `/auth` para `http://localhost:3000`.

## Estrutura

- `src/App.jsx` e `src/routes.js`: composição e navegação.
- `src/auth/`: sessão, autenticação e proteção de rotas.
- `src/components/`: elementos partilhados e layout da área autenticada.
- `src/pages/NomeDaPagina/`: uma pasta por página, com o seu componente.
- `src/styles/`: CSS global, do login e da área autenticada.
- `public/images/`: imagens servidas diretamente pelo Vite.

Para um backend noutro endereço, definir `VITE_API_URL` (por exemplo, `http://localhost:3000`) antes de iniciar ou construir o frontend. Em produção, servir a aplicação com fallback para `index.html` nas rotas internas e encaminhar `/auth` para o backend, ou configurar `VITE_API_URL` e CORS.

O token e os dados públicos do utilizador ficam em `sessionStorage` até ao fim do separador ou à expiração da sessão. Atualizar a página mantém a sessão nesse separador. O logout chama `POST /auth/logout` antes de limpar a sessão local. O acesso por perfil no frontend controla a navegação; os futuros endpoints de dados também devem validar sessão e permissões no backend.

As páginas de pedidos, equipa e administração são estruturas visuais iniciais. A página «Novo pedido» mostra os passos previstos, mas ainda não envia pedidos porque não existe um endpoint para isso. «O meu perfil» mostra os dados públicos recebidos no login e «Ajuda» contém instruções de utilização.
Os tickets animados no login são apenas exemplos visuais e não fazem pedidos à API.

A imagem de fundo do login (`public/images/office-background.png`) foi gerada como cena conceptual e não representa instalações reais.

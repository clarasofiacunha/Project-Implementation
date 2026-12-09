# Plano: GET /software

Estado: planeado; implementação pendente.
Issue: [#21 — lista de software](https://github.com/clarasofiacunha/Project-Implementation/issues/21).

## Intenção confirmada

- Resultado: disponibilizar uma lista autenticada de softwares para um futuro campo de seleção.
- Utilizadores: pessoas autenticadas na área privada, independentemente do perfil.
- Sucesso: GET /software lê a tabela software e responde apenas com id_software, nome e versao, ordenados por nome.
- Restrição: apenas API nesta fase; nenhuma alteração ao frontend.
- Fora do âmbito: criação/edição de software, filtros, paginação, alteração da base de dados e ligação do select.

## Estado atual verificado

- A migration backend/migrations/20261203095400000_enums_utilizador_software.sql define software com id_software INTEGER, nome VARCHAR(150) obrigatório e versao VARCHAR(50) opcional.
- Não existe coluna de estado/ativo em software. Não há filtro de inativos a implementar.
- backend/src/app.js monta /auth e /api/pedidos. A nova rota fica em /software para cumprir o caminho pedido no issue, apesar de /api/pedidos usar outro prefixo.
- backend/src/middleware/authenticate.js disponibiliza autenticação Bearer e já devolve 401 para token ausente ou inválido e 503 para falha de acesso à sessão.
- Os testes do backend usam node:test, HTTP local e, para integração, PostgreSQL exclusivo de testes via TEST_DATABASE_URL.

## Contrato proposto

GET /software
Authorization: Bearer <token>

200:
{
  "software": [
    { "id_software": 1, "nome": "Figma", "versao": "1.0" },
    { "id_software": 2, "nome": "Postman", "versao": null }
  ]
}

- Sem registos: 200 com {"software":[]}.
- versao pode ser null porque a coluna é opcional.
- Apenas as três colunas indicadas são selecionadas e devolvidas.
- Ordenação ascendente pelo nome; usar id_software como desempate para resultados estáveis. A ordenação segue a collation da base de dados.
- 401 para autenticação ausente/inválida; 503 para indisponibilidade da base de dados, sem detalhes internos. Seguir o formato de erro já usado no backend.
- Sem parâmetros de pesquisa nesta entrega.

## Decisões de implementação

1. Reutilizar createAuthenticate({ pool, authConfig }) na nova rota.
2. Criar um router de software e montá-lo em /software em backend/src/app.js.
3. Consultar diretamente PostgreSQL com SELECT explícito de id_software, nome e versao; ordenar no SQL por nome e id_software.
4. Responder com objeto { software: rows }, coerente com { pedidos: rows } já usado na API.
5. Tratar falhas da consulta com 503 e mensagem pública genérica. A falha da consulta de autenticação já é tratada pelo middleware.
6. Não criar migration: o esquema atual suporta o contrato pedido.

## Ordem e tarefas

### T1 — Expor a listagem autenticada

Descrição: criar a rota GET /software e ligá-la à aplicação, usando o middleware existente e a tabela software.

Critérios de aceitação:
- [ ] Sem Bearer válido, responder 401; utilizadores autenticados de qualquer perfil conseguem consultar.
- [ ] Com dados, responder 200 em JSON com software ordenado por nome e somente id_software, nome e versao.
- [ ] Com tabela vazia, responder 200 com software vazio; falha da consulta produz 503 sem expor SQL ou stack trace.

Verificação: testes HTTP focados com pool injetado para autenticação, forma da resposta, ordenação, vazio e erro da base.

Dependências: nenhuma.
Ficheiros previstos: backend/src/routes/software.js, backend/src/app.js, backend/test/software.test.js.
Dimensão: M (3 ficheiros).

### T2 — Verificar o contrato com PostgreSQL e documentar

Descrição: confirmar o endpoint sobre a migration real, incluindo versão nula, ordenação e autenticação; documentar o consumo da API.

Critérios de aceitação:
- [ ] Teste de integração usa base exclusiva de testes e confirma dados reais, lista vazia e versao null.
- [ ] README descreve URL, Bearer, exemplo de resposta e códigos 200/401/503.
- [ ] npm test e npm run test:integration passam no ambiente de testes; nenhum teste usa a base de desenvolvimento.

Verificação: executar os comandos do backend com TEST_DATABASE_URL válido e inspecionar os resultados. Quando não houver PostgreSQL de testes disponível, registar explicitamente essa limitação.

Dependências: T1.
Ficheiros previstos: backend/test/software.test.js, README.md.
Dimensão: S (2 ficheiros).

### Checkpoint após T1–T2

- [ ] Pedido autenticado devolve lista ordenada e mínima a partir da tabela real.
- [ ] Pedido sem token devolve 401; falha de base devolve 503.
- [ ] Testes focados e documentação revistos antes de qualquer implementação do frontend.

## Riscos e limites

- O texto inicial diz “apenas nome e versão”, mas os critérios de aceitação exigem também o identificador. O contrato confirmado inclui os três campos.
- O caminho /software difere do prefixo /api usado em pedidos; manter o caminho explícito solicitado.
- Sem coluna de estado, todos os registos de software são elegíveis. Uma regra futura de inativação exigirá alteração de esquema e contrato.
- Pode haver nomes repetidos em versões diferentes; o identificador permite ao futuro select distinguir cada registo.

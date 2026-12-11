-- Up Migration
ALTER TABLE pedido ADD COLUMN descricao TEXT;

-- Down Migration
ALTER TABLE pedido DROP COLUMN descricao;

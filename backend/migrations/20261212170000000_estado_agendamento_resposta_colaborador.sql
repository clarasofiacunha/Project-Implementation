-- Up Migration

ALTER TYPE estado_agendamento ADD VALUE IF NOT EXISTS 'aceite';
ALTER TYPE estado_agendamento ADD VALUE IF NOT EXISTS 'recusado';

UPDATE agendamento a
SET estado = 'cancelado'::estado_agendamento
FROM pedido p
WHERE p.id_pedido = a.id_pedido
  AND p.estado IN ('cancelado', 'recusado')
  AND a.estado = 'agendado';

-- Down Migration
-- PostgreSQL não permite remover valores de um enum sem recriar o tipo.

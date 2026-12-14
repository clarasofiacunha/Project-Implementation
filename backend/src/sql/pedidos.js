const { ESTADOS_PEDIDO_ATIVO } = require('../services/pedidos');

const SQL_ESTADOS_ATIVOS = ESTADOS_PEDIDO_ATIVO.map(estado => `'${estado}'`).join(', ');

const SQL_PEDIDO_COLUNAS = `
                    p.id_pedido,
                    p.id_colaborador,
                    colaborador.nome AS nome_colaborador,
                    colaborador.setor AS setor_colaborador,
                    p.id_tecnico,
                    tecnico.nome AS nome_tecnico,
                    p.id_software,
                    software.nome AS nome_software,
                    software.versao AS versao_software,
                    p.tipo,
                    p.urgencia,
                    p.estado`;

const SQL_PEDIDO_JOINS = `
                FROM pedido p
                INNER JOIN utilizador colaborador
                    ON colaborador.id_utilizador = p.id_colaborador
                LEFT JOIN utilizador tecnico
                    ON tecnico.id_utilizador = p.id_tecnico
                INNER JOIN software
                    ON software.id_software = p.id_software`;

const SQL_ESTADO_AGENDAMENTO = `CASE
                        WHEN p.estado = 'cancelado' AND a.estado IN ('agendado', 'aceite') THEN 'cancelado'::estado_agendamento
                        WHEN p.estado = 'recusado' AND a.estado IN ('agendado', 'aceite') THEN 'recusado'::estado_agendamento
                        ELSE a.estado
                    END`;

module.exports = {
    SQL_ESTADOS_ATIVOS,
    SQL_PEDIDO_COLUNAS,
    SQL_PEDIDO_JOINS,
    SQL_ESTADO_AGENDAMENTO
};

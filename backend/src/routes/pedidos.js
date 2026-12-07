const express = require('express');
const { createAuthenticate } = require('../middleware/authenticate');
const { criarExigirPerfil } = require('../middleware/perfis');

function criarRouterPedidos({ pool, authConfig }) {
    const router = express.Router();
    const autenticar = createAuthenticate({ pool, authConfig });
    const exigirPerfil = criarExigirPerfil();

    // Rota que qualquer utilizador autenticado pode ver
    router.get('/meus-pedidos', autenticar, (req, res) => {
        res.json({ mensagem: 'Lista dos meus pedidos', utilizador: req.auth.user });
    });

    // Rota que apenas o Administrador ou Tecnico pode aceder
    router.get('/todos-pedidos',
        autenticar,
        exigirPerfil('administrador', 'tecnico'),
        (req, res) => {
            res.json({ mensagem: 'Lista de todos os pedidos' });
        }
    );

    // Rota exclusiva para Colaboradores
    router.post('/criar-pedido',
        autenticar,
        exigirPerfil('colaborador'),
        (req, res) => {
            res.json({ mensagem: 'Pedido criado com sucesso' });
        }
    );

    return router;
}

module.exports = criarRouterPedidos;
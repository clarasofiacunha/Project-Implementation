function criarExigirPerfil() {
    return function exigirPerfil(...perfisAutorizados) {
        if (
            perfisAutorizados.length === 0 ||
            perfisAutorizados.some(perfil => typeof perfil !== 'string')
        ) {
            throw new Error('É necessário indicar pelo menos um perfil autorizado.');
        }

        return (req, res, next) => {
            const utilizador = req.auth && req.auth.user;

            if (!utilizador) {
                return res.status(401).json({
                    error: {
                        code: 'UNAUTHORIZED',
                        message: 'Utilizador não autenticado.'
                    }
                });
            }

            const perfilUtilizador = utilizador.perfil;

            if (!perfisAutorizados.includes(perfilUtilizador)) {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Sem permissões para aceder a este recurso.'
                    }
                });
            }

            next();
        };
    };
}

module.exports = { criarExigirPerfil };

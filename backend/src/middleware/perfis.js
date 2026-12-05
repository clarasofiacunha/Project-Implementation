function criarExigirPerfil() {
    return function exigirPerfil(...perfisAutorizados) {
        return (req, res, next) => {
            
            const utilizador = req.auth && req.auth.user;

            if (!utilizador) {
                return res.status(401).json({ 
                    error: { code: 'UNAUTHORIZED', message: 'Utilizador nao autenticado.' } 
                });
            }

            // Verifica o perfil do utilizador na base de dados
            
            const perfilUtilizador = utilizador.perfil; 

            if (!perfisAutorizados.includes(perfilUtilizador)) {
                return res.status(403).json({ 
                    error: { code: 'FORBIDDEN', message: 'Sem permissoes para aceder a este recurso.' } 
                });
            }

            // Se o perfil for valido, avanca
            next();
        };
    };
}

module.exports = { criarExigirPerfil };
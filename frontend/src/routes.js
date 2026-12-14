export const labels = { colaborador: 'Colaborador', tecnico: 'Técnico', administrador: 'Administrador' }
export const routes = {
  '/': { title: 'Início', profiles: Object.keys(labels) },
  '/requests': { title: 'Pedidos', profiles: Object.keys(labels) },
  '/my-requests': { title: 'Os meus pedidos', profiles: ['tecnico'] },
  '/schedule': { title: 'Agendamentos', profiles: ['tecnico', 'administrador'] },
  '/new-request': { title: 'Novo pedido', profiles: ['colaborador'] },
  '/team': { title: 'Equipa técnica', profiles: ['tecnico', 'administrador'] },
  '/admin': { title: 'Administração', profiles: ['administrador'] },
  '/users': { title: 'Utilizadores', profiles: ['administrador'] },
  '/profile': { title: 'O meu perfil', profiles: Object.keys(labels) },
  '/change-password': { title: 'Alterar palavra-passe', profiles: Object.keys(labels) },
  '/help': { title: 'Ajuda', profiles: Object.keys(labels) },
}

export const legacyRoutes = {
  '/pedidos': '/requests',
  '/novo-pedido': '/new-request',
  '/equipa': '/team',
  '/administracao': '/admin',
  '/utilizadores': '/users',
  '/perfil': '/profile',
  '/alterar-palavra-passe': '/change-password',
  '/ajuda': '/help',
}

export const mainNavPaths = ['/requests', '/my-requests', '/schedule', '/new-request', '/users']
export const roleNavPaths = ['/team', '/admin']

export const routeIcons = { '/': '⌂', '/requests': '▤', '/new-request': '+', '/profile': '◎', '/help': '?' }

export const labels = { colaborador: 'Employee', tecnico: 'Technician', administrador: 'Administrator' }
export const routes = {
  '/': { title: 'Home', profiles: Object.keys(labels) },
  '/requests': { title: 'Requests', profiles: Object.keys(labels) },
  '/new-request': { title: 'New request', profiles: Object.keys(labels) },
  '/team': { title: 'Technical team', profiles: ['tecnico', 'administrador'] },
  '/admin': { title: 'Administration', profiles: ['administrador'] },
  '/profile': { title: 'My profile', profiles: Object.keys(labels) },
  '/help': { title: 'Help', profiles: Object.keys(labels) },
}

export const legacyRoutes = {
  '/pedidos': '/requests',
  '/novo-pedido': '/new-request',
  '/equipa': '/team',
  '/administracao': '/admin',
  '/perfil': '/profile',
  '/ajuda': '/help',
}

export const mainNavPaths = ['/', '/requests', '/new-request', '/profile', '/help']
export const roleNavPaths = ['/team', '/admin']

export const routeIcons = { '/': '⌂', '/requests': '▤', '/new-request': '+', '/profile': '◎', '/help': '?' }

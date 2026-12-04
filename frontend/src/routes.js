export const labels = { colaborador: 'Colaborador', tecnico: 'Técnico', administrador: 'Administrador' }
export const routes = {
  '/': { title: 'Início', profiles: Object.keys(labels) },
  '/pedidos': { title: 'Pedidos', profiles: Object.keys(labels) },
  '/novo-pedido': { title: 'Novo pedido', profiles: Object.keys(labels) },
  '/equipa': { title: 'Equipa técnica', profiles: ['tecnico', 'administrador'] },
  '/administracao': { title: 'Administração', profiles: ['administrador'] },
  '/perfil': { title: 'O meu perfil', profiles: Object.keys(labels) },
  '/ajuda': { title: 'Ajuda', profiles: Object.keys(labels) },
}

export const mainNavPaths = ['/', '/pedidos', '/novo-pedido', '/perfil', '/ajuda']
export const roleNavPaths = ['/equipa', '/administracao']

export const routeIcons = { '/': '⌂', '/pedidos': '▤', '/novo-pedido': '+', '/perfil': '◎', '/ajuda': '?' }

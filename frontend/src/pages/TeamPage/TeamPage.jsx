import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import TeamPanels from '../../components/TeamPanels.jsx'
import { apiRequest } from '../../services/api.js'

export default function TeamPage() {
  const { token } = useAuth()
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(token, `/api/pedidos/equipa`, { signal: controller.signal })
      .then(response => { setData(response); setStatus('ready') })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [token])

  const total = state => data?.resumo.find(item => item.estado === state)?.total || 0
  if (status === 'loading') return <p className="team-message" role="status">A carregar a equipa técnica…</p>
  if (status === 'error') return <p className="team-message" role="alert">Não foi possível carregar a equipa técnica.</p>

  return <section className="team-dashboard">
    <div className="team-summary" aria-label="Resumo dos pedidos">
      <article><span>Por atribuir</span><strong>{data.por_atribuir.length}</strong></article>
      <article><span>Em análise</span><strong>{total('em_analise')}</strong></article>
      <article><span>Em execução</span><strong>{total('em_execucao')}</strong></article>
      <article><span>Concluídos</span><strong>{total('concluido')}</strong></article>
    </div>
    <TeamPanels data={data} />
  </section>
}

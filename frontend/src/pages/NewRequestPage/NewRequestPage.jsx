import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

export default function NewRequestPage() {
  const { token } = useAuth()
  const [software, setSoftware] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    const controller = new AbortController()

    async function loadSoftware() {
      try {
        const api = import.meta.env.VITE_API_URL || ''
        const response = await fetch(`${api}/software`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Não foi possível carregar o software.')
        const data = await response.json()
        if (!Array.isArray(data.software)) throw new Error('Resposta inesperada do servidor.')
        setSoftware(data.software)
        setStatus('ready')
      } catch (error) {
        if (error.name !== 'AbortError') setStatus('error')
      }
    }

    loadSoftware()
    return () => controller.abort()
  }, [token])

  const steps = [
    ['01', 'Escolher um tipo', 'Instalação ou ativação de software.'],
    ['02', 'Descrever a necessidade', 'Inclua o software, o dispositivo e os detalhes do pedido.'],
    ['03', 'Acompanhar o estado', 'Acompanhe a evolução na área de pedidos.'],
  ]
  return <div className="utility-grid">
    <section className="utility-card"><span className="card-kicker">COMO VAI FUNCIONAR</span><h2>Três passos para criar um pedido</h2><div className="step-list">{steps.map(([number, title, description]) => <div className="step-item" key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></div>)}</div></section>
    <aside className="utility-card utility-highlight"><span className="card-kicker">TESTE DA LISTA</span><h2>Escolher software</h2><p>Selecione um software para testar a listagem. A criação do pedido estará disponível mais tarde.</p><label className="software-label" htmlFor="software-select">Software</label><select className="software-select" id="software-select" defaultValue="" disabled={status !== 'ready' || software.length === 0}><option value="" disabled>{status === 'loading' ? 'A carregar…' : 'Selecione um software'}</option>{software.map(item => <option key={item.id_software} value={item.id_software}>{item.nome}{item.versao ? ` — ${item.versao}` : ''}</option>)}</select>{status === 'error' && <p className="software-feedback" role="alert">Não foi possível carregar a lista de software.</p>}{status === 'ready' && software.length === 0 && <p className="software-feedback">Ainda não há software disponível.</p>}</aside>
  </div>
}

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

const api = import.meta.env.VITE_API_URL || ''
const transitions = {
  pendente: ['em_analise'],
  em_analise: ['em_execucao'],
  em_execucao: ['concluido'],
}
const states = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  em_execucao: 'Em execução',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  recusado: 'Recusado',
}
const types = { instalacao: 'Instalação', ativacao: 'Ativação' }

function apiError(response, data) {
  if (response.status === 401) return 'A sessão expirou. Inicie sessão novamente.'
  if (response.status === 403) return 'Não tem permissão para atualizar este pedido.'
  if (response.status === 404) return 'O pedido não foi encontrado.'
  if (response.status === 409) return data?.error?.message || 'O estado do pedido foi alterado. Atualize os dados e tente novamente.'
  if (response.status === 400) return data?.error?.message || 'Verifique os dados introduzidos.'
  return data?.error?.message || 'Não foi possível concluir a operação.'
}

export default function RequestStatePage({ id }) {
  const { token, user } = useAuth()
  const [pedido, setPedido] = useState(null)
  const [loadStatus, setLoadStatus] = useState('loading')
  const [estado, setEstado] = useState('')
  const [urgencia, setUrgencia] = useState('')
  const [motivo, setMotivo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const busyRef = useRef(false)
  const availableTransitions = transitions[pedido?.estado] || []

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoadStatus('loading')
      setError('')
      try {
        const response = await fetch(`${api}/api/pedidos/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        let data
        try { data = await response.json() } catch { data = null }
        if (!response.ok) throw new Error(apiError(response, data))
        if (!data?.pedido) throw new Error('Resposta inesperada do servidor.')

        setPedido(data.pedido)
        setEstado('')
        setUrgencia(String(data.pedido.urgencia))
        setLoadStatus('ready')
      } catch (reason) {
        if (reason.name !== 'AbortError') {
          setError(reason.message || 'Não foi possível carregar o pedido.')
          setLoadStatus('error')
        }
      }
    }

    load()
    return () => controller.abort()
  }, [id, token])

  async function submit(action) {
    if (busyRef.current || !pedido) return
    if (action === 'update' && !availableTransitions.includes(estado)) {
      setError('Selecione uma transição de estado válida.')
      return
    }
    if (action === 'refuse' && !motivo.trim()) {
      setError('Indique o motivo da recusa.')
      return
    }

    busyRef.current = true
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const refusing = action === 'refuse'
      const response = await fetch(
        `${api}/api/pedidos/${id}${refusing ? '/recusar' : '/estado'}`,
        {
          method: refusing ? 'POST' : 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(refusing
            ? { motivoRecusa: motivo.trim() }
            : { estado, urgencia: Number(urgencia) }),
        },
      )
      let data
      try { data = await response.json() } catch { data = null }
      if (!response.ok) throw new Error(apiError(response, data))
      if (!data?.pedido) throw new Error('Resposta inesperada do servidor.')

      setPedido(current => ({ ...current, ...data.pedido }))
      setSuccess(refusing ? 'Pedido recusado com sucesso.' : 'Estado do pedido atualizado com sucesso.')
      setMotivo('')
      setEstado('')
    } catch (reason) {
      setError(reason instanceof TypeError
        ? 'Não foi possível comunicar com o servidor. Tente novamente.'
        : reason.message || 'Não foi possível atualizar o pedido.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  if (loadStatus === 'loading') {
    return <p className="request-state-message" role="status">A carregar pedido…</p>
  }
  if (loadStatus === 'error') {
    return <section className="request-state-card">
      <p className="request-state-error" role="alert">{error}</p>
      <a className="request-state-secondary" href="/requests">Voltar aos pedidos</a>
    </section>
  }

  const canRefuse = pedido.estado === 'em_analise'
  const hasActions = availableTransitions.length > 0 || canRefuse
  const observations = pedido.observacoes || pedido.observacao || pedido.descricao
  const technicianName = pedido.nome_tecnico
    || (Number(pedido.id_tecnico) === Number(user?.id_utilizador) ? user.nome : null)

  return <section className="request-state-card">
    <div className={`request-state-summary request-drawer-summary-${pedido.estado}`}>
      <div><span className="requests-eyebrow">ESTADO ATUAL</span><strong>{states[pedido.estado] || pedido.estado}</strong></div>
      <span className={`request-urgency request-urgency-${pedido.urgencia}`}>Urgência {pedido.urgencia}</span>
    </div>

    <section className="request-state-section">
      <h2>Dados do pedido</h2>
      <dl className="request-state-details">
        <div><dt>Software</dt><dd>{pedido.nome_software || '—'}</dd></div>
        <div><dt>Versão</dt><dd>{pedido.versao_pretendida || pedido.versao_software || 'Não especificada'}</dd></div>
        <div><dt>Tipo de pedido</dt><dd>{types[pedido.tipo] || pedido.tipo || '—'}</dd></div>
        <div><dt>Colaborador</dt><dd>{pedido.nome_colaborador || '—'}</dd></div>
        <div><dt>Técnico responsável</dt><dd>{technicianName || (pedido.id_tecnico ? 'Técnico responsável' : 'A atribuir ao confirmar')}</dd></div>
        <div><dt>Observações</dt><dd>{observations || 'Sem observações registadas.'}</dd></div>
        {pedido.motivo_recusa && <div><dt>Motivo da recusa</dt><dd>{pedido.motivo_recusa}</dd></div>}
      </dl>
    </section>

    {hasActions ? <>
      {availableTransitions.length > 0 && <section className="request-state-section">
        <h2>Atualizar estado</h2>
        <div className="request-state-fields">
          <label htmlFor="request-next-state">Novo estado
            <select id="request-next-state" value={estado} onChange={event => setEstado(event.target.value)} disabled={busy}>
              <option value="" disabled>Selecionar próximo estado</option>
              {availableTransitions.map(value => <option key={value} value={value}>{states[value]}</option>)}
            </select>
          </label>
          <label htmlFor="request-urgency">Urgência
            <select id="request-urgency" value={urgencia} onChange={event => setUrgencia(event.target.value)} disabled={busy}>
              {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <p className="request-state-note">Estado atual: {states[pedido.estado] || pedido.estado}. São apresentadas apenas transições válidas a partir deste estado.</p>
        <p className="request-state-note">A urgência atual está pré-preenchida e pode ser ajustada antes de confirmar.</p>
        <button className="request-state-primary" type="button" disabled={busy || !availableTransitions.includes(estado)} onClick={() => submit('update')}>
          {busy ? 'A guardar…' : 'Confirmar'}
        </button>
      </section>}

      {canRefuse && <section className="request-state-section request-state-refusal">
        <h2>Recusar pedido</h2>
        <label htmlFor="request-refusal-reason">Motivo da recusa
          <textarea
            id="request-refusal-reason"
            rows="4"
            maxLength="2000"
            value={motivo}
            onChange={event => setMotivo(event.target.value)}
            disabled={busy}
            aria-describedby="request-refusal-hint"
          />
        </label>
        <p className="request-state-note" id="request-refusal-hint">O motivo será guardado no pedido e ficará visível ao colaborador.</p>
        <button className="request-state-danger" type="button" disabled={busy} onClick={() => submit('refuse')}>
          {busy ? 'A enviar…' : 'Recusar'}
        </button>
      </section>}
    </> : <p className="request-state-note">Este pedido está num estado final e não pode ser atualizado.</p>}

    {error && <p className="request-state-error" role="alert">{error}</p>}
    {success && <p className="request-state-success" role="status">{success}</p>}

    <nav className="request-state-actions" aria-label="Ações do pedido">
      <a className="request-state-secondary" href={`/requests/${id}`}>Voltar</a>
      <a className="request-state-secondary" href={`/requests/${id}`}>Intervenções e agendamentos</a>
    </nav>
  </section>
}

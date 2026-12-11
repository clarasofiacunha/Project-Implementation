import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

const api = import.meta.env.VITE_API_URL || ''
const empty = { softwareName: '', idSoftware: '', requestedVersion: '', tipo: '', urgencia: '', descricao: '' }
const urgencyLabels = ['Muito baixa', 'Baixa', 'Normal', 'Alta', 'Muito alta']
const requestStates = { pendente: 'Pendente', em_analise: 'Em análise', em_execucao: 'Em execução', concluido: 'Concluído', cancelado: 'Cancelado', recusado: 'Recusado' }
const versionComparer = new Intl.Collator('pt-PT', { numeric: true, sensitivity: 'base' })

function latestCatalogEntry(items) {
  return items.reduce((latest, item) => {
    if (!latest || (item.versao && !latest.versao)) return item
    if (!item.versao || !latest.versao) return latest
    return versionComparer.compare(item.versao, latest.versao) > 0 ? item : latest
  }, null)
}

const softwareIcons = {
  'Microsoft 365': 'microsoft365',
  'Visual Studio Code': 'vscode',
  'Power BI Desktop': 'powerbi',
  'Adobe Acrobat Reader': 'acrobat',
  'Zoom Workplace': 'zoom',
  Jira: 'jira',
  Confluence: 'confluence',
  'GitHub Desktop': 'github',
  Figma: 'figma',
  Notion: 'notion',
  Slack: 'slack',
  'Docker Desktop': 'docker',
}

export default function NewRequestPage() {
  const { token, user } = useAuth()
  const [software, setSoftware] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [duplicate, setDuplicate] = useState(null)
  const [pendingAction, setPendingAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const firstSoftwareRef = useRef(null)
  const confirmationRef = useRef(null)
  const duplicateRef = useRef(null)
  const submitButtonRef = useRef(null)
  const confirmationOriginRef = useRef(null)
  const hasChanges = Object.values(values).some(Boolean)
  const softwareNames = [...new Set(software.map(item => item.nome))]
  const knownVersions = [...new Set(software.filter(item => item.nome === values.softwareName).map(item => item.versao).filter(Boolean))]
  const defaultSoftware = software.find(item => String(item.id_software) === values.idSoftware)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`${api}/software`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
        if (!response.ok) throw new Error()
        const data = await response.json()
        if (!Array.isArray(data.software)) throw new Error()
        setSoftware(data.software)
      } catch (error) {
        if (error.name !== 'AbortError') setLoadError(true)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [token])

  useEffect(() => {
    if (pendingAction) confirmationRef.current?.focus()
  }, [pendingAction])

  useEffect(() => {
    if (duplicate) duplicateRef.current?.focus()
  }, [duplicate])

  function change(field, value) {
    setValues(current => ({ ...current, [field]: value }))
    setErrors(current => ({ ...current, [field]: '' }))
    setMessage('')
    setDuplicate(null)
    setPendingAction(null)
  }

  function chooseSoftware(name) {
    const item = latestCatalogEntry(software.filter(entry => entry.nome === name))
    setValues(current => ({ ...current, softwareName: name, idSoftware: item ? String(item.id_software) : '', requestedVersion: item?.versao || '' }))
    setErrors(current => ({ ...current, softwareName: '' }))
    setMessage('')
    setDuplicate(null)
    setPendingAction(null)
  }

  function validate() {
    const next = {}
    if (!software.some(item => item.nome === values.softwareName && String(item.id_software) === values.idSoftware)) next.softwareName = 'Selecione uma aplicação.'
    if (!['instalacao', 'ativacao'].includes(values.tipo)) next.tipo = 'Selecione o tipo de pedido.'
    if (!['1', '2', '3', '4', '5'].includes(values.urgencia)) next.urgencia = 'Selecione uma urgência entre 1 e 5.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function submit(confirmar = false) {
    if (busyRef.current || pendingAction || !validate()) return
    busyRef.current = true
    setBusy(true)
    setMessage('')
    if (!confirmar) setDuplicate(null)
    try {
      const response = await fetch(`${api}/api/pedidos`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ idSoftware: Number(values.idSoftware), tipo: values.tipo, urgencia: Number(values.urgencia), descricao: values.descricao.trim() || null, ...(confirmar ? { confirmar: true } : {}) }),
      })
      const data = await response.json()
      if (response.status === 409 && data?.error?.code === 'ACTIVE_REQUEST_EXISTS') {
        setDuplicate(data.pedido ?? {})
      } else if (!response.ok) {
        setDuplicate(null)
        if (Array.isArray(data?.error?.campos)) setErrors(Object.fromEntries(data.error.campos.map(({ campo, mensagem }) => [campo, mensagem])))
        setMessage(data?.error?.message || 'Não foi possível criar o pedido. Tente novamente.')
      } else if (Number.isSafeInteger(Number(data?.pedido?.id_pedido)) && Number(data.pedido.id_pedido) > 0) {
        window.location.assign(`/requests/${data.pedido.id_pedido}`)
      } else {
        setDuplicate(null)
        setMessage('Resposta inesperada do servidor. Consulte os seus pedidos antes de tentar novamente.')
      }
    } catch {
      setDuplicate(null)
      setMessage('Não foi possível comunicar com o servidor. Consulte os seus pedidos antes de tentar novamente.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function cancel(event) {
    if (busyRef.current) return
    if (hasChanges) { setDuplicate(null); confirmationOriginRef.current = event.currentTarget; setPendingAction('cancel'); return }
    window.location.assign('/requests')
  }

  function clearFields() {
    setValues(empty)
    setErrors({})
    setMessage('')
    setDuplicate(null)
    setPendingAction(null)
    firstSoftwareRef.current?.focus()
  }

  function clear(event) {
    if (busyRef.current) return
    if (hasChanges) { setDuplicate(null); confirmationOriginRef.current = event.currentTarget; setPendingAction('clear'); return }
    clearFields()
  }

  function dismissConfirmation() {
    setPendingAction(null)
    confirmationOriginRef.current?.focus()
  }

  function dismissDuplicate() {
    setDuplicate(null)
    requestAnimationFrame(() => submitButtonRef.current?.focus())
  }

  function confirmAction() {
    if (pendingAction === 'clear') clearFields()
    if (pendingAction === 'cancel') window.location.assign('/requests')
  }

  if (user.perfil !== 'colaborador') return <section className="utility-card"><p role="alert">Apenas colaboradores podem criar pedidos.</p></section>

  return <div className="request-page">
    <section className="utility-card request-card">
      <header className="request-card-heading"><span className="request-heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 6h10M8 12h10M8 18h10" /><path d="M5 6h.01M5 12h.01M5 18h.01" /></svg></span><h2>Registar pedido</h2></header>
      <form className="request-form" noValidate onSubmit={event => { event.preventDefault(); submit() }}>
        <div className="request-fields-grid">
          <fieldset className="request-field request-software-field" disabled={busy} aria-invalid={Boolean(errors.softwareName)} aria-describedby={errors.softwareName ? 'software-error' : undefined}>
            <legend>Aplicação <span className="request-required">*</span></legend>
            {loading && <p className="software-status">A carregar software…</p>}
            {!loading && <div className="software-options">{softwareNames.map((name, index) => {
              const icon = softwareIcons[name]
              const initials = name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
              return <label className={`software-option${values.softwareName === name ? ' selected' : ''}`} key={name}>
                <input ref={index === 0 ? firstSoftwareRef : undefined} type="radio" name="software" value={name} checked={values.softwareName === name} disabled={loadError} onChange={event => chooseSoftware(event.target.value)} />
                <span className="software-option-icon" aria-hidden="true">{icon ? <img src={`/images/${icon}.png`} alt="" /> : initials}</span>
                <span className="software-option-text"><strong>{name}</strong></span>
              </label>
            })}</div>}
            {errors.softwareName && <small id="software-error" className="request-error">{errors.softwareName}</small>}
            {loadError && <small className="request-error" role="alert">Não foi possível carregar o software. <button className="request-text-button" type="button" onClick={() => window.location.reload()}>Tentar novamente</button></small>}
            {!loading && !loadError && software.length === 0 && <small>Ainda não há software disponível.</small>}
          </fieldset>
          <div className="request-field request-version-field">
            <label htmlFor="requested-version">Versão pretendida <span className="request-optional">(opcional)</span></label>
            <input id="requested-version" type="text" list="known-version-suggestions" value={values.requestedVersion} maxLength={50} placeholder={values.softwareName ? 'Escreva a versão pretendida' : 'Selecione primeiro uma aplicação'} disabled={busy || !values.softwareName} onChange={event => change('requestedVersion', event.target.value)} onBlur={() => { if (!values.requestedVersion.trim() && defaultSoftware?.versao) setValues(current => ({ ...current, requestedVersion: defaultSoftware.versao })) }} />
            <datalist id="known-version-suggestions">{knownVersions.map(version => <option key={version} value={version} />)}</datalist>
            <small>{values.requestedVersion.trim() && values.requestedVersion.trim() !== defaultSoftware?.versao ? `Esta alteração é apenas uma pré-visualização. O pedido ficará associado à versão ${defaultSoftware?.versao || 'não especificada'} do catálogo.` : defaultSoftware?.versao ? 'Versão mais alta registada no catálogo, preenchida automaticamente.' : 'Não há versão registada no catálogo para esta aplicação.'}</small>
            {values.requestedVersion.trim() && values.requestedVersion.trim() !== defaultSoftware?.versao && <p className="version-preview">Pré-visualização: {values.softwareName} — {values.requestedVersion.trim()}</p>}
          </div>
          <fieldset className="request-field request-type-field" aria-invalid={Boolean(errors.tipo)} aria-describedby={errors.tipo ? 'type-error' : undefined} disabled={busy}>
            <legend>Tipo <span className="request-required">*</span></legend>
            <div className="request-type-options">
              <label className={`request-type-option${values.tipo === 'instalacao' ? ' selected' : ''}`}><input type="radio" name="tipo" value="instalacao" checked={values.tipo === 'instalacao'} onChange={event => change('tipo', event.target.value)} /><span className="request-type-icon" aria-hidden="true">↓</span><span className="request-option-copy"><strong>Instalação</strong><small>Instalar o software</small></span></label>
              <label className={`request-type-option${values.tipo === 'ativacao' ? ' selected' : ''}`}><input type="radio" name="tipo" value="ativacao" checked={values.tipo === 'ativacao'} onChange={event => change('tipo', event.target.value)} /><span className="request-type-icon" aria-hidden="true">✦</span><span className="request-option-copy"><strong>Ativação</strong><small>Ativar uma licença</small></span></label>
            </div>
            {errors.tipo && <small id="type-error" className="request-error">{errors.tipo}</small>}
          </fieldset>
          <fieldset className="request-field request-urgency-field" aria-invalid={Boolean(errors.urgencia)} aria-describedby={errors.urgencia ? 'urgency-error' : undefined} disabled={busy}>
            <legend>Urgência <span className="request-required">*</span></legend>
            <div className="request-urgency-options">{urgencyLabels.map((label, index) => <label key={label} className={`request-urgency-option urgency-level-${index + 1}${values.urgencia === String(index + 1) ? ' selected' : ''}`}><input type="radio" name="urgencia" value={index + 1} checked={values.urgencia === String(index + 1)} onChange={event => change('urgencia', event.target.value)} /><span className="urgency-number" aria-hidden="true">{index + 1}</span><span>{label}</span></label>)}</div>
            {errors.urgencia && <small id="urgency-error" className="request-error">{errors.urgencia}</small>}
          </fieldset>
          <div className="request-field request-description-field">
            <label htmlFor="request-description">{'Descri\u00e7\u00e3o '}<span className="request-optional">(opcional)</span></label>
            <textarea id="request-description" value={values.descricao} maxLength={5000} disabled={busy} placeholder={'Descreva o pedido, se necess\u00e1rio'} onChange={event => change('descricao', event.target.value)} />
          </div>
        </div>
        <section className="request-information" aria-label="Informação do pedido"><h3>Informação do pedido</h3><div className="request-information-grid"><div><span>Colaborador</span><strong>{user.nome}</strong></div><div><span>Data de criação</span><strong>Definida após a submissão</strong></div></div></section>
        {message && <p className="form-error" role="alert">{message}</p>}
        <div className="request-actions"><button type="button" className="request-secondary" disabled={busy} onClick={clear}>Limpar</button><button type="button" className="request-secondary" disabled={busy} onClick={cancel}>Cancelar</button><button ref={submitButtonRef} type="submit" disabled={busy || loading || loadError || software.length === 0 || Boolean(duplicate) || Boolean(pendingAction)}>{busy ? 'A enviar…' : 'Submeter pedido'}</button></div>
      </form>
    </section>
    {pendingAction && <section ref={confirmationRef} className="request-confirmation" role="alertdialog" tabIndex={-1} aria-labelledby="request-confirmation-title" aria-describedby="request-confirmation-description" onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); dismissConfirmation() } }}>
      <div className="request-confirmation-main">
        <span className="request-confirmation-icon" aria-hidden="true">!</span>
        <div className="request-confirmation-copy"><span className="request-confirmation-kicker">CONFIRMAÇÃO</span><h3 id="request-confirmation-title">{pendingAction === 'clear' ? 'Limpar formulário?' : 'Cancelar pedido?'}</h3><p id="request-confirmation-description">Os dados introduzidos serão perdidos.</p></div>
        <button type="button" className="request-confirmation-close" aria-label="Fechar confirmação" onClick={dismissConfirmation}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3 3 13" /></svg></button>
      </div>
      <div className="request-confirmation-actions"><button type="button" onClick={confirmAction}>{pendingAction === 'clear' ? 'Sim, limpar' : 'Sim, cancelar'}</button></div>
    </section>}
    {duplicate && <section ref={duplicateRef} className="request-confirmation request-duplicate-toast" role="alertdialog" tabIndex={-1} aria-labelledby="duplicate-title" aria-describedby="duplicate-description" onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.preventDefault(); dismissDuplicate() } }}>
      <div className="request-confirmation-main">
        <span className="request-confirmation-icon" aria-hidden="true">!</span>
        <div className="request-confirmation-copy"><span className="request-confirmation-kicker">PEDIDO DUPLICADO</span><h2 id="duplicate-title">Pedido ativo encontrado</h2><p id="duplicate-description">Já existe um pedido ativo para este software.</p>{duplicate.id_pedido && <p>Pedido #{duplicate.id_pedido}{duplicate.estado ? ` · ${requestStates[duplicate.estado] || duplicate.estado}` : ''}. <a href={`/requests/${duplicate.id_pedido}`}>Ver pedido existente</a></p>}<p>Deseja criar outro pedido?</p></div>
        <button type="button" className="request-confirmation-close" aria-label="Voltar ao formulário" disabled={busy} onClick={dismissDuplicate}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3 3 13" /></svg></button>
      </div>
      <div className="request-confirmation-actions"><button type="button" className="request-secondary" disabled={busy} onClick={dismissDuplicate}>Voltar</button><button type="button" disabled={busy} onClick={() => submit(true)}>{busy ? 'A criar…' : 'Confirmar e criar'}</button></div>
    </section>}
  </div>
}

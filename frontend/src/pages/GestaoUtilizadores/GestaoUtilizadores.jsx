import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { labels } from '../../routes.js'
import { createUser, listUsers, resetUserPassword, setUserStatus, updateUser } from '../../services/userService.js'
import CloseIcon from '../../components/CloseIcon.jsx'
import SegmentedControl from '../../components/SegmentedControl.jsx'

// Limites alinhados com a tabela utilizador (migrations) e com o backend.
const limits = { nome: 150, email: 255, cargo: 100 }
const minPassword = 8
const pageSize = 10
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const emptyFilters = { perfil: '', ativo: '' }
const emptyCreate = { nome: '', email: '', cargo: '', perfil: '', palavraPasse: '', confirmacao: '' }
const emptyEdit = { nome: '', email: '', cargo: '', perfil: '' }
const emptyReset = { palavraPasse: '', confirmacao: '' }

function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

function validatePassword(values) {
  const errors = {}
  if (values.palavraPasse.length < minPassword) errors.palavraPasse = `A palavra-passe tem de ter pelo menos ${minPassword} caracteres.`
  if (!values.confirmacao) errors.confirmacao = 'Confirme a palavra-passe.'
  else if (values.confirmacao !== values.palavraPasse) errors.confirmacao = 'As palavras-passe não coincidem.'
  return errors
}

function validateCreate(values) {
  const errors = {}
  const nome = values.nome.trim()
  const email = values.email.trim()
  if (!nome) errors.nome = 'Indique o nome.'
  else if (nome.length > limits.nome) errors.nome = `O nome não pode ter mais de ${limits.nome} caracteres.`
  if (!email) errors.email = 'Indique o email.'
  else if (email.length > limits.email || !emailPattern.test(email)) errors.email = 'Indique um email válido.'
  if (values.cargo.trim().length > limits.cargo) errors.cargo = `O cargo não pode ter mais de ${limits.cargo} caracteres.`
  if (!labels[values.perfil]) errors.perfil = 'Selecione um perfil.'
  return { ...errors, ...validatePassword(values) }
}

function validateEdit(values) {
  const errors = {}
  const nome = values.nome.trim()
  const email = values.email.trim()
  if (!nome) errors.nome = 'Indique o nome.'
  else if (nome.length > limits.nome) errors.nome = `O nome não pode ter mais de ${limits.nome} caracteres.`
  if (!email) errors.email = 'Indique um email.'
  else if (email.length > limits.email || !emailPattern.test(email)) errors.email = 'Indique um email válido.'
  if (values.cargo.trim().length > limits.cargo) errors.cargo = `O cargo não pode ter mais de ${limits.cargo} caracteres.`
  if (!labels[values.perfil]) errors.perfil = 'Selecione um perfil.'
  return errors
}

function Field({ id, label, error, hint, required, children }) {
  return <div className="users-field">
    <label id={`${id}-label`} htmlFor={id}>{label}{required ? <span className="request-required"> *</span> : <span className="request-optional"> (opcional)</span>}</label>
    {children}
    {hint && !error && <small id={`${id}-hint`}>{hint}</small>}
    {error && <small id={`${id}-error`} className="users-field-error">{error}</small>}
  </div>
}

function inputProps(id, error, hint) {
  return {
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  }
}

export default function GestaoUtilizadores() {
  const { token, user } = useAuth()
  const [filters, setFilters] = useState(emptyFilters)
  const [search, setSearch] = useState('')
  const [users, setUsers] = useState([])
  const [selectedUserId, setSelectedUserId] = useState(null)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [feedbackLeaving, setFeedbackLeaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [pendingDeactivation, setPendingDeactivation] = useState(null)
  const [drawer, setDrawer] = useState(null)
  const [createValues, setCreateValues] = useState(emptyCreate)
  const [editValues, setEditValues] = useState(emptyEdit)
  const [resetValues, setResetValues] = useState(emptyReset)
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [resetConfirming, setResetConfirming] = useState(false)
  // Alterações à espera de confirmação na edição (null = sem pop-up)
  const [pendingEdit, setPendingEdit] = useState(null)
  const drawerRef = useRef(null)
  const confirmationRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    listUsers(token, filters, controller.signal)
      .then(data => {
        setUsers(data)
        setStatus('ready')
      })
      .catch(error => {
        if (error.name === 'AbortError') return
        setLoadError(error.message)
        setStatus('error')
      })
    return () => controller.abort()
  }, [token, filters, reload])

  useEffect(() => {
    const dialog = drawerRef.current
    if (drawer && !dialog.open) dialog.showModal()
    if (!drawer && dialog.open) dialog.close()
  }, [drawer])

  useEffect(() => {
    if (pendingDeactivation) confirmationRef.current?.focus()
  }, [pendingDeactivation])

  useEffect(() => {
    if (!feedback) return undefined
    const leaveTimer = window.setTimeout(() => setFeedbackLeaving(true), 3600)
    const closeTimer = window.setTimeout(() => {
      setFeedback(null)
      setFeedbackLeaving(false)
    }, 4000)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(closeTimer)
    }
  }, [feedback])

  const term = normalize(search.trim())
  const visibleUsers = term ? users.filter(item => normalize(item.nome).includes(term) || normalize(item.email).includes(term)) : users
  const hasFilters = Boolean(filters.perfil || filters.ativo || search.trim())
  const pageCount = Math.max(1, Math.ceil(visibleUsers.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageStart = (currentPage - 1) * pageSize
  const pageUsers = visibleUsers.slice(pageStart, pageStart + pageSize)
  const pageNumbers = [currentPage - 1, currentPage, currentPage + 1].filter(number => number >= 1 && number <= pageCount)

  function changeFilter(name, value) {
    setStatus('loading')
    setPage(1)
    setFilters(current => ({ ...current, [name]: value }))
  }

  function changeSearch(value) {
    setPage(1)
    setSearch(value)
  }

  function clearFilters() {
    setPage(1)
    setSearch('')
    if (filters.perfil || filters.ativo) {
      setStatus('loading')
      setFilters(emptyFilters)
    }
  }

  function changePage(nextPage) {
    setPage(nextPage)
    setSelectedUserId(null)
  }

  function retry() {
    setStatus('loading')
    setReload(value => value + 1)
  }

  function showFeedback(nextFeedback) {
    setFeedbackLeaving(false)
    setFeedback(nextFeedback)
  }

  async function run(operation, successMessage) {
    if (busyRef.current) return false
    busyRef.current = true
    setBusy(true)
    setFeedback(null)
    try {
      await operation()
      showFeedback({ type: 'success', text: successMessage })
      setReload(value => value + 1)
      return true
    } catch (error) {
      if (drawer) setFormError(error.message)
      else showFeedback({ type: 'error', text: error.message })
      return error
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function requestStatusChange(target) {
    if (busyRef.current) return
    if (target.ativo) {
      setPendingDeactivation(target)
      return
    }
    run(() => setUserStatus(token, target.id_utilizador, true), `A conta de ${target.nome} foi ativada.`)
  }

  async function confirmDeactivation() {
    const target = pendingDeactivation
    const result = await run(() => setUserStatus(token, target.id_utilizador, false), `A conta de ${target.nome} foi desativada.`)
    if (result === true || result instanceof Error) setPendingDeactivation(null)
  }

  function openCreate() {
    setPendingDeactivation(null)
    setCreateValues(emptyCreate)
    setFormErrors({})
    setFormError('')
    setDrawer({ mode: 'create' })
  }

  function openReset(target) {
    setPendingDeactivation(null)
    setResetValues(emptyReset)
    setFormErrors({})
    setFormError('')
    setResetConfirming(false)
    setDrawer({ mode: 'reset', user: target })
  }

  function openEdit(target) {
    setPendingDeactivation(null)
    setSelectedUserId(target.id_utilizador)
    setEditValues({
      nome: target.nome,
      email: target.email,
      cargo: target.cargo === 'por definir' ? '' : (target.cargo || ''),
      perfil: target.perfil,
    })
    setFormErrors({})
    setFormError('')
    setPendingEdit(null)
    setDrawer({ mode: 'edit', user: target })
  }

  function closeDrawer() {
    setPendingEdit(null)
    if (busyRef.current) return
    setDrawer(null)
    setCreateValues(emptyCreate)
    setEditValues(emptyEdit)
    setResetValues(emptyReset)
    setFormErrors({})
    setFormError('')
    setResetConfirming(false)
  }

  function changeCreate(field, value) {
    setCreateValues(current => ({ ...current, [field]: value }))
    setFormErrors(current => ({ ...current, [field]: '' }))
    setFormError('')
  }

  function changeEdit(field, value) {
    setEditValues(current => ({ ...current, [field]: value }))
    setFormErrors(current => ({ ...current, [field]: '' }))
    setFormError('')
  }

  function changeReset(field, value) {
    setResetValues(current => ({ ...current, [field]: value }))
    setFormErrors(current => ({ ...current, [field]: '' }))
    setFormError('')
    setResetConfirming(false)
  }

  async function submitCreate(event) {
    event.preventDefault()
    const errors = validateCreate(createValues)
    setFormErrors(errors)
    setFormError('')
    if (Object.keys(errors).length) return
    const nome = createValues.nome.trim()
    const result = await run(() => createUser(token, {
      nome,
      email: createValues.email.trim().toLowerCase(),
      cargo: createValues.cargo.trim(),
      perfil: createValues.perfil,
      palavraPasse: createValues.palavraPasse,
    }), `O utilizador ${nome} foi criado com sucesso.`)
    if (result === true) {
      setDrawer(null)
      setCreateValues(emptyCreate)
    } else if (result?.status === 409) {
      setFormError('')
      setFormErrors(current => ({ ...current, email: result.message }))
    }
  }

  async function submitReset(event) {
    event.preventDefault()
    const errors = validatePassword(resetValues)
    setFormErrors(errors)
    setFormError('')
    if (Object.keys(errors).length) return
    if (!resetConfirming) {
      setResetConfirming(true)
      return
    }
    const target = drawer.user
    const result = await run(() => resetUserPassword(token, target.id_utilizador, resetValues.palavraPasse), `A palavra-passe de ${target.nome} foi reposta com sucesso.`)
    if (result === true) {
      setDrawer(null)
      setResetValues(emptyReset)
      setResetConfirming(false)
    }
  }

  // Nome, email, cargo e perfil: o que muda em relação aos dados atuais
  function editChanges() {
    const target = drawer.user
    const before = { nome: target.nome, email: target.email, cargo: target.cargo === 'por definir' ? '' : (target.cargo || ''), perfil: target.perfil }
    const after = { nome: editValues.nome.trim(), email: editValues.email.trim().toLowerCase(), cargo: editValues.cargo.trim(), perfil: editValues.perfil }
    const names = { nome: 'Nome', email: 'Email', cargo: 'Cargo', perfil: 'Perfil' }
    const show = (field, value) => field === 'perfil' ? labels[value] || value : value || 'por definir'
    return Object.keys(names)
      .filter(field => field === 'email' ? before.email.toLowerCase() !== after.email : before[field] !== after[field])
      .map(field => ({ field, label: names[field], from: show(field, before[field]), to: show(field, after[field]) }))
  }

  function submitEdit(event) {
    event.preventDefault()
    const errors = validateEdit(editValues)
    setFormErrors(errors)
    setFormError('')
    if (Object.keys(errors).length) return
    const changes = editChanges()
    if (!changes.length) {
      setFormError('Não há alterações para guardar.')
      return
    }
    setPendingEdit(changes)
  }

  async function confirmEdit() {
    const target = drawer.user
    const result = await run(() => updateUser(token, target.id_utilizador, {
      nome: editValues.nome.trim(),
      email: editValues.email.trim().toLowerCase(),
      cargo: editValues.cargo.trim(),
      perfil: editValues.perfil,
    }), `Os dados de ${editValues.nome.trim()} foram atualizados.`)
    setPendingEdit(null)
    if (result === true) {
      setDrawer(null)
      setEditValues(emptyEdit)
    } else if (result?.status === 409) {
      setFormError('')
      setFormErrors(current => ({ ...current, email: result.message }))
    }
  }

  return <section className="requests-card users-card">
    <div className="requests-intro">
      <h2>Lista de utilizadores</h2>
      {status === 'ready' && <span className="requests-count">{visibleUsers.length} {visibleUsers.length === 1 ? 'utilizador' : 'utilizadores'}</span>}
    </div>

    <aside className="requests-filters" aria-label="Pesquisa e filtros de utilizadores">
      <h3>Filtros</h3>
      <label>Pesquisar
        <input type="search" value={search} placeholder="Nome ou email" onChange={event => changeSearch(event.target.value)} />
      </label>
      <label>Perfil
        <select value={filters.perfil} onChange={event => changeFilter('perfil', event.target.value)}>
          <option value="">Todos</option>
          {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <div className="requests-filter-group">
        <span id="users-filter-ativo">Estado da conta</span>
        <SegmentedControl name="filtro-ativo" labelledBy="users-filter-ativo" value={filters.ativo} onChange={value => changeFilter('ativo', value)}
          options={[{ value: '', label: 'Todos' }, { value: 'true', label: 'Ativo' }, { value: 'false', label: 'Inativo' }]} />
      </div>
      <button className="requests-clear" type="button" onClick={clearFilters} disabled={!hasFilters}>Limpar filtros</button>
    </aside>

    <div className="requests-results">
      {feedback && <div className={`users-feedback users-feedback-${feedback.type}${feedbackLeaving ? ' users-feedback-leaving' : ''}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
        <span>{feedback.text}</span>
      </div>}
      {status === 'loading' && <p className="requests-message" role="status">A carregar utilizadores…</p>}
      {status === 'error' && <p className="requests-message" role="alert">Não foi possível carregar os utilizadores. {loadError} <button className="request-text-button" type="button" onClick={retry}>Tentar novamente</button></p>}
      {status === 'ready' && visibleUsers.length === 0 && <p className="requests-message">{hasFilters ? 'Não há utilizadores com estes filtros.' : 'Ainda não existem utilizadores.'}</p>}
      {status === 'ready' && visibleUsers.length > 0 && <div className="requests-list"><div className="requests-table-wrap" key={currentPage}>
        <table className="requests-table users-table" aria-label="Utilizadores">
          <thead><tr><th scope="col">Nome</th><th scope="col">Email</th><th scope="col">Perfil</th><th scope="col">Estado</th><th scope="col">Ações</th></tr></thead>
          <tbody>{pageUsers.map(item => {
            const self = Number(item.id_utilizador) === Number(user.id_utilizador)
            return <tr key={item.id_utilizador} className={Number(selectedUserId) === Number(item.id_utilizador) ? 'selected' : ''} aria-selected={Number(selectedUserId) === Number(item.id_utilizador)} tabIndex={0} onClick={() => openEdit(item)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openEdit(item) } }}>
              <td data-label="Nome"><div><strong>{item.nome}</strong>{self && <span className="users-self"> (a sua conta)</span>}{item.cargo && <small className="users-cargo">{item.cargo}</small>}</div></td>
              <td data-label="Email" className="users-email">{item.email}</td>
              <td data-label="Perfil"><span className={`users-pill users-profile-${item.perfil}`}>{labels[item.perfil] || item.perfil}</span></td>
              <td data-label="Estado"><span className={`users-pill ${item.ativo ? 'users-active' : 'users-inactive'}`}>{item.ativo ? 'Ativo' : 'Inativo'}</span></td>
              <td data-label="Ações"><div className="users-actions">
                <button type="button" className={`users-icon-button ${item.ativo ? 'users-danger' : ''}`} disabled={busy || (self && item.ativo)} title={self && item.ativo ? 'Não pode desativar a sua própria conta.' : `${item.ativo ? 'Desativar' : 'Ativar'} conta`} aria-label={`${item.ativo ? 'Desativar' : 'Ativar'} a conta de ${item.nome}`} onClick={event => { event.stopPropagation(); requestStatusChange(item) }}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M12 3v8" /><path d="M7.1 5.9a8 8 0 1 0 9.8 0" /></svg></button>
                <button type="button" className="users-icon-button" disabled={busy || self} title={self ? 'Para a sua conta, use “Alterar palavra-passe” no menu da conta.' : 'Repor palavra-passe'} aria-label={`Repor a palavra-passe de ${item.nome}`} onClick={event => { event.stopPropagation(); openReset(item) }}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="3" /><path d="m10.2 12.8 7.3-7.3 2 2-1.6 1.6 1.2 1.2-2 2-1.2-1.2-4.6 4.6" /></svg></button>
              </div></td>
            </tr>
          })}</tbody>
        </table>
      </div>
      {pageCount > 1 && <nav className="requests-pagination" aria-label="Paginação de utilizadores">
        <span>A mostrar {pageStart + 1}–{Math.min(pageStart + pageSize, visibleUsers.length)} de {visibleUsers.length}</span>
        <div className="requests-pagination-controls">
          <button className="requests-pagination-arrow" type="button" aria-label="Página anterior" onClick={() => changePage(currentPage - 1)} disabled={currentPage === 1}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m10 3-5 5 5 5" /></svg></button>
          <div className="requests-pagination-pages">{pageNumbers.map(number => <button key={number} type="button" aria-label={`Página ${number}`} aria-current={currentPage === number ? 'page' : undefined} onClick={() => changePage(number)}>{number}</button>)}{pageCount > currentPage + 2 && <span aria-hidden="true">…</span>}{pageCount > currentPage + 1 && <button type="button" aria-label={`Última página, ${pageCount}`} onClick={() => changePage(pageCount)}>{pageCount}</button>}</div>
          <button className="requests-pagination-arrow" type="button" aria-label="Página seguinte" onClick={() => changePage(currentPage + 1)} disabled={currentPage === pageCount}><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 3 5 5-5 5" /></svg></button>
        </div>
      </nav>}</div>}
    </div>

    <button className="users-add-floating" type="button" aria-label="Adicionar utilizador" title="Adicionar utilizador" onClick={openCreate} disabled={busy}>+</button>

    {pendingDeactivation && <><button className="request-confirmation-backdrop" type="button" aria-label="Fechar confirmação" disabled={busy} onClick={() => setPendingDeactivation(null)} /><section ref={confirmationRef} className="request-confirmation" role="alertdialog" aria-modal="true" tabIndex={-1} aria-labelledby="deactivate-title" aria-describedby="deactivate-description" onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.preventDefault(); setPendingDeactivation(null) } }}>
      <div className="request-confirmation-main">
        <span className="request-confirmation-icon" aria-hidden="true">!</span>
        <div className="request-confirmation-copy"><span className="request-confirmation-kicker">CONFIRMAÇÃO</span><h3 id="deactivate-title">Desativar a conta de {pendingDeactivation.nome}?</h3><p id="deactivate-description">O utilizador deixa de conseguir iniciar sessão e as sessões abertas deixam de funcionar. Pode voltar a ativar a conta mais tarde.</p></div>
        <button type="button" className="request-confirmation-close" aria-label="Fechar confirmação" disabled={busy} onClick={() => setPendingDeactivation(null)}><CloseIcon /></button>
      </div>
      <div className="request-confirmation-actions"><button type="button" disabled={busy} onClick={confirmDeactivation}>{busy ? 'A desativar…' : 'Sim, desativar'}</button></div>
    </section></>}

    <dialog ref={drawerRef} className="request-drawer users-drawer" aria-labelledby="users-drawer-title"
      onCancel={event => { event.preventDefault(); closeDrawer() }}
      onClose={() => { if (drawer) closeDrawer() }}
      onPointerDown={event => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDrawer()
      }}>
      {drawer && <>
        <div className="request-drawer-header">
          <div className="request-drawer-heading">
            <span className="request-drawer-mark" aria-hidden="true">{drawer.mode === 'create' ? '+' : drawer.mode === 'edit' ? '✎' : '⟳'}</span>
            <div><h2 id="users-drawer-title">{drawer.mode === 'create' ? 'Adicionar utilizador' : drawer.mode === 'edit' ? 'Editar utilizador' : 'Repor palavra-passe'}</h2><span>{drawer.mode === 'create' ? 'A conta fica ativa após a criação.' : `${drawer.user.nome} · ${drawer.user.email}`}</span></div>
          </div>
          <button className="request-drawer-close" type="button" aria-label="Fechar" disabled={busy} onClick={closeDrawer}><CloseIcon /></button>
        </div>

        {drawer.mode === 'create' && <form className="users-form" noValidate onSubmit={submitCreate}>
          <Field id="user-nome" label="Nome" required error={formErrors.nome}>
            <input {...inputProps('user-nome', formErrors.nome)} type="text" value={createValues.nome} maxLength={limits.nome} autoComplete="off" disabled={busy} onChange={event => changeCreate('nome', event.target.value)} />
          </Field>
          <Field id="user-email" label="Email" required error={formErrors.email}>
            <input {...inputProps('user-email', formErrors.email)} type="email" value={createValues.email} maxLength={limits.email} autoComplete="off" disabled={busy} onChange={event => changeCreate('email', event.target.value)} />
          </Field>
          <Field id="user-cargo" label="Cargo" error={formErrors.cargo} hint="Se ficar vazio, é guardado como “por definir”.">
            <input {...inputProps('user-cargo', formErrors.cargo, true)} type="text" value={createValues.cargo} maxLength={limits.cargo} autoComplete="off" disabled={busy} onChange={event => changeCreate('cargo', event.target.value)} />
          </Field>
          <Field id="user-perfil" label="Perfil" required error={formErrors.perfil}>
            <select {...inputProps('user-perfil', formErrors.perfil)} value={createValues.perfil} disabled={busy} onChange={event => changeCreate('perfil', event.target.value)}>
              <option value="">Selecione um perfil</option>
              {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field id="user-password" label="Palavra-passe" required error={formErrors.palavraPasse} hint={`Mínimo de ${minPassword} caracteres.`}>
            <input {...inputProps('user-password', formErrors.palavraPasse, true)} type="password" value={createValues.palavraPasse} autoComplete="new-password" disabled={busy} onChange={event => changeCreate('palavraPasse', event.target.value)} />
          </Field>
          <Field id="user-password-confirm" label="Confirmar palavra-passe" required error={formErrors.confirmacao}>
            <input {...inputProps('user-password-confirm', formErrors.confirmacao)} type="password" value={createValues.confirmacao} autoComplete="new-password" disabled={busy} onChange={event => changeCreate('confirmacao', event.target.value)} />
          </Field>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="users-form-actions">
            <button type="submit" className="users-primary" disabled={busy}>{busy ? 'A criar…' : 'Criar utilizador'}</button>
          </div>
        </form>}

        {drawer.mode === 'edit' && <form className="users-form" noValidate onSubmit={submitEdit}>
          <Field id="edit-user-nome" label="Nome" required error={formErrors.nome}>
            <input {...inputProps('edit-user-nome', formErrors.nome)} type="text" value={editValues.nome} maxLength={limits.nome} autoComplete="off" disabled={busy} onChange={event => changeEdit('nome', event.target.value)} />
          </Field>
          <Field id="edit-user-email" label="Email" required error={formErrors.email}>
            <input {...inputProps('edit-user-email', formErrors.email)} type="email" value={editValues.email} maxLength={limits.email} autoComplete="off" disabled={busy} onChange={event => changeEdit('email', event.target.value)} />
          </Field>
          <Field id="edit-user-cargo" label="Cargo" error={formErrors.cargo} hint="Se ficar vazio, é guardado como “por definir”.">
            <input {...inputProps('edit-user-cargo', formErrors.cargo, true)} type="text" value={editValues.cargo} maxLength={limits.cargo} autoComplete="off" disabled={busy} onChange={event => changeEdit('cargo', event.target.value)} />
          </Field>
          <Field id="edit-user-perfil" label="Perfil" required error={formErrors.perfil}>
            <select {...inputProps('edit-user-perfil', formErrors.perfil)} value={editValues.perfil} disabled={busy || Number(drawer.user.id_utilizador) === Number(user.id_utilizador)} onChange={event => changeEdit('perfil', event.target.value)}>
              {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="users-form-actions">
            <button type="submit" className="users-primary" disabled={busy}>{busy ? 'A guardar…' : 'Guardar alterações'}</button>
          </div>
        </form>}
        {drawer.mode === 'edit' && pendingEdit && <><button className="request-confirmation-backdrop" type="button" aria-label="Fechar confirmação" disabled={busy} onClick={() => setPendingEdit(null)} /><section className="request-confirmation" role="alertdialog" aria-modal="true" tabIndex={-1} ref={element => element?.focus()} aria-labelledby="edit-confirm-title" aria-describedby="edit-confirm-description" onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.preventDefault(); event.stopPropagation(); setPendingEdit(null) } }}>
          <div className="request-confirmation-main">
            <span className="request-confirmation-icon" aria-hidden="true">!</span>
            <div className="request-confirmation-copy"><span className="request-confirmation-kicker">CONFIRMAÇÃO</span><h3 id="edit-confirm-title">Guardar as alterações de {drawer.user.nome}?</h3>
              <ul id="edit-confirm-description" className="users-confirm-changes">{pendingEdit.map(change => <li key={change.field}><strong>{change.label}:</strong> {change.from} → {change.to}</li>)}</ul></div>
            <button type="button" className="request-confirmation-close" aria-label="Fechar confirmação" disabled={busy} onClick={() => setPendingEdit(null)}><CloseIcon /></button>
          </div>
          <div className="request-confirmation-actions"><button type="button" disabled={busy} onClick={confirmEdit}>{busy ? 'A guardar…' : 'Sim, guardar'}</button></div>
        </section></>}

        {drawer.mode === 'reset' && <form className="users-form" noValidate onSubmit={submitReset}>
          <p className="request-drawer-note">Defina uma palavra-passe temporária e comunique-a ao utilizador por um canal seguro. Recomenda-se que o utilizador a altere depois de iniciar sessão, em “Alterar palavra-passe”.</p>
          <Field id="reset-password" label="Nova palavra-passe" required error={formErrors.palavraPasse} hint={`Mínimo de ${minPassword} caracteres.`}>
            <input {...inputProps('reset-password', formErrors.palavraPasse, true)} type="password" value={resetValues.palavraPasse} autoComplete="new-password" disabled={busy} onChange={event => changeReset('palavraPasse', event.target.value)} />
          </Field>
          <Field id="reset-password-confirm" label="Confirmar nova palavra-passe" required error={formErrors.confirmacao}>
            <input {...inputProps('reset-password-confirm', formErrors.confirmacao)} type="password" value={resetValues.confirmacao} autoComplete="new-password" disabled={busy} onChange={event => changeReset('confirmacao', event.target.value)} />
          </Field>
          {resetConfirming && <section className="request-cancel-confirmation" aria-labelledby="reset-confirm-title">
            <div className="request-cancel-heading"><div><h3 id="reset-confirm-title">Repor a palavra-passe de {drawer.user.nome}?</h3><p>A palavra-passe atual deixa de funcionar e as sessões abertas deste utilizador são terminadas.</p></div></div>
          </section>}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="users-form-actions">
            <button type="submit" className={resetConfirming ? 'users-primary users-primary-danger' : 'users-primary'} disabled={busy}>{busy ? 'A repor…' : resetConfirming ? 'Confirmar reposição' : 'Repor palavra-passe'}</button>
          </div>
        </form>}

      </>}
    </dialog>
  </section>
}

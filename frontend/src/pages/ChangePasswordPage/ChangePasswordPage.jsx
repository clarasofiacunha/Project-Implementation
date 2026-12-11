import { useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'

const minPassword = 8
const empty = { atual: '', nova: '', confirmacao: '' }

function validate(values) {
  const errors = {}
  if (!values.atual) errors.atual = 'Indique a palavra-passe atual.'
  if (values.nova.length < minPassword) errors.nova = `A nova palavra-passe tem de ter pelo menos ${minPassword} caracteres.`
  else if (values.nova === values.atual) errors.nova = 'A nova palavra-passe tem de ser diferente da atual.'
  if (!values.confirmacao) errors.confirmacao = 'Confirme a nova palavra-passe.'
  else if (values.confirmacao !== values.nova) errors.confirmacao = 'As palavras-passe não coincidem.'
  return errors
}

export default function ChangePasswordPage() {
  const { changePassword } = useAuth()
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  function change(field, value) {
    setValues(current => ({ ...current, [field]: value }))
    setErrors(current => ({ ...current, [field]: '' }))
    setMessage('')
  }

  async function submit(event) {
    event.preventDefault()
    if (busyRef.current) return
    const next = validate(values)
    setErrors(next)
    setMessage('')
    if (Object.keys(next).length) return
    busyRef.current = true
    setBusy(true)
    try {
      await changePassword(values.atual, values.nova)
      setValues(empty)
      setDone(true)
    } catch (error) {
      setMessage(error.message)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function field(id, name, label, autoComplete, hint) {
    const error = errors[name]
    return <div className="users-field">
      <label htmlFor={id}>{label}<span className="request-required"> *</span></label>
      <input id={id} type="password" value={values[name]} autoComplete={autoComplete} disabled={busy}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        onChange={event => change(name, event.target.value)} />
      {hint && !error && <small id={`${id}-hint`}>{hint}</small>}
      {error && <small id={`${id}-error`} className="users-field-error">{error}</small>}
    </div>
  }

  if (done) {
    return <section className="utility-card password-card">
      <span className="card-kicker">PALAVRA-PASSE</span>
      <h2>Palavra-passe alterada</h2>
      <p role="status">A sua palavra-passe foi alterada com sucesso. As outras sessões abertas foram terminadas.</p>
      <a className="users-primary password-link" href="/">Continuar para a plataforma</a>
    </section>
  }

  return <section className="utility-card password-card">
    <span className="card-kicker">SEGURANÇA DA CONTA</span>
    <h2>Alterar a palavra-passe</h2>
    <form className="users-form" noValidate onSubmit={submit}>
      {field('password-current', 'atual', 'Palavra-passe atual', 'current-password')}
      {field('password-new', 'nova', 'Nova palavra-passe', 'new-password', `Mínimo de ${minPassword} caracteres.`)}
      {field('password-confirm', 'confirmacao', 'Confirmar nova palavra-passe', 'new-password')}
      {message && <p className="form-error" role="alert">{message}</p>}
      <div className="users-form-actions">
        <a className="users-secondary password-link" href="/profile">Cancelar</a>
        <button type="submit" className="users-primary" disabled={busy}>{busy ? 'A guardar…' : 'Guardar palavra-passe'}</button>
      </div>
    </form>
  </section>
}

import { useId, useMemo, useRef, useState } from 'react'

// Compara nomes sem acentos nem maiúsculas ("joao" encontra "João").
function normalizeName(value) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-PT')
}

// Campo de pessoa com lista que filtra ao escrever.
// options: [{ id, nome }] (já por ordem alfabética); value: id escolhido ('' = todos); onChange(id).
export default function PersonCombobox({ id, options, value, onChange, placeholder = 'Pesquisar por nome', allLabel = 'Todos' }) {
  const listId = useId()
  const inputRef = useRef(null)
  const selected = options.find(option => String(option.id) === String(value))
  const [text, setText] = useState(null) // null = mostrar o nome escolhido
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const shownText = text ?? selected?.nome ?? ''

  const matches = useMemo(() => {
    const query = normalizeName((text ?? '').trim())
    if (!query) return options
    // Primeiro os nomes que começam pelo texto, depois os que o contêm
    const starts = options.filter(option => normalizeName(option.nome).startsWith(query))
    const contains = options.filter(option => !starts.includes(option) && normalizeName(option.nome).includes(query))
    return [...starts, ...contains]
  }, [options, text])
  const items = [{ id: '', nome: allLabel }, ...matches]

  function choose(item) {
    onChange(item.id === '' ? '' : String(item.id))
    setText(null)
    setOpen(false)
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); setActive(index => Math.min(index + 1, items.length - 1)) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(index => Math.max(index - 1, 0)) }
    else if (event.key === 'Enter' && open) { event.preventDefault(); choose(items[active] ?? items[0]) }
    else if (event.key === 'Escape') { setOpen(false); setText(null) }
  }

  function onBlur() {
    // Ao sair: texto vazio limpa o filtro; texto que não corresponde a um nome volta ao nome escolhido
    if (text !== null && !text.trim()) onChange('')
    setText(null)
    setOpen(false)
  }

  return <div className="person-combobox">
    <input
      ref={inputRef}
      id={id}
      type="search"
      role="combobox"
      aria-expanded={open}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={open ? `${listId}-${active}` : undefined}
      autoComplete="off"
      placeholder={placeholder}
      value={shownText}
      onFocus={() => { setOpen(true); setActive(0) }}
      onChange={event => { setText(event.target.value); setOpen(true); setActive(event.target.value.trim() ? 1 : 0) }}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    />
    {open && <ul className="person-combobox-list" id={listId} role="listbox">
      {items.map((item, index) => <li
        key={item.id === '' ? 'todos' : item.id}
        id={`${listId}-${index}`}
        role="option"
        aria-selected={String(item.id) === String(value ?? '')}
        className={index === active ? 'active' : undefined}
        onMouseDown={event => { event.preventDefault(); choose(item) }}
        onMouseEnter={() => setActive(index)}
      >{item.nome}</li>)}
      {matches.length === 0 && <li className="person-combobox-empty" role="presentation">Sem resultados</li>}
    </ul>}
  </div>
}

// Escolha entre poucas opções, todas visíveis (em vez de uma lista que é preciso abrir).
// options: [{ value, label }]; value: opção escolhida; onChange(value).
export default function SegmentedControl({ id, name, options, value, onChange, disabled = false, labelledBy, invalid = false, describedBy }) {
  return <div id={id} className="segmented" role="radiogroup" aria-labelledby={labelledBy} aria-invalid={invalid || undefined} aria-describedby={describedBy}>
    {options.map(option => <label key={option.value} className="segmented-option">
      <input type="radio" name={name} value={option.value} checked={String(value) === String(option.value)} disabled={disabled} onChange={() => onChange(option.value)} />
      <span>{option.label}</span>
    </label>)}
  </div>
}

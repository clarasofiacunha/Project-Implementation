// Barra de filtros por cima de uma lista: título, "Limpar filtros" e os campos em grelha.
// Usada nas páginas de Pedidos e de Utilizadores para terem o mesmo aspeto.
export default function FiltersBar({ label, onClear, canClear, children }) {
  return <aside className="requests-filters requests-filters-bar" aria-label={label}>
    <div className="requests-filters-head">
      <h3>Filtros</h3>
      <button className="requests-clear" type="button" onClick={onClear} disabled={!canClear}>Limpar filtros</button>
    </div>
    {children}
  </aside>
}

// Coluna de filtros à esquerda de uma lista (fixa ao fazer scroll): título, "Limpar filtros" e os campos.
// Usada nas páginas de Pedidos e de Utilizadores para terem o mesmo aspeto.
export default function FiltersBar({ label, onClear, canClear, children }) {
  return <aside className="requests-filters requests-filters-side" aria-label={label}>
    <div className="requests-filters-head">
      <h3>Filtros</h3>
      <button className="requests-clear" type="button" onClick={onClear} disabled={!canClear}>Limpar filtros</button>
    </div>
    {children}
  </aside>
}

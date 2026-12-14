import { dayDate, formatDate } from '../format.js'

// Intervalo de datas com dois cursores (de / até). Os valores são dias (dayNumber).
export default function DateRangeSlider({ min, max, value, onChange, label = 'Data de criação' }) {
  const [from, to] = value
  const span = Math.max(max - min, 1)
  const left = ((from - min) / span) * 100
  const right = ((to - min) / span) * 100

  return <div className="date-range" role="group" aria-label={label}>
    <div className="date-range-values"><span>{formatDate(dayDate(from))}</span><span>{formatDate(dayDate(to))}</span></div>
    <div className="date-range-track">
      <span className="date-range-fill" style={{ left: `${left}%`, width: `${right - left}%` }} />
      {/* Com os cursores juntos, fica por cima o que ainda se pode mover: "Desde" na metade direita, "Até" na esquerda */}
      <input type="range" min={min} max={max} step={1} value={from} aria-label="Desde" style={{ zIndex: left > 50 ? 2 : 1 }} aria-valuetext={formatDate(dayDate(from))}
        onChange={event => onChange([Math.min(Number(event.target.value), to), to])} />
      <input type="range" min={min} max={max} step={1} value={to} aria-label="Até" aria-valuetext={formatDate(dayDate(to))}
        onChange={event => onChange([from, Math.max(Number(event.target.value), from)])} />
    </div>
  </div>
}

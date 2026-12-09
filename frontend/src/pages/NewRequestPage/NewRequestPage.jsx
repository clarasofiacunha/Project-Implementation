export default function NewRequestPage() {
  const steps = [
    ['01', 'Escolher um tipo', 'Instalação ou ativação de software.'],
    ['02', 'Descrever a necessidade', 'Inclua o software, o dispositivo e os detalhes do pedido.'],
    ['03', 'Acompanhar o estado', 'Acompanhe a evolução na área de pedidos.'],
  ]
  return <div className="utility-grid">
    <section className="utility-card"><span className="card-kicker">COMO VAI FUNCIONAR</span><h2>Três passos para criar um pedido</h2><div className="step-list">{steps.map(([number, title, description]) => <div className="step-item" key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></div>)}</div></section>
    <aside className="utility-card utility-highlight"><span className="card-kicker">EM BREVE</span><h2>Criar um pedido</h2><p>O formulário estará disponível quando a API de pedidos estiver pronta. Por enquanto, pode explorar a área de pedidos.</p><a className="utility-link" href="/requests">Ver pedidos <span aria-hidden="true">→</span></a></aside>
  </div>
}
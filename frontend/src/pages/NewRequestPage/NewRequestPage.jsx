export default function NewRequestPage() {
  const steps = [
    ['01', 'Escolher o tipo', 'Instalação ou ativação de software.'],
    ['02', 'Descrever a necessidade', 'Software, equipamento e contexto do pedido.'],
    ['03', 'Acompanhar o estado', 'Consultar o progresso na área de pedidos.'],
  ]
  return <div className="utility-grid">
    <section className="utility-card"><span className="card-kicker">COMO VAI FUNCIONAR</span><h2>Um pedido em três passos</h2><div className="step-list">{steps.map(([number, title, description]) => <div className="step-item" key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></div>)}</div></section>
    <aside className="utility-card utility-highlight"><span className="card-kicker">EM PREPARAÇÃO</span><h2>Criação de pedidos</h2><p>O formulário será disponibilizado quando a API de pedidos estiver pronta. Por agora, podes consultar a estrutura da área de pedidos.</p><a className="utility-link" href="/pedidos">Ver pedidos <span aria-hidden="true">→</span></a></aside>
  </div>
}

export default function NewRequestPage() {
  const steps = [
    ['01', 'Choose a type', 'Software installation or activation.'],
    ['02', 'Describe your need', 'Include the software, device and request details.'],
    ['03', 'Track the status', 'Follow progress in the requests area.'],
  ]
  return <div className="utility-grid">
    <section className="utility-card"><span className="card-kicker">HOW IT WILL WORK</span><h2>Three steps to a request</h2><div className="step-list">{steps.map(([number, title, description]) => <div className="step-item" key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></div>)}</div></section>
    <aside className="utility-card utility-highlight"><span className="card-kicker">COMING SOON</span><h2>Create a request</h2><p>The form will be available when the requests API is ready. For now, you can explore the requests area.</p><a className="utility-link" href="/requests">View requests <span aria-hidden="true">→</span></a></aside>
  </div>
}

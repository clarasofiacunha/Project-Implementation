export default function HelpPage() {
  return <div className="utility-grid">
    <section className="utility-card"><span className="card-kicker">PERGUNTAS FREQUENTES</span><h2>Como podemos ajudar?</h2><div className="help-list"><details><summary>Como inicio sessão?</summary><p>Use o e-mail e a palavra-passe da sua conta na página de início de sessão.</p></details><details><summary>Porque não consigo abrir uma página?</summary><p>Algumas áreas estão disponíveis apenas para determinados perfis. Contacte a sua equipa se precisar de acesso.</p></details><details><summary>Como termino sessão?</summary><p>Selecione “Terminar sessão” no cabeçalho. A sessão atual será revogada.</p></details></div></section>
    <aside className="utility-card utility-highlight"><span className="card-kicker">ACESSO</span><h2>Áreas por perfil</h2><p>Os colaboradores podem usar as áreas gerais. Os técnicos também têm acesso à área da equipa técnica. Os administradores têm acesso à área de administração.</p></aside>
  </div>
}

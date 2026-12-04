export default function HelpPage() {
  return <div className="utility-grid">
    <section className="utility-card"><span className="card-kicker">PERGUNTAS FREQUENTES</span><h2>Como podemos ajudar?</h2><div className="help-list"><details><summary>Como entro na plataforma?</summary><p>Usa o email e a palavra-passe da tua conta no ecrã de login.</p></details><details><summary>Porque não consigo abrir uma página?</summary><p>Algumas áreas estão disponíveis apenas para determinados perfis. Se precisares de acesso, fala com a tua equipa.</p></details><details><summary>Como termino a sessão?</summary><p>Seleciona «Terminar sessão» no cabeçalho. A sessão atual será revogada.</p></details></div></section>
    <aside className="utility-card utility-highlight"><span className="card-kicker">ACESSO</span><h2>Áreas por perfil</h2><p>Colaboradores consultam as áreas gerais. Técnicos também acedem à equipa técnica. Administradores têm acesso adicional à administração.</p></aside>
  </div>
}

export default function HelpPage() {
  return <div className="utility-grid">
    <section className="utility-card"><span className="card-kicker">FREQUENTLY ASKED QUESTIONS</span><h2>How can we help?</h2><div className="help-list"><details><summary>How do I sign in?</summary><p>Use your account email and password on the login page.</p></details><details><summary>Why can’t I open a page?</summary><p>Some areas are only available to certain roles. Contact your team if you need access.</p></details><details><summary>How do I sign out?</summary><p>Select “Sign out” in the header. Your current session will be revoked.</p></details></div></section>
    <aside className="utility-card utility-highlight"><span className="card-kicker">ACCESS</span><h2>Areas by role</h2><p>Employees can use the general areas. Technicians can also access the technical team area. Administrators have access to the administration area.</p></aside>
  </div>
}

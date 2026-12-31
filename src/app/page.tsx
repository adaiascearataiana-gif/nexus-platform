const capabilities = [
  {
    code: "01",
    title: "Organizações",
    description: "Tenants, membros, convites e ciclo de vida de cada cliente.",
    status: "Fundação planejada",
    id: "organizations",
  },
  {
    code: "02",
    title: "Aplicações",
    description: "Catálogo, ambientes, versões e conexões sem fundir projetos.",
    status: "Fundação planejada",
    id: "applications",
  },
  {
    code: "03",
    title: "Acesso e segurança",
    description: "Identidade, permissões, políticas e trilha de auditoria.",
    status: "Em arquitetura",
    id: "security",
  },
  {
    code: "04",
    title: "Operações",
    description: "Saúde, eventos, integrações e visão operacional consolidada.",
    status: "Roadmap",
    id: "operations",
  },
];

export default function Home() {
  return (
    <main className="shell" id="overview">
      <aside className="rail" aria-label="Navegação principal">
        <a className="brand-mark" href="#overview" aria-label="NEXUS — visão geral">N</a>
        <div className="rail-divider" />
        <a className="rail-item active" href="#overview" aria-label="Visão geral" aria-current="page">◫</a>
        <a className="rail-item" href="#organizations" aria-label="Organizações">◎</a>
        <a className="rail-item" href="#applications" aria-label="Aplicações">▦</a>
        <a className="rail-item" href="#security" aria-label="Acesso e segurança">⌘</a>
        <div className="rail-bottom">v0.1</div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><b>/</b> Visão geral</div>
          <div className="topbar-right">
            <span className="environment"><i /> AMBIENTE DE DESENVOLVIMENTO</span>
            <div className="avatar">N</div>
          </div>
        </header>

        <div className="content">
          <div className="eyebrow"><span className="pulse" /> CONTROL PLANE · FOUNDATION</div>
          <div className="hero">
            <div>
              <p className="overline">BEM-VINDO AO NEXUS</p>
              <h1>Um centro de comando.<br /><em>Várias aplicações.</em></h1>
              <p className="intro">
                Gerencie organizações, produtos e operações em um só lugar,
                preservando a independência e os dados de cada aplicação.
              </p>
            </div>
            <div className="orbit" aria-hidden="true">
              <div className="orbit-ring ring-one" />
              <div className="orbit-ring ring-two" />
              <div className="orbit-core">N</div>
              <span className="orbit-node node-a">ORG</span>
              <span className="orbit-node node-b">APP</span>
              <span className="orbit-node node-c">API</span>
            </div>
          </div>

          <div className="section-heading">
            <div><span className="overline">PLATAFORMA</span><h2>Áreas de gestão</h2></div>
            <span className="section-note">VISÃO INICIAL · 2027</span>
          </div>

          <div className="capability-grid">
            {capabilities.map((item) => (
              <article className="capability-card" id={item.id} key={item.code}>
                <div className="card-top"><span>{item.code}</span><span className="card-arrow" aria-hidden="true">↗</span></div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <div className="card-status"><i />{item.status}</div>
              </article>
            ))}
          </div>

          <section className="foundation-note" id="operations" aria-labelledby="foundation-title">
            <div className="note-icon" aria-hidden="true">✳</div>
            <div>
              <h3 id="foundation-title">Construído para manter cada cliente no seu próprio espaço.</h3>
              <p>
                O NEXUS controlará metadados, identidade e integrações. Os dados
                operacionais dos produtos continuarão nos ambientes de origem.
              </p>
            </div>
            <span className="note-tag">ISOLAMENTO POR PADRÃO</span>
          </section>

          <footer>
            <span>NEXUS PLATFORM <b>·</b> FUNDAÇÃO 0.1.0</span>
            <span>DESENVOLVIMENTO PRIVADO <b>·</b> NÃO É PRODUÇÃO</span>
          </footer>
        </div>
      </section>
    </main>
  );
}

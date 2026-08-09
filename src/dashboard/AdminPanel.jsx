import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export default function AdminPanel({ session }) {
  const [empresas, setEmpresas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => { loadEmpresas(); }, []);

  async function loadEmpresas() {
    const { data } = await supabase
      .from("empresas")
      .select("*")
      .order("criado_em", { ascending: false });
    setEmpresas(data || []);
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  const filtered = empresas.filter(e =>
    e.nome.toLowerCase().includes(search.toLowerCase()) ||
    e.tipo.toLowerCase().includes(search.toLowerCase())
  );

  const tipoCount = empresas.reduce((acc, e) => {
    acc[e.tipo] = (acc[e.tipo] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="dash-root">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-logo">⌘ </span>
          <span>HUBLE</span>
        </div>
        <nav className="sidebar-nav">
          <button className="nav-item active">
            <span className="nav-icon">▦</span>
            <span>Empresas</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar admin">A</div>
            <div className="user-info">
              <span className="user-name">Administrador</span>
              <span className="user-type">admin</span>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout}>Sair</button>
        </div>
      </aside>

      <main className="dash-main">
        <div className="dash-header">
          <div>
            <h2 className="page-title">Painel Administrativo</h2>
            <p className="page-sub">Gestão de todas as empresas cadastradas</p>
          </div>
        </div>

        <div className="dash-content">
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon blue">▦</div>
              <div>
                <p className="stat-label">Total de empresas</p>
                <p className="stat-value">{empresas.length}</p>
              </div>
            </div>
            {Object.entries(tipoCount).map(([tipo, count]) => (
              <div className="stat-card" key={tipo}>
                <div className="stat-icon green">◈</div>
                <div>
                  <p className="stat-label" style={{textTransform:"capitalize"}}>{tipo}s</p>
                  <p className="stat-value">{count}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="panel" style={{marginTop: "2rem"}}>
            <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"1.5rem"}}>
              <h3 className="panel-title" style={{margin:0}}>Empresas cadastradas</h3>
              <input
                className="search-input"
                placeholder="Buscar empresa..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {loading ? (
              <div style={{textAlign:"center", padding:"3rem"}}><div className="loader" /></div>
            ) : filtered.length === 0 ? (
              <div className="empty-state">Nenhuma empresa encontrada.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Empresa</th>
                    <th>Tipo</th>
                    <th>ID do usuário</th>
                    <th>Cadastro</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(e => (
                    <tr key={e.id}>
                      <td><strong>{e.nome}</strong></td>
                      <td><span className="badge">{e.tipo}</span></td>
                      <td style={{color:"var(--text-muted)", fontSize:"0.75rem"}}>{e.user_id}</td>
                      <td style={{color:"var(--text-muted)"}}>{new Date(e.criado_em).toLocaleDateString("pt-BR")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
import { useState, useEffect } from "react";
import { Timer, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabase";

const HORAS_OPCOES = [0, 1, 2, 3, 4, 5];
const MINUTOS_OPCOES = [0, 15, 20, 30, 45];

function minutosParaTexto(min) {
  if (!min) return "0 min";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export default function Servicos({ empresaId }) {
  const [servicos, setServicos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(null);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ 
    nome: "", 
    preco: "", 
    horas: 1, 
    minutos: 0,
    horasCustom: "",
    minutosCustom: "",
    isHorasCustom: false,
    isMinutosCustom: false
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadServicos(); }, []);

  async function loadServicos() {
    const { data } = await supabase.from("servicos").select("*")
      .eq("empresa_id", empresaId).order("nome");
    setServicos(data || []);
    setLoading(false);
  }

  function openNew() {
    setEditando(null);
    setForm({ 
      nome: "", 
      preco: "", 
      horas: 1, 
      minutos: 0,
      horasCustom: "",
      minutosCustom: "",
      isHorasCustom: false,
      isMinutosCustom: false
    });
    setShowForm(true);
  }

  function openEdit(s) {
    setEditando(s.id);
    const totalMin = s.duracao_min || 60;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    
    const hCustom = !HORAS_OPCOES.includes(h);
    const mCustom = !MINUTOS_OPCOES.includes(m);

    setForm({
      nome: s.nome,
      preco: s.preco,
      horas: hCustom ? "custom" : h,
      minutos: mCustom ? "custom" : m,
      horasCustom: hCustom ? String(h) : "",
      minutosCustom: mCustom ? String(m) : "",
      isHorasCustom: hCustom,
      isMinutosCustom: mCustom
    });
    setShowForm(true);
  }

  function getDuracaoMin() {
    const h = form.isHorasCustom ? (parseInt(form.horasCustom) || 0) : (parseInt(form.horas) || 0);
    const m = form.isMinutosCustom ? (parseInt(form.minutosCustom) || 0) : (parseInt(form.minutos) || 0);
    return (h * 60) + m;
  }

  async function handleSave() {
    const duracao = getDuracaoMin();
    if (!form.nome || !form.preco || duracao === 0) return;
    setSaving(true);
    if (editando) {
      await supabase.from("servicos").update({
        nome: form.nome, preco: parseFloat(form.preco), duracao_min: duracao,
      }).eq("id", editando);
    } else {
      await supabase.from("servicos").insert({
        empresa_id: empresaId, nome: form.nome,
        preco: parseFloat(form.preco), duracao_min: duracao,
      });
    }
    await loadServicos();
    setShowForm(false);
    setSaving(false);
  }

  async function handleDelete() {
    if (!showConfirmDelete) return;
    await supabase.from("servicos").delete().eq("id", showConfirmDelete.id);
    setShowConfirmDelete(null);
    await loadServicos();
  }

  async function toggleAtivo(id, ativo) {
    await supabase.from("servicos").update({ ativo: !ativo }).eq("id", id);
    await loadServicos();
  }

  const duracaoSelecionada = getDuracaoMin();

  return (
    <div className="dash-content">
      <div className="stats-grid" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot blue" />Total de serviços</p>
          <p className="stat-value">{servicos.length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot green" />Ativos</p>
          <p className="stat-value">{servicos.filter(s => s.ativo).length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot purple" />Ticket médio</p>
          <p className="stat-value">
            R$ {servicos.length > 0 ? (servicos.reduce((a, s) => a + parseFloat(s.preco), 0) / servicos.length).toFixed(2) : "0.00"}
          </p>
        </div>
      </div>

      <div className="panel" style={{ marginTop: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
          <h3 className="panel-title" style={{ margin: 0 }}>Serviços</h3>
          <button className="btn-primary" onClick={openNew}>+ Novo serviço</button>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "3rem" }}><div className="loader" /></div>
        ) : servicos.length === 0 ? (
          <div className="empty-state">Nenhum serviço cadastrado ainda.</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Serviço</th><th>Preço</th><th>Duração</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              {servicos.map(s => (
                <tr key={s.id}>
                  <td><strong>{s.nome}</strong></td>
                  <td>R$ {parseFloat(s.preco).toFixed(2)}</td>
                  <td style={{ color: "var(--text-muted)" }}>{minutosParaTexto(s.duracao_min)}</td>
                  <td>
                    <span className={`badge ${s.ativo ? "badge-green" : "badge-red"}`}>
                      {s.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button className="btn-action edit" onClick={() => openEdit(s)}>Editar</button>
                      <button className="btn-action edit" onClick={() => toggleAtivo(s.id, s.ativo)}>
                        {s.ativo ? "Desativar" : "Ativar"}
                      </button>
                      <button className="btn-action delete" onClick={() => setShowConfirmDelete(s)}>Remover</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">{editando ? "Editar serviço" : "Novo serviço"}</h3>

            <div className="field">
              <label>Nome do serviço</label>
              <input placeholder="Ex: Consulta, Implante, Banho e tosa..."
                value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} />
            </div>

            <div className="field">
              <label>Preço (R$)</label>
              <input type="number" step="0.01" placeholder="0.00"
                value={form.preco} onChange={e => setForm({ ...form, preco: e.target.value })} />
            </div>

            <div className="field">
              <label>Duração</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "0.25rem" }}>
                
                {/* Horas */}
                <div>
                  <p style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "0.5rem", textTransform: "uppercase" }}>Horas</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
                    {HORAS_OPCOES.map(h => (
                      <button key={h} type="button"
                        className={`filter-btn ${!form.isHorasCustom && form.horas === h ? "active" : ""}`}
                        onClick={() => setForm({ ...form, horas: h, isHorasCustom: false, horasCustom: "" })}
                        style={{ minWidth: 36 }}>
                        {h}h
                      </button>
                    ))}
                    <button type="button"
                      className={`filter-btn ${form.isHorasCustom ? "active" : ""}`}
                      onClick={() => setForm({ ...form, isHorasCustom: true, horas: "custom" })}
                      style={{ minWidth: 36 }}>
                      +
                    </button>
                  </div>
                  {form.isHorasCustom && (
                    <input type="number" placeholder="Horas" value={form.horasCustom}
                      onChange={e => setForm({ ...form, horasCustom: e.target.value })}
                      style={{ marginTop: "0.5rem", padding: "4px 8px", fontSize: "0.8rem" }} />
                  )}
                </div>

                {/* Minutos */}
                <div>
                  <p style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "0.5rem", textTransform: "uppercase" }}>Minutos</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
                    {MINUTOS_OPCOES.map(m => (
                      <button key={m} type="button"
                        className={`filter-btn ${!form.isMinutosCustom && form.minutos === m ? "active" : ""}`}
                        onClick={() => setForm({ ...form, minutos: m, isMinutosCustom: false, minutosCustom: "" })}
                        style={{ minWidth: 36 }}>
                        {m}m
                      </button>
                    ))}
                    <button type="button"
                      className={`filter-btn ${form.isMinutosCustom ? "active" : ""}`}
                      onClick={() => setForm({ ...form, isMinutosCustom: true, minutos: "custom" })}
                      style={{ minWidth: 36 }}>
                      +
                    </button>
                  </div>
                  {form.isMinutosCustom && (
                    <input type="number" placeholder="Min" value={form.minutosCustom}
                      onChange={e => setForm({ ...form, minutosCustom: e.target.value })}
                      style={{ marginTop: "0.5rem", padding: "4px 8px", fontSize: "0.8rem" }} />
                  )}
                </div>
              </div>

              {duracaoSelecionada > 0 && (
                <div style={{ marginTop: "0.875rem", background: "var(--accent-light)", border: "1px solid var(--accent-mid)", borderRadius: "var(--radius-sm)", padding: "0.5rem 0.875rem", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.835rem", color: "var(--accent)", fontWeight: 600 }}>
                  <Timer size={15} strokeWidth={2.2} /> Duração total: {minutosParaTexto(duracaoSelecionada)}
                </div>
              )}

              {duracaoSelecionada === 0 && (
                <div style={{ marginTop: "0.5rem", fontSize: "0.75rem", color: "var(--red)" }}>
                  Selecione pelo menos 15 minutos de duração.
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "1rem", marginTop: "0.5rem" }}>
              <button className="btn-secondary" onClick={() => setShowForm(false)} style={{ flex: 1 }}>Cancelar</button>
              <button className="btn-primary" onClick={handleSave}
                disabled={saving || duracaoSelecionada === 0} style={{ flex: 1 }}>
                {saving ? <span className="btn-loader" /> : editando ? "Salvar" : "Adicionar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmDelete && (
        <div className="modal-overlay" onClick={() => setShowConfirmDelete(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div style={{ textAlign: "center", padding: "0.5rem 0" }}>
              <div style={{
                width: 48, height: 48, borderRadius: "50%",
                background: "var(--red-bg)", color: "var(--red)",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 0.75rem",
              }}>
                <Trash2 size={22} strokeWidth={2.2} />
              </div>
              <h3 className="modal-title" style={{ textAlign: "center", marginBottom: "0.5rem" }}>Remover serviço?</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", lineHeight: 1.6 }}>
                Você está prestes a remover <strong style={{ color: "var(--text)" }}>{showConfirmDelete.nome}</strong>. Esta ação não pode ser desfeita.
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
              <button className="btn-secondary" onClick={() => setShowConfirmDelete(null)} style={{ flex: 1 }}>Cancelar</button>
              <button onClick={handleDelete}
                style={{ flex: 1, background: "var(--red)", color: "white", border: "none", borderRadius: "var(--radius-sm)", padding: "0.625rem 1.25rem", fontFamily: "var(--font-body)", fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}>
                Sim, remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
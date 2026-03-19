import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

const DURACOES = ["15","20","30","45","60","90","120"];

export default function Servicos({ empresaId }) {
  const [servicos, setServicos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(null);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ nome:"", preco:"", duracao_min:"60", duracaoCustom:"" });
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
    setForm({ nome:"", preco:"", duracao_min:"60", duracaoCustom:"" });
    setShowForm(true);
  }

  function openEdit(s) {
    setEditando(s.id);
    const durStr = String(s.duracao_min);
    const isCustom = !DURACOES.includes(durStr);
    setForm({ nome:s.nome, preco:s.preco, duracao_min: isCustom ? "custom" : durStr, duracaoCustom: isCustom ? durStr : "" });
    setShowForm(true);
  }

  function getDuracao() {
    if (form.duracao_min === "custom") return parseInt(form.duracaoCustom) || 60;
    return parseInt(form.duracao_min);
  }

  async function handleSave() {
    if (!form.nome || !form.preco) return;
    setSaving(true);
    if (editando) {
      await supabase.from("servicos").update({
        nome: form.nome, preco: parseFloat(form.preco), duracao_min: getDuracao(),
      }).eq("id", editando);
    } else {
      await supabase.from("servicos").insert({
        empresa_id: empresaId, nome: form.nome,
        preco: parseFloat(form.preco), duracao_min: getDuracao(),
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

  return (
    <div className="dash-content">
      <div className="stats-grid" style={{gridTemplateColumns:"repeat(3,1fr)"}}>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot blue"/>Total de serviços</p>
          <p className="stat-value">{servicos.length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot green"/>Ativos</p>
          <p className="stat-value">{servicos.filter(s=>s.ativo).length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot purple"/>Ticket médio</p>
          <p className="stat-value">
            R$ {servicos.length > 0 ? (servicos.reduce((a,s)=>a+parseFloat(s.preco),0)/servicos.length).toFixed(2) : "0.00"}
          </p>
        </div>
      </div>

      <div className="panel" style={{marginTop:"1.5rem"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"1.5rem"}}>
          <h3 className="panel-title" style={{margin:0}}>Serviços</h3>
          <button className="btn-primary" onClick={openNew}>+ Novo serviço</button>
        </div>

        {loading ? (
          <div style={{textAlign:"center",padding:"3rem"}}><div className="loader"/></div>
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
                  <td style={{color:"var(--text-muted)"}}>{s.duracao_min} min</td>
                  <td>
                    <span className={`badge ${s.ativo?"badge-green":"badge-red"}`}>
                      {s.ativo?"Ativo":"Inativo"}
                    </span>
                  </td>
                  <td>
                    <div style={{display:"flex",gap:"0.5rem"}}>
                      <button className="btn-action edit" onClick={()=>openEdit(s)}>Editar</button>
                      <button className="btn-action edit" onClick={()=>toggleAtivo(s.id,s.ativo)}>
                        {s.ativo?"Desativar":"Ativar"}
                      </button>
                      <button className="btn-action delete" onClick={()=>setShowConfirmDelete(s)}>Remover</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={()=>setShowForm(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 className="modal-title">{editando?"Editar serviço":"Novo serviço"}</h3>
            <div className="field">
              <label>Nome do serviço</label>
              <input placeholder="Ex: Consulta, Banho e tosa..." value={form.nome}
                onChange={e=>setForm({...form,nome:e.target.value})} />
            </div>
            <div className="field">
              <label>Preço (R$)</label>
              <input type="number" step="0.01" placeholder="0.00" value={form.preco}
                onChange={e=>setForm({...form,preco:e.target.value})} />
            </div>
            <div className="field">
              <label>Duração</label>
              <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap",marginTop:"0.25rem"}}>
                {DURACOES.map(v => (
                  <button key={v} type="button"
                    className={`filter-btn ${form.duracao_min===v?"active":""}`}
                    onClick={()=>setForm({...form,duracao_min:v,duracaoCustom:""})}>
                    {v} min
                  </button>
                ))}
                <button type="button"
                  className={`filter-btn ${form.duracao_min==="custom"?"active":""}`}
                  onClick={()=>setForm({...form,duracao_min:"custom"})}>
                  Personalizado
                </button>
              </div>
              {form.duracao_min === "custom" && (
                <input type="number" min="1" placeholder="Ex: 75"
                  value={form.duracaoCustom}
                  onChange={e=>setForm({...form,duracaoCustom:e.target.value})}
                  style={{marginTop:"0.5rem"}} />
              )}
            </div>
            <div style={{display:"flex",gap:"1rem",marginTop:"0.5rem"}}>
              <button className="btn-secondary" onClick={()=>setShowForm(false)} style={{flex:1}}>Cancelar</button>
              <button className="btn-primary" onClick={handleSave} disabled={saving} style={{flex:1}}>
                {saving?<span className="btn-loader"/>:editando?"Salvar":"Adicionar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmDelete && (
        <div className="modal-overlay" onClick={()=>setShowConfirmDelete(null)}>
          <div className="modal" onClick={e=>e.stopPropagation()} style={{maxWidth:400}}>
            <div style={{textAlign:"center",padding:"0.5rem 0"}}>
              <div style={{fontSize:"2rem",marginBottom:"0.75rem"}}>🗑️</div>
              <h3 className="modal-title" style={{textAlign:"center",marginBottom:"0.5rem"}}>Remover serviço?</h3>
              <p style={{color:"var(--text-muted)",fontSize:"0.85rem",lineHeight:1.6}}>
                Você está prestes a remover <strong style={{color:"var(--text)"}}>{showConfirmDelete.nome}</strong>. Esta ação não pode ser desfeita.
              </p>
            </div>
            <div style={{display:"flex",gap:"0.75rem",marginTop:"1rem"}}>
              <button className="btn-secondary" onClick={()=>setShowConfirmDelete(null)} style={{flex:1}}>Cancelar</button>
              <button onClick={handleDelete}
                style={{flex:1,background:"var(--red)",color:"white",border:"none",borderRadius:"var(--radius-sm)",padding:"0.625rem 1.25rem",fontFamily:"'Geist',sans-serif",fontSize:"0.875rem",fontWeight:500,cursor:"pointer"}}>
                Sim, remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
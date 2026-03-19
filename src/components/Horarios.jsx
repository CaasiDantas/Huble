import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export default function Horarios({ empresaId }) {
  const [horarios, setHorarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showAlmoco, setShowAlmoco] = useState(false);
  const [form, setForm] = useState({ tipo:"fixo", data:"", hora:"", diasSemana:[], horaInicio:"", horaFim:"", intervalo:"60", intervaloCustom:"" });
  const [almocoForm, setAlmocoForm] = useState({ diasSemana:[], inicio:"12:00", fim:"13:00" });
  const [saving, setSaving] = useState(false);
  const [filtroData, setFiltroData] = useState("");
  const [selecionados, setSelecionados] = useState([]);
  const [deletingLote, setDeletingLote] = useState(false);

  const [almocoConfig, setAlmocoConfig] = useState(null);

  useEffect(() => { loadHorarios(); loadAlmoco(); }, []);

  async function loadAlmoco() {
    const { data } = await supabase.from("empresas").select("almoco_dias, almoco_inicio, almoco_fim").eq("id", empresaId).single();
    if (data?.almoco_dias) {
      const config = { diasSemana: JSON.parse(data.almoco_dias), inicio: data.almoco_inicio, fim: data.almoco_fim };
      setAlmocoConfig(config);
      setAlmocoForm(config);
    }
  }

  async function loadHorarios() {
    const { data } = await supabase.from("horarios").select("*")
      .eq("empresa_id", empresaId).order("data").order("hora");
    setHorarios(data || []);
    setLoading(false);
  }

  function getIntervalo() {
    if (form.intervalo === "custom") return parseInt(form.intervaloCustom) || 60;
    return parseInt(form.intervalo);
  }

  async function handleSave() {
    setSaving(true);
    if (form.tipo === "manual") {
      await supabase.from("horarios").insert({ empresa_id: empresaId, data: form.data, hora: form.hora, ocupado: false });
    } else {
      const inserir = [];
      const dias = form.diasSemana.map(Number);
      const intervaloMin = getIntervalo();

      // Carrega config de almoço
      const almocoIniMin = almocoConfig ? (() => { const [h,m] = almocoConfig.inicio.split(":").map(Number); return h*60+m; })() : null;
      const almocoFimMin = almocoConfig ? (() => { const [h,m] = almocoConfig.fim.split(":").map(Number); return h*60+m; })() : null;
      const almocoDias = almocoConfig ? almocoConfig.diasSemana.map(Number) : [];

      for (let i = 0; i < 30; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i);
        const diaSemana = d.getDay();
        if (!dias.includes(diaSemana)) continue;
        const dataStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
        let [h, m] = form.horaInicio.split(":").map(Number);
        const [hFim, mFim] = form.horaFim.split(":").map(Number);
        while (h * 60 + m <= hFim * 60 + mFim) {
          const minAtual = h * 60 + m;
          // Pula horários de almoço se esse dia está configurado
          const ehAlmoco = almocoConfig && almocoDias.includes(diaSemana) && minAtual >= almocoIniMin && minAtual <= almocoFimMin;
          if (!ehAlmoco) {
            inserir.push({ empresa_id: empresaId, data: dataStr, hora: `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`, ocupado: false });
          }
          m += intervaloMin; if (m >= 60) { h += Math.floor(m/60); m = m % 60; }
        }
      }
      if (inserir.length > 0) await supabase.from("horarios").insert(inserir);
    }
    await loadHorarios();
    setShowForm(false);
    setSaving(false);
  }

  async function handleAlmoco() {
    if (almocoForm.diasSemana.length === 0) return;
    setSaving(true);

    // Salva configuração na empresa
    await supabase.from("empresas").update({
      almoco_dias: JSON.stringify(almocoForm.diasSemana),
      almoco_inicio: almocoForm.inicio,
      almoco_fim: almocoForm.fim,
    }).eq("id", empresaId);
    setAlmocoConfig(almocoForm);

    const dias = almocoForm.diasSemana.map(Number);
    const [hIni, mIni] = almocoForm.inicio.split(":").map(Number);
    const [hFim, mFim] = almocoForm.fim.split(":").map(Number);
    const iniMin = hIni * 60 + mIni;
    const fimMin = hFim * 60 + mFim;

    // Filtra horários disponíveis nos dias selecionados dentro do intervalo
    const paraBloquear = horarios.filter(h => {
      if (h.ocupado) return false;
      const [ano, mes, dia] = h.data.split("-").map(Number);
      const d = new Date(ano, mes - 1, dia);
      const diaSemana = d.getDay();
      if (!dias.includes(diaSemana)) return false;
      const [hh, mm] = h.hora.split(":").map(Number);
      const min = hh * 60 + mm;
      return min >= iniMin && min <= fimMin;
    }).map(h => h.id);

    // Deleta em batches de 50
    for (let i = 0; i < paraBloquear.length; i += 50) {
      const batch = paraBloquear.slice(i, i + 50);
      await supabase.from("horarios").delete().in("id", batch);
    }

    await loadHorarios();
    setShowAlmoco(false);
    setSaving(false);
  }

  async function handleDelete(id) {
    await supabase.from("horarios").delete().eq("id", id);
    setSelecionados(s => s.filter(sid => sid !== id));
    await loadHorarios();
  }

  async function handleDeleteLote() {
    if (selecionados.length === 0) return;
    setDeletingLote(true);
    // Deleta em batches de 50 para evitar erro 400
    for (let i = 0; i < selecionados.length; i += 50) {
      const batch = selecionados.slice(i, i + 50);
      await supabase.from("horarios").delete().in("id", batch);
    }
    setSelecionados([]);
    await loadHorarios();
    setDeletingLote(false);
  }

  function toggleSelecionado(id) {
    setSelecionados(s => s.includes(id) ? s.filter(sid => sid !== id) : [...s, id]);
  }

  function toggleTodos() {
    const disponiveis = filtrado.filter(h => !h.ocupado).map(h => h.id);
    if (selecionados.length === disponiveis.length) setSelecionados([]);
    else setSelecionados(disponiveis);
  }

  const diasNomes = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
  const hoje = new Date().toISOString().split("T")[0];
  const filtrado = horarios.filter(h => !filtroData || h.data === filtroData);
  const disponiveisFiltrados = filtrado.filter(h => !h.ocupado);
  const todosSelec = disponiveisFiltrados.length > 0 && selecionados.length === disponiveisFiltrados.length;

  return (
    <div className="dash-content">
      <div className="stats-grid" style={{gridTemplateColumns:"repeat(3,1fr)"}}>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot blue"/>Total de horários</p>
          <p className="stat-value">{horarios.length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot green"/>Disponíveis</p>
          <p className="stat-value">{horarios.filter(h=>!h.ocupado && h.data >= hoje).length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot yellow"/>Ocupados</p>
          <p className="stat-value">{horarios.filter(h=>h.ocupado).length}</p>
        </div>
      </div>

      <div className="panel" style={{marginTop:"1.5rem"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"1.5rem",flexWrap:"wrap",gap:"1rem"}}>
          <h3 className="panel-title" style={{margin:0}}>Horários disponíveis</h3>
          <div style={{display:"flex",gap:"0.75rem",alignItems:"center",flexWrap:"wrap"}}>
            <input type="date" className="search-input" style={{width:"auto"}}
              value={filtroData} onChange={e=>setFiltroData(e.target.value)} />
            <button className="btn-secondary" onClick={()=>setShowAlmoco(true)}>🍽 Horário de almoço</button>
            <button className="btn-primary" onClick={()=>setShowForm(true)}>+ Adicionar horários</button>
          </div>
        </div>

        {selecionados.length > 0 && (
          <div style={{display:"flex",alignItems:"center",gap:"1rem",padding:"0.75rem 1rem",background:"var(--red-bg)",border:"1px solid var(--red)",borderRadius:"var(--radius-sm)",marginBottom:"1rem"}}>
            <span style={{fontSize:"0.835rem",color:"var(--red)",fontWeight:600}}>{selecionados.length} horário(s) selecionado(s)</span>
            <button onClick={handleDeleteLote} disabled={deletingLote}
              style={{background:"var(--red)",color:"white",border:"none",borderRadius:"var(--radius-sm)",padding:"0.375rem 0.875rem",fontFamily:"'Geist',sans-serif",fontSize:"0.8rem",fontWeight:500,cursor:"pointer"}}>
              {deletingLote ? <span className="btn-loader"/> : "Remover selecionados"}
            </button>
            <button onClick={()=>setSelecionados([])}
              style={{background:"none",border:"none",color:"var(--text-muted)",cursor:"pointer",fontSize:"0.8rem"}}>
              Cancelar
            </button>
          </div>
        )}

        {loading ? (
          <div style={{textAlign:"center",padding:"3rem"}}><div className="loader"/></div>
        ) : filtrado.length === 0 ? (
          <div className="empty-state">Nenhum horário cadastrado ainda.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{width:40}}>
                  <input type="checkbox" checked={todosSelec} onChange={toggleTodos} style={{cursor:"pointer"}} />
                </th>
                <th>Data</th><th>Hora</th><th>Status</th><th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtrado.map(h => (
                <tr key={h.id} style={{background:selecionados.includes(h.id)?"var(--red-bg)":""}}>
                  <td>
                    {!h.ocupado && (
                      <input type="checkbox" checked={selecionados.includes(h.id)}
                        onChange={()=>toggleSelecionado(h.id)} style={{cursor:"pointer"}} />
                    )}
                  </td>
                  <td>{new Date(h.data+"T00:00:00").toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"2-digit"})}</td>
                  <td><strong>{h.hora?.slice(0,5)}</strong></td>
                  <td><span className={`badge ${h.ocupado?"badge-red":"badge-green"}`}>{h.ocupado?"Ocupado":"Disponível"}</span></td>
                  <td>{!h.ocupado && <button className="btn-action delete" onClick={()=>handleDelete(h.id)}>Remover</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal adicionar horários */}
      {showForm && (
        <div className="modal-overlay" onClick={()=>setShowForm(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 className="modal-title">Adicionar horários</h3>
            <div className="field">
              <label>Tipo</label>
              <select value={form.tipo} onChange={e=>setForm({...form,tipo:e.target.value})}>
                <option value="fixo">Horários fixos por dia da semana (próximos 30 dias)</option>
                <option value="manual">Horário manual (data e hora específica)</option>
              </select>
            </div>

            {form.tipo === "manual" ? (
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"1rem"}}>
                <div className="field"><label>Data</label>
                  <input type="date" value={form.data} onChange={e=>setForm({...form,data:e.target.value})} />
                </div>
                <div className="field"><label>Hora</label>
                  <input type="time" value={form.hora} onChange={e=>setForm({...form,hora:e.target.value})} />
                </div>
              </div>
            ) : (
              <>
                <div className="field">
                  <label>Dias da semana</label>
                  <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap",marginTop:"0.25rem"}}>
                    {diasNomes.map((d,i) => (
                      <button key={i} type="button"
                        className={`filter-btn ${form.diasSemana.includes(String(i))?"active":""}`}
                        onClick={()=>{
                          const novo = form.diasSemana.includes(String(i))
                            ? form.diasSemana.filter(x=>x!==String(i))
                            : [...form.diasSemana, String(i)];
                          setForm({...form,diasSemana:novo});
                        }}>{d}</button>
                    ))}
                  </div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"1rem"}}>
                  <div className="field"><label>Hora início</label>
                    <input type="time" value={form.horaInicio} onChange={e=>setForm({...form,horaInicio:e.target.value})} />
                  </div>
                  <div className="field"><label>Hora fim</label>
                    <input type="time" value={form.horaFim} onChange={e=>setForm({...form,horaFim:e.target.value})} />
                  </div>
                </div>
                <div className="field">
                  <label>Intervalo entre horários</label>
                  <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap",marginTop:"0.25rem"}}>
                    {["15","20","30","45","60","90","120"].map(v => (
                      <button key={v} type="button"
                        className={`filter-btn ${form.intervalo===v?"active":""}`}
                        onClick={()=>setForm({...form,intervalo:v,intervaloCustom:""})}>
                        {v} min
                      </button>
                    ))}
                    <button type="button"
                      className={`filter-btn ${form.intervalo==="custom"?"active":""}`}
                      onClick={()=>setForm({...form,intervalo:"custom"})}>
                      Personalizado
                    </button>
                  </div>
                  {form.intervalo === "custom" && (
                    <input type="number" placeholder="Ex: 40" value={form.intervaloCustom}
                      onChange={e=>setForm({...form,intervaloCustom:e.target.value})}
                      style={{marginTop:"0.5rem",width:"100%",padding:"0.5rem 0.75rem",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontFamily:"'Geist',sans-serif",fontSize:"0.835rem"}} />
                  )}
                </div>
              </>
            )}

            <div style={{display:"flex",gap:"1rem",marginTop:"0.5rem"}}>
              <button className="btn-secondary" onClick={()=>setShowForm(false)} style={{flex:1}}>Cancelar</button>
              <button className="btn-primary" onClick={handleSave} disabled={saving} style={{flex:1}}>
                {saving ? <span className="btn-loader"/> : "Salvar horários"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal horário de almoço */}
      {showAlmoco && (
        <div className="modal-overlay" onClick={()=>setShowAlmoco(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()} style={{maxWidth:440}}>
            <h3 className="modal-title">🍽 Configurar horário de almoço</h3>
            <p style={{color:"var(--text-muted)",fontSize:"0.835rem",marginBottom:"1.25rem"}}>
              Configure os dias e intervalo de almoço. Novos horários gerados já vão ignorar esse intervalo automaticamente.
            </p>
            {almocoConfig && (
              <div style={{background:"var(--accent-light)",border:"1px solid var(--accent-mid)",borderRadius:"var(--radius-sm)",padding:"0.75rem 1rem",marginBottom:"1rem",fontSize:"0.8rem",color:"var(--accent)"}}>
                ✓ Configuração salva: {almocoConfig.inicio} às {almocoConfig.fim}
              </div>
            )}
            <div className="field">
              <label>Dias da semana</label>
              <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap",marginTop:"0.25rem"}}>
                {diasNomes.map((d,i) => (
                  <button key={i} type="button"
                    className={`filter-btn ${almocoForm.diasSemana.includes(String(i))?"active":""}`}
                    onClick={()=>{
                      const novo = almocoForm.diasSemana.includes(String(i))
                        ? almocoForm.diasSemana.filter(x=>x!==String(i))
                        : [...almocoForm.diasSemana, String(i)];
                      setAlmocoForm({...almocoForm,diasSemana:novo});
                    }}>{d}</button>
                ))}
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"1rem"}}>
              <div className="field"><label>Início</label>
                <input type="time" value={almocoForm.inicio}
                  onChange={e=>setAlmocoForm({...almocoForm,inicio:e.target.value})} />
              </div>
              <div className="field"><label>Fim</label>
                <input type="time" value={almocoForm.fim}
                  onChange={e=>setAlmocoForm({...almocoForm,fim:e.target.value})} />
              </div>
            </div>
            <div style={{display:"flex",gap:"1rem",marginTop:"0.5rem"}}>
              <button className="btn-secondary" onClick={()=>setShowAlmoco(false)} style={{flex:1}}>Cancelar</button>
              <button className="btn-primary" onClick={handleAlmoco}
                disabled={saving||almocoForm.diasSemana.length===0} style={{flex:1}}>
                {saving ? <span className="btn-loader"/> : "Salvar configuração"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

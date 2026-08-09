import { useState, useEffect } from "react";
import { UtensilsCrossed, CalendarRange, Plus, Clock } from "lucide-react";
import { supabase } from "../../lib/supabase";

const INTERVALOS = ["15", "20", "30", "45", "60", "90", "120"];

export default function Horarios({ empresaId }) {
  const [horarios, setHorarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showAlmoco, setShowAlmoco] = useState(false);
  const [form, setForm] = useState({
    tipo: "fixo",
    data: "",
    hora: "",
    diasSemana: [],
    horaInicio: "",
    horaFim: "",
    intervalo: "60",
    intervaloCustom: "",
    // Para tipo "manual_multiplo" — adicionar várias horas em um dia
    dataMultipla: "",
    horasAvulsas: [], // array de strings "HH:MM"
  });
  const [horaAvulsaInput, setHoraAvulsaInput] = useState("");
  const [almocoForm, setAlmocoForm] = useState({ diasSemana: [], inicio: "12:00", fim: "13:00" });
  const [saving, setSaving] = useState(false);
  const [filtroData, setFiltroData] = useState("");
  const [selecionados, setSelecionados] = useState([]);
  const [deletingLote, setDeletingLote] = useState(false);
  const [almocoConfig, setAlmocoConfig] = useState(null);
  const [preview, setPreview] = useState([]);

  useEffect(() => { loadHorarios(); loadAlmoco(); }, []);

  // Atualiza preview de horários que serão gerados
  useEffect(() => {
    if (form.tipo === "fixo" && form.horaInicio && form.horaFim && form.diasSemana.length > 0) {
      gerarPreview();
    } else {
      setPreview([]);
    }
  }, [form.tipo, form.horaInicio, form.horaFim, form.intervalo, form.intervaloCustom, form.diasSemana]);

  function gerarPreview() {
    const intervaloMin = getIntervalo();
    const slots = [];
    let [h, m] = form.horaInicio.split(":").map(Number);
    const [hFim, mFim] = form.horaFim.split(":").map(Number);
    while (h * 60 + m <= hFim * 60 + mFim && slots.length < 50) {
      slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
      m += intervaloMin;
      if (m >= 60) { h += Math.floor(m / 60); m = m % 60; }
    }
    setPreview(slots);
  }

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

  function addHoraAvulsa() {
    if (!horaAvulsaInput) return;
    if (form.horasAvulsas.includes(horaAvulsaInput)) return;
    setForm(f => ({ ...f, horasAvulsas: [...f.horasAvulsas, horaAvulsaInput].sort() }));
    setHoraAvulsaInput("");
  }

  function removeHoraAvulsa(hora) {
    setForm(f => ({ ...f, horasAvulsas: f.horasAvulsas.filter(h => h !== hora) }));
  }

  async function handleSave() {
    setSaving(true);

    if (form.tipo === "manual") {
      // Horário único
      if (!form.data || !form.hora) { setSaving(false); return; }
      await supabase.from("horarios").insert({ empresa_id: empresaId, data: form.data, hora: form.hora, ocupado: false });

    } else if (form.tipo === "manual_multiplo") {
      // Múltiplos horários avulsos num dia
      if (!form.dataMultipla || form.horasAvulsas.length === 0) { setSaving(false); return; }
      const inserir = form.horasAvulsas.map(hora => ({
        empresa_id: empresaId, data: form.dataMultipla, hora, ocupado: false,
      }));
      await supabase.from("horarios").insert(inserir);

    } else {
      // Horários fixos por semana (próximos 30 dias)
      if (form.diasSemana.length === 0 || !form.horaInicio || !form.horaFim) { setSaving(false); return; }
      const inserir = [];
      const dias = form.diasSemana.map(Number);
      const intervaloMin = getIntervalo();

      const almocoIniMin = almocoConfig ? (() => { const [h, m] = almocoConfig.inicio.split(":").map(Number); return h * 60 + m; })() : null;
      const almocoFimMin = almocoConfig ? (() => { const [h, m] = almocoConfig.fim.split(":").map(Number); return h * 60 + m; })() : null;
      const almocoDias = almocoConfig ? almocoConfig.diasSemana.map(Number) : [];

      for (let i = 0; i < 30; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i);
        const diaSemana = d.getDay();
        if (!dias.includes(diaSemana)) continue;
        const dataStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        let [h, m] = form.horaInicio.split(":").map(Number);
        const [hFim, mFim] = form.horaFim.split(":").map(Number);
        while (h * 60 + m <= hFim * 60 + mFim) {
          const minAtual = h * 60 + m;
          const ehAlmoco = almocoConfig && almocoDias.includes(diaSemana) && minAtual >= almocoIniMin && minAtual <= almocoFimMin;
          if (!ehAlmoco) {
            inserir.push({ empresa_id: empresaId, data: dataStr, hora: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`, ocupado: false });
          }
          m += intervaloMin;
          if (m >= 60) { h += Math.floor(m / 60); m = m % 60; }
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

  const diasNomes = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const hoje = new Date().toISOString().split("T")[0];
  const filtrado = horarios.filter(h => !filtroData || h.data === filtroData);
  const disponiveisFiltrados = filtrado.filter(h => !h.ocupado);
  const todosSelec = disponiveisFiltrados.length > 0 && selecionados.length === disponiveisFiltrados.length;

  function resetForm() {
    setForm({ tipo: "fixo", data: "", hora: "", diasSemana: [], horaInicio: "", horaFim: "", intervalo: "60", intervaloCustom: "", dataMultipla: "", horasAvulsas: [] });
    setHoraAvulsaInput("");
    setPreview([]);
  }

  return (
    <div className="dash-content">
      <div className="stats-grid" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot blue" />Total de horários</p>
          <p className="stat-value">{horarios.length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot green" />Disponíveis</p>
          <p className="stat-value">{horarios.filter(h => !h.ocupado && h.data >= hoje).length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot red" />Ocupados</p>
          <p className="stat-value">{horarios.filter(h => h.ocupado).length}</p>
        </div>
      </div>

      <div className="panel" style={{ marginTop: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
            <input type="date" value={filtroData}
              onChange={e => setFiltroData(e.target.value)}
              style={{ padding: "0.45rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", background: "var(--bg)", color: "var(--text)" }} />
            {filtroData && (
              <button className="btn-action edit" onClick={() => setFiltroData("")}>Limpar</button>
            )}
            {selecionados.length > 0 && (
              <button onClick={handleDeleteLote} disabled={deletingLote}
                style={{ padding: "0.45rem 0.875rem", background: "var(--red)", color: "white", border: "none", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", fontWeight: 500, cursor: "pointer" }}>
                {deletingLote ? <span className="btn-loader" /> : `Remover ${selecionados.length} selecionado${selecionados.length > 1 ? "s" : ""}`}
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button className="btn-secondary" onClick={() => setShowAlmoco(true)}
              style={{ fontSize: "0.835rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <UtensilsCrossed size={15} strokeWidth={2} /> Horário de almoço
            </button>
            <button className="btn-primary" onClick={() => { resetForm(); setShowForm(true); }}>
              + Adicionar horários
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "3rem" }}><div className="loader" /></div>
        ) : filtrado.length === 0 ? (
          <div className="empty-state">Nenhum horário cadastrado ainda.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <input type="checkbox" checked={todosSelec} onChange={toggleTodos} style={{ cursor: "pointer" }} />
                </th>
                <th>Data</th><th>Hora</th><th>Status</th><th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtrado.map(h => (
                <tr key={h.id} style={{ background: selecionados.includes(h.id) ? "var(--red-bg)" : "" }}>
                  <td>
                    {!h.ocupado && (
                      <input type="checkbox" checked={selecionados.includes(h.id)}
                        onChange={() => toggleSelecionado(h.id)} style={{ cursor: "pointer" }} />
                    )}
                  </td>
                  <td>{new Date(h.data + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</td>
                  <td><strong>{h.hora?.slice(0, 5)}</strong></td>
                  <td><span className={`badge ${h.ocupado ? "badge-red" : "badge-green"}`}>{h.ocupado ? "Ocupado" : "Disponível"}</span></td>
                  <td>{!h.ocupado && <button className="btn-action delete" onClick={() => handleDelete(h.id)}>Remover</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal adicionar horários */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <h3 className="modal-title">Adicionar horários</h3>

            {/* Tipo */}
            <div className="field">
              <label>Tipo de adição</label>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.25rem" }}>
                {[
                  { value: "fixo", label: "Grade semanal", icon: CalendarRange },
                  { value: "manual", label: "Horário único", icon: Plus },
                  { value: "manual_multiplo", label: "Horas avulsas no dia", icon: Clock },
                ].map(opt => (
                  <button key={opt.value} type="button"
                    className={`filter-btn ${form.tipo === opt.value ? "active" : ""}`}
                    style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}
                    onClick={() => { setForm(f => ({ ...f, tipo: opt.value })); setPreview([]); }}>
                    <opt.icon size={14} strokeWidth={2} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Tipo: Horário único ── */}
            {form.tipo === "manual" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div className="field"><label>Data</label>
                  <input type="date" value={form.data} onChange={e => setForm({ ...form, data: e.target.value })} />
                </div>
                <div className="field"><label>Hora</label>
                  <input type="time" value={form.hora} onChange={e => setForm({ ...form, hora: e.target.value })} />
                </div>
              </div>
            )}

            {/* ── Tipo: Horas avulsas no dia ── */}
            {form.tipo === "manual_multiplo" && (
              <>
                <div className="field">
                  <label>Data</label>
                  <input type="date" value={form.dataMultipla}
                    onChange={e => setForm({ ...form, dataMultipla: e.target.value })} />
                </div>
                <div className="field">
                  <label>Adicionar horas</label>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <input type="time" value={horaAvulsaInput}
                      onChange={e => setHoraAvulsaInput(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && addHoraAvulsa()}
                      style={{ flex: 1 }} />
                    <button type="button" className="btn-primary" onClick={addHoraAvulsa}
                      style={{ padding: "0.5rem 1rem", marginTop: 0, whiteSpace: "nowrap" }}>
                      + Adicionar
                    </button>
                  </div>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem", display: "block" }}>
                    Pressione Enter ou clique em Adicionar para incluir cada horário.
                  </span>
                </div>

                {form.horasAvulsas.length > 0 && (
                  <div style={{ marginBottom: "1rem" }}>
                    <p style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                      {form.horasAvulsas.length} hora{form.horasAvulsas.length !== 1 ? "s" : ""} adicionada{form.horasAvulsas.length !== 1 ? "s" : ""}
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
                      {form.horasAvulsas.map(hora => (
                        <div key={hora} style={{
                          display: "flex", alignItems: "center", gap: "0.375rem",
                          background: "var(--accent-light)", border: "1px solid var(--accent-mid)",
                          borderRadius: "20px", padding: "0.25rem 0.625rem",
                          fontSize: "0.835rem", fontWeight: 600, color: "var(--accent)",
                        }}>
                          {hora}
                          <button onClick={() => removeHoraAvulsa(hora)}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--accent)", fontSize: "1rem", padding: 0, lineHeight: 1 }}>
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ── Tipo: Grade semanal ── */}
            {form.tipo === "fixo" && (
              <>
                <div className="field">
                  <label>Dias da semana</label>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.25rem" }}>
                    {diasNomes.map((d, i) => (
                      <button key={i} type="button"
                        className={`filter-btn ${form.diasSemana.includes(String(i)) ? "active" : ""}`}
                        onClick={() => {
                          const novo = form.diasSemana.includes(String(i))
                            ? form.diasSemana.filter(x => x !== String(i))
                            : [...form.diasSemana, String(i)];
                          setForm({ ...form, diasSemana: novo });
                        }}>{d}</button>
                    ))}
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                  <div className="field"><label>Hora início</label>
                    <input type="time" value={form.horaInicio} onChange={e => setForm({ ...form, horaInicio: e.target.value })} />
                  </div>
                  <div className="field"><label>Hora fim</label>
                    <input type="time" value={form.horaFim} onChange={e => setForm({ ...form, horaFim: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label>Intervalo entre horários</label>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.25rem" }}>
                    {INTERVALOS.map(v => (
                      <button key={v} type="button"
                        className={`filter-btn ${form.intervalo === v ? "active" : ""}`}
                        onClick={() => setForm({ ...form, intervalo: v, intervaloCustom: "" })}>
                        {v} min
                      </button>
                    ))}
                    <button type="button"
                      className={`filter-btn ${form.intervalo === "custom" ? "active" : ""}`}
                      onClick={() => setForm({ ...form, intervalo: "custom" })}>
                      Personalizado
                    </button>
                  </div>
                  {form.intervalo === "custom" && (
                    <input type="number" placeholder="Ex: 40" value={form.intervaloCustom}
                      onChange={e => setForm({ ...form, intervaloCustom: e.target.value })}
                      style={{ marginTop: "0.5rem", width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem" }} />
                  )}
                </div>

                {/* Preview dos horários que serão gerados */}
                {preview.length > 0 && (
                  <div style={{ marginBottom: "1rem" }}>
                    <p style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                      Preview — {preview.length} horário{preview.length !== 1 ? "s" : ""} por dia
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
                      {preview.map(h => (
                        <span key={h} style={{
                          background: "var(--accent-light)", border: "1px solid var(--accent-mid)",
                          borderRadius: "20px", padding: "0.2rem 0.625rem",
                          fontSize: "0.78rem", fontWeight: 600, color: "var(--accent)",
                        }}>{h}</span>
                      ))}
                    </div>
                    <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                      Serão gerados para os próximos 30 dias nos dias selecionados.
                    </p>
                  </div>
                )}
              </>
            )}

            <div style={{ display: "flex", gap: "1rem", marginTop: "0.5rem" }}>
              <button className="btn-secondary" onClick={() => setShowForm(false)} style={{ flex: 1 }}>Cancelar</button>
              <button className="btn-primary" onClick={handleSave} disabled={saving} style={{ flex: 1 }}>
                {saving ? <span className="btn-loader" /> : "Salvar horários"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal horário de almoço */}
      {showAlmoco && (
        <div className="modal-overlay" onClick={() => setShowAlmoco(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <h3 className="modal-title" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <UtensilsCrossed size={18} strokeWidth={2.2} /> Configurar horário de almoço
            </h3>
            <p style={{ color: "var(--text-muted)", fontSize: "0.835rem", marginBottom: "1.25rem" }}>
              Configure os dias e intervalo de almoço. Novos horários gerados já vão ignorar esse intervalo automaticamente.
            </p>
            {almocoConfig && (
              <div style={{ background: "var(--accent-light)", border: "1px solid var(--accent-mid)", borderRadius: "var(--radius-sm)", padding: "0.75rem 1rem", marginBottom: "1rem", fontSize: "0.8rem", color: "var(--accent)" }}>
                ✓ Configuração salva: {almocoConfig.inicio} às {almocoConfig.fim}
              </div>
            )}
            <div className="field">
              <label>Dias da semana</label>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.25rem" }}>
                {diasNomes.map((d, i) => (
                  <button key={i} type="button"
                    className={`filter-btn ${almocoForm.diasSemana.includes(String(i)) ? "active" : ""}`}
                    onClick={() => {
                      const novo = almocoForm.diasSemana.includes(String(i))
                        ? almocoForm.diasSemana.filter(x => x !== String(i))
                        : [...almocoForm.diasSemana, String(i)];
                      setAlmocoForm({ ...almocoForm, diasSemana: novo });
                    }}>{d}</button>
                ))}
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div className="field"><label>Início</label>
                <input type="time" value={almocoForm.inicio}
                  onChange={e => setAlmocoForm({ ...almocoForm, inicio: e.target.value })} />
              </div>
              <div className="field"><label>Fim</label>
                <input type="time" value={almocoForm.fim}
                  onChange={e => setAlmocoForm({ ...almocoForm, fim: e.target.value })} />
              </div>
            </div>
            <div style={{ display: "flex", gap: "1rem", marginTop: "0.5rem" }}>
              <button className="btn-secondary" onClick={() => setShowAlmoco(false)} style={{ flex: 1 }}>Cancelar</button>
              <button className="btn-primary" onClick={handleAlmoco}
                disabled={saving || almocoForm.diasSemana.length === 0} style={{ flex: 1 }}>
                {saving ? <span className="btn-loader" /> : "Salvar configuração"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

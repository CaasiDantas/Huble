import { useState, useEffect, useRef } from "react";
import { UserRound, Phone, Mail, Calendar, ClipboardList, Camera, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabase";

export default function Clientes({ empresaId }) {
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [clienteSelecionado, setClienteSelecionado] = useState(null);
  const [anamnese, setAnamnese] = useState(null);
  const [fotos, setFotos] = useState([]);
  const [agendamentosCliente, setAgendamentosCliente] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [activeClienteTab, setActiveClienteTab] = useState("anamnese");
  const [sucesso, setSucesso] = useState(false);
  const [gruposAbertos, setGruposAbertos] = useState({});
  const fotoInputRef = useRef(null);

  const [form, setForm] = useState({
    data_nascimento: "", profissao: "", alergias: "", medicamentos: "",
    historico_medico: "", pressao_arterial: "", diabetes: false, fumante: false,
    queixa_principal: "", historico_odontologico: "", ultima_visita: "", observacoes: "",
  });

  useEffect(() => { loadClientes(); }, []);

  async function loadClientes() {
    const { data } = await supabase
      .from("agendamentos")
      .select("cliente_nome, telefone, email_cliente, servico, criado_em")
      .eq("empresa_id", empresaId)
      .not("cliente_nome", "is", null)
      .order("criado_em", { ascending: false });

    if (!data) { setLoading(false); return; }

    const mapa = new Map();
    data.forEach(ag => {
      const chave = `${ag.cliente_nome}|${ag.email_cliente || ""}|${ag.telefone || ""}`;
      if (!mapa.has(chave)) {
        mapa.set(chave, {
          nome: ag.cliente_nome,
          telefone: ag.telefone || "",
          email: ag.email_cliente || "",
          primeira_visita: ag.criado_em,
          total_agendamentos: 1,
          servico_principal: ag.servico || "Sem serviço",
        });
      } else {
        mapa.get(chave).total_agendamentos++;
      }
    });

    const lista = Array.from(mapa.values());
    setClientes(lista);

    // Abre todos os grupos por padrão
    const servicos = [...new Set(lista.map(c => c.servico_principal))];
    const abertos = {};
    servicos.forEach(s => { abertos[s] = true; });
    setGruposAbertos(abertos);

    setLoading(false);
  }

  async function selecionarCliente(cliente) {
    setClienteSelecionado(cliente);
    setActiveClienteTab("anamnese");
    setAnamnese(null);
    setFotos([]);
    setAgendamentosCliente([]);

    const { data: an } = await supabase
      .from("anamneses").select("*")
      .eq("empresa_id", empresaId)
      .eq("cliente_nome", cliente.nome)
      .eq("email", cliente.email)
      .maybeSingle();

    if (an) {
      setAnamnese(an);
      setForm({
        data_nascimento: an.data_nascimento || "", profissao: an.profissao || "",
        alergias: an.alergias || "", medicamentos: an.medicamentos || "",
        historico_medico: an.historico_medico || "", pressao_arterial: an.pressao_arterial || "",
        diabetes: an.diabetes || false, fumante: an.fumante || false,
        queixa_principal: an.queixa_principal || "", historico_odontologico: an.historico_odontologico || "",
        ultima_visita: an.ultima_visita || "", observacoes: an.observacoes || "",
      });
    } else {
      setForm({
        data_nascimento: "", profissao: "", alergias: "", medicamentos: "",
        historico_medico: "", pressao_arterial: "", diabetes: false, fumante: false,
        queixa_principal: "", historico_odontologico: "", ultima_visita: "", observacoes: "",
      });
    }

    const fotosQuery = supabase.from("fotos_clientes").select("*")
      .eq("empresa_id", empresaId).eq("cliente_nome", cliente.nome)
      .order("criado_em", { ascending: true });
    if (cliente.email) fotosQuery.eq("email_cliente", cliente.email);
    const { data: fts } = await fotosQuery;
    setFotos(fts || []);

    const { data: ags } = await supabase.from("agendamentos").select("*")
      .eq("empresa_id", empresaId).eq("cliente_nome", cliente.nome)
      .eq("email_cliente", cliente.email).order("data_hora", { ascending: false });
    setAgendamentosCliente(ags || []);
  }

  async function handleSalvarAnamnese() {
    if (!clienteSelecionado) return;
    setSaving(true);
    const payload = {
      empresa_id: empresaId, cliente_nome: clienteSelecionado.nome,
      telefone: clienteSelecionado.telefone, email: clienteSelecionado.email, ...form,
    };
    if (anamnese?.id) {
      await supabase.from("anamneses").update(payload).eq("id", anamnese.id);
    } else {
      const { data } = await supabase.from("anamneses").insert(payload).select().single();
      setAnamnese(data);
    }
    setSucesso(true);
    setTimeout(() => setSucesso(false), 3000);
    setSaving(false);
  }

  async function handleUploadFoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingFoto(true);
    const ext = file.name.split(".").pop().toLowerCase();
    const path = `${empresaId}/${clienteSelecionado.nome.replace(/\s+/g, "_")}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("fotos_clientes").upload(path, file, { upsert: false });
    if (!error) {
      const { data: urlData } = supabase.storage.from("fotos_clientes").getPublicUrl(path);
      const tipo = fotos.length === 0 ? "antes" : fotos.length === 1 ? "depois" : "outro";
      const { data: nova } = await supabase.from("fotos_clientes").insert({
        empresa_id: empresaId, cliente_nome: clienteSelecionado.nome,
        email_cliente: clienteSelecionado.email || "", url: urlData.publicUrl, tipo, path,
      }).select().single();
      if (nova) setFotos(f => [...f, nova]);
    }
    setUploadingFoto(false);
    if (fotoInputRef.current) fotoInputRef.current.value = "";
  }

  async function handleRemoverFoto(foto) {
    await supabase.storage.from("fotos_clientes").remove([foto.path]);
    await supabase.from("fotos_clientes").delete().eq("id", foto.id);
    setFotos(f => f.filter(x => x.id !== foto.id));
  }

  async function handleAlterarTipo(fotoId, novoTipo) {
    await supabase.from("fotos_clientes").update({ tipo: novoTipo }).eq("id", fotoId);
    setFotos(f => f.map(x => x.id === fotoId ? { ...x, tipo: novoTipo } : x));
  }

  function toggleGrupo(servico) {
    setGruposAbertos(g => ({ ...g, [servico]: !g[servico] }));
  }

  const clientesFiltrados = clientes.filter(c =>
    c.nome.toLowerCase().includes(search.toLowerCase()) ||
    c.telefone.includes(search) ||
    c.email.toLowerCase().includes(search.toLowerCase())
  );

  // Agrupa clientes por serviço principal
  const gruposPorServico = clientesFiltrados.reduce((acc, c) => {
    const s = c.servico_principal;
    if (!acc[s]) acc[s] = [];
    acc[s].push(c);
    return acc;
  }, {});

  const fotosAntes = fotos.filter(f => f.tipo === "antes");
  const fotosDepois = fotos.filter(f => f.tipo === "depois");
  const statusColor = { pendente: "badge-yellow", confirmado: "badge-green", cancelado: "badge-red" };

  return (
    <div className="dash-content">
      <div style={{ display: "flex", gap: "1.5rem", height: "100%", alignItems: "flex-start" }}>

        {/* Lista de clientes agrupada por serviço */}
        <div style={{ width: 280, flexShrink: 0 }}>
          <div className="panel" style={{ padding: "1rem" }}>
            <div style={{ marginBottom: "0.875rem" }}>
              <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                {clientes.length} cliente{clientes.length !== 1 ? "s" : ""}
              </p>
              <input className="search-input" placeholder="Buscar por nome, telefone..."
                value={search} onChange={e => setSearch(e.target.value)} style={{ width: "100%" }} />
            </div>

            {loading ? (
              <div style={{ textAlign: "center", padding: "2rem" }}><div className="loader" /></div>
            ) : clientesFiltrados.length === 0 ? (
              <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)", fontSize: "0.82rem" }}>
                {search ? "Nenhum cliente encontrado." : "Nenhum cliente registrado ainda."}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxHeight: "calc(100vh - 260px)", overflowY: "auto" }}>
                {Object.entries(gruposPorServico).map(([servico, clientesDoGrupo]) => (
                  <div key={servico}>
                    {/* Cabeçalho do grupo — clicável para colapsar */}
                    <button
                      onClick={() => toggleGrupo(servico)}
                      style={{
                        width: "100%", textAlign: "left", padding: "0.5rem 0.625rem",
                        background: "var(--bg3)", border: "none", borderRadius: "var(--radius-sm)",
                        cursor: "pointer", display: "flex", alignItems: "center",
                        justifyContent: "space-between", gap: "0.5rem", marginBottom: "0.25rem",
                      }}
                    >
                      <span style={{
                        fontSize: "0.72rem", fontWeight: 700, color: "var(--accent)",
                        textTransform: "uppercase", letterSpacing: "0.05em",
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flex: 1,
                      }}>
                        {servico}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", flexShrink: 0 }}>
                        <span style={{
                          fontSize: "0.65rem", fontWeight: 700,
                          background: "var(--accent-light)", color: "var(--accent)",
                          border: "1px solid var(--accent-mid)", borderRadius: "20px", padding: "0.1rem 0.4rem",
                        }}>
                          {clientesDoGrupo.length}
                        </span>
                        <span style={{ color: "var(--text-muted)", fontSize: "0.65rem" }}>
                          {gruposAbertos[servico] ? "▲" : "▼"}
                        </span>
                      </div>
                    </button>

                    {/* Clientes do grupo */}
                    {gruposAbertos[servico] && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "0.375rem" }}>
                        {clientesDoGrupo.map(c => (
                          <button
                            key={`${c.nome}|${c.email}|${c.telefone}`}
                            onClick={() => selecionarCliente(c)}
                            style={{
                              width: "100%", textAlign: "left", padding: "0.625rem 0.75rem",
                              borderRadius: "var(--radius-sm)",
                              border: clienteSelecionado?.nome === c.nome && clienteSelecionado?.email === c.email
                                ? "2px solid var(--accent)" : "1px solid var(--border)",
                              background: clienteSelecionado?.nome === c.nome && clienteSelecionado?.email === c.email
                                ? "var(--accent-light)" : "var(--bg2)",
                              cursor: "pointer", transition: "all 0.12s",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                              <div style={{
                                width: 30, height: 30, borderRadius: "50%",
                                background: "var(--accent-light)", border: "1px solid var(--accent-mid)",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                fontWeight: 700, fontSize: "0.8rem", color: "var(--accent)", flexShrink: 0,
                              }}>
                                {c.nome[0].toUpperCase()}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{
                                  fontWeight: 600, fontSize: "0.82rem", color: "var(--text)",
                                  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                                }}>
                                  {c.nome}
                                </div>
                                {c.telefone && (
                                  <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.1rem" }}>
                                    {c.telefone}
                                  </div>
                                )}
                              </div>
                              <span style={{
                                fontSize: "0.62rem", fontWeight: 700,
                                background: "var(--bg3)", color: "var(--text-muted)",
                                borderRadius: "20px", padding: "0.1rem 0.35rem", flexShrink: 0,
                              }}>
                                {c.total_agendamentos}x
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Painel direito */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {!clienteSelecionado ? (
            <div className="panel" style={{ textAlign: "center", padding: "4rem 2rem" }}>
              <div style={{
                width: 64, height: 64, borderRadius: "50%",
                background: "var(--bg3)", color: "var(--text-faint)",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 1rem",
              }}>
                <UserRound size={30} strokeWidth={1.6} />
              </div>
              <h3 style={{ fontWeight: 600, marginBottom: "0.5rem", letterSpacing: "-0.02em" }}>Selecione um cliente</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                Clique em um cliente à esquerda para ver sua ficha completa.
              </p>
            </div>
          ) : (
            <>
              <div className="panel" style={{ marginBottom: "1.25rem", padding: "1.25rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                  <div style={{
                    width: 52, height: 52, borderRadius: "50%",
                    background: "var(--accent-light)", border: "2px solid var(--accent-mid)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 700, fontSize: "1.25rem", color: "var(--accent)", flexShrink: 0,
                  }}>
                    {clienteSelecionado.nome[0].toUpperCase()}
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontWeight: 700, fontSize: "1.1rem", letterSpacing: "-0.02em", marginBottom: "0.2rem" }}>
                      {clienteSelecionado.nome}
                    </h3>
                    <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
                      {clienteSelecionado.telefone && (
                        <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                          <Phone size={13} strokeWidth={2} /> {clienteSelecionado.telefone}
                        </span>
                      )}
                      {clienteSelecionado.email && (
                        <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                          <Mail size={13} strokeWidth={2} /> {clienteSelecionado.email}
                        </span>
                      )}
                      <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        <Calendar size={13} strokeWidth={2} /> {clienteSelecionado.total_agendamentos} atendimento{clienteSelecionado.total_agendamentos !== 1 ? "s" : ""}
                      </span>
                      <span style={{
                        fontSize: "0.72rem", fontWeight: 600, color: "var(--accent)",
                        background: "var(--accent-light)", border: "1px solid var(--accent-mid)",
                        borderRadius: "20px", padding: "0.15rem 0.5rem",
                      }}>
                        {clienteSelecionado.servico_principal}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: "0.375rem", marginBottom: "1rem" }}>
                {[
                  { id: "anamnese", label: "Anamnese", icon: ClipboardList },
                  { id: "fotos", label: `Antes & Depois${fotos.length > 0 ? ` (${fotos.length})` : ""}`, icon: Camera },
                  { id: "historico", label: `Histórico${agendamentosCliente.length > 0 ? ` (${agendamentosCliente.length})` : ""}`, icon: Calendar },
                ].map(tab => (
                  <button key={tab.id} className={`filter-btn ${activeClienteTab === tab.id ? "active" : ""}`}
                    onClick={() => setActiveClienteTab(tab.id)}
                    style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                    <tab.icon size={14} strokeWidth={2} />
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeClienteTab === "anamnese" && (
                <div className="panel">
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.875rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>Dados pessoais</p>
                    </div>
                    <div className="field">
                      <label>Data de nascimento</label>
                      <input type="date" value={form.data_nascimento} onChange={e => setForm({ ...form, data_nascimento: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Profissão</label>
                      <input placeholder="Ex: Professora, Advogado..." value={form.profissao} onChange={e => setForm({ ...form, profissao: e.target.value })} />
                    </div>
                    <div style={{ gridColumn: "1 / -1", marginTop: "0.5rem" }}>
                      <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.875rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>Histórico clínico</p>
                    </div>
                    <div className="field">
                      <label>Alergias</label>
                      <textarea rows={2} placeholder="Ex: Penicilina, látex, anestesia..." value={form.alergias}
                        onChange={e => setForm({ ...form, alergias: e.target.value })}
                        style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", background: "var(--bg)", color: "var(--text)", resize: "vertical" }} />
                    </div>
                    <div className="field">
                      <label>Medicamentos em uso</label>
                      <textarea rows={2} placeholder="Ex: Losartana, Metformina..." value={form.medicamentos}
                        onChange={e => setForm({ ...form, medicamentos: e.target.value })}
                        style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", background: "var(--bg)", color: "var(--text)", resize: "vertical" }} />
                    </div>
                    <div className="field">
                      <label>Pressão arterial</label>
                      <input placeholder="Ex: 120/80 mmHg" value={form.pressao_arterial} onChange={e => setForm({ ...form, pressao_arterial: e.target.value })} />
                    </div>
                    <div className="field" style={{ display: "flex", alignItems: "center", gap: "1.5rem", marginTop: "1.5rem" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.835rem", fontWeight: 500 }}>
                        <input type="checkbox" checked={form.diabetes} onChange={e => setForm({ ...form, diabetes: e.target.checked })} style={{ width: 16, height: 16, cursor: "pointer" }} />
                        Diabetes
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.835rem", fontWeight: 500 }}>
                        <input type="checkbox" checked={form.fumante} onChange={e => setForm({ ...form, fumante: e.target.checked })} style={{ width: 16, height: 16, cursor: "pointer" }} />
                        Fumante
                      </label>
                    </div>
                    <div className="field" style={{ gridColumn: "1 / -1" }}>
                      <label>Histórico médico relevante</label>
                      <textarea rows={2} placeholder="Ex: Hipertensão, cardiopatia, gravidez..." value={form.historico_medico}
                        onChange={e => setForm({ ...form, historico_medico: e.target.value })}
                        style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", background: "var(--bg)", color: "var(--text)", resize: "vertical" }} />
                    </div>
                    <div style={{ gridColumn: "1 / -1", marginTop: "0.5rem" }}>
                      <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.875rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>Informações do atendimento</p>
                    </div>
                    <div className="field" style={{ gridColumn: "1 / -1" }}>
                      <label>Queixa principal</label>
                      <textarea rows={2} placeholder="Motivo da consulta, o que incomoda o paciente..." value={form.queixa_principal}
                        onChange={e => setForm({ ...form, queixa_principal: e.target.value })}
                        style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", background: "var(--bg)", color: "var(--text)", resize: "vertical" }} />
                    </div>
                    <div className="field">
                      <label>Histórico odontológico / de tratamentos</label>
                      <textarea rows={2} placeholder="Ex: Extrações, implantes, tratamentos anteriores..." value={form.historico_odontologico}
                        onChange={e => setForm({ ...form, historico_odontologico: e.target.value })}
                        style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", background: "var(--bg)", color: "var(--text)", resize: "vertical" }} />
                    </div>
                    <div className="field">
                      <label>Última visita ao profissional</label>
                      <input type="date" value={form.ultima_visita} onChange={e => setForm({ ...form, ultima_visita: e.target.value })} />
                    </div>
                    <div style={{ gridColumn: "1 / -1", marginTop: "0.5rem" }}>
                      <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.875rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>Observações livres</p>
                    </div>
                    <div className="field" style={{ gridColumn: "1 / -1" }}>
                      <textarea rows={3} placeholder="Anotações livres sobre o paciente, preferências, detalhes importantes..." value={form.observacoes}
                        onChange={e => setForm({ ...form, observacoes: e.target.value })}
                        style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-body)", fontSize: "0.835rem", background: "var(--bg)", color: "var(--text)", resize: "vertical" }} />
                    </div>
                  </div>
                  {sucesso && (
                    <div style={{ background: "var(--green-bg)", border: "1px solid #a7f3d0", color: "var(--green)", borderRadius: "var(--radius-sm)", padding: "0.65rem 0.875rem", fontSize: "0.835rem", marginBottom: "0.75rem" }}>
                      ✓ Ficha salva com sucesso!
                    </div>
                  )}
                  <button className="btn-primary" onClick={handleSalvarAnamnese} disabled={saving} style={{ marginTop: "0.5rem" }}>
                    {saving ? <span className="btn-loader" /> : "Salvar ficha"}
                  </button>
                </div>
              )}

              {activeClienteTab === "fotos" && (
                <div className="panel">
                  <div style={{ marginBottom: "1.5rem", display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
                    <div>
                      <h4 style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Comparativo Antes & Depois</h4>
                      <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Adicione fotos para acompanhar a evolução do tratamento.</p>
                    </div>
                    <label style={{
                      display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.5rem 0.875rem",
                      background: "var(--accent)", color: "white", border: "none", borderRadius: "var(--radius-sm)",
                      fontSize: "0.835rem", fontWeight: 500, cursor: uploadingFoto ? "not-allowed" : "pointer", opacity: uploadingFoto ? 0.7 : 1,
                    }}>
                      {uploadingFoto
                        ? <><span className="btn-loader" style={{ width: 14, height: 14, borderColor: "rgba(255,255,255,0.4)", borderTopColor: "white" }} /> Enviando...</>
                        : <><Camera size={15} strokeWidth={2} /> Adicionar foto</>}
                      <input ref={fotoInputRef} type="file" accept="image/*" onChange={handleUploadFoto} disabled={uploadingFoto} style={{ display: "none" }} />
                    </label>
                  </div>
                  {fotos.length === 0 ? (
                    <div className="empty-state">Nenhuma foto adicionada ainda. Clique em "Adicionar foto" para começar.</div>
                  ) : (
                    <>
                      {(fotosAntes.length > 0 || fotosDepois.length > 0) && (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
                          <div>
                            <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.75rem" }}>← Antes</p>
                            {fotosAntes.length === 0
                              ? <div style={{ aspectRatio: "4/3", border: "1.5px dashed var(--border)", borderRadius: "var(--radius-sm)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "0.82rem" }}>Nenhuma foto "antes"</div>
                              : <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>{fotosAntes.map(f => <FotoCard key={f.id} foto={f} onRemover={handleRemoverFoto} onAlterarTipo={handleAlterarTipo} />)}</div>
                            }
                          </div>
                          <div>
                            <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.75rem" }}>Depois →</p>
                            {fotosDepois.length === 0
                              ? <div style={{ aspectRatio: "4/3", border: "1.5px dashed var(--border)", borderRadius: "var(--radius-sm)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "0.82rem" }}>Nenhuma foto "depois"</div>
                              : <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>{fotosDepois.map(f => <FotoCard key={f.id} foto={f} onRemover={handleRemoverFoto} onAlterarTipo={handleAlterarTipo} />)}</div>
                            }
                          </div>
                        </div>
                      )}
                      {fotos.filter(f => f.tipo === "outro").length > 0 && (
                        <div>
                          <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.75rem" }}>Outras fotos</p>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "0.75rem" }}>
                            {fotos.filter(f => f.tipo === "outro").map(f => <FotoCard key={f.id} foto={f} onRemover={handleRemoverFoto} onAlterarTipo={handleAlterarTipo} />)}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeClienteTab === "historico" && (
                <div className="panel">
                  <h4 style={{ fontWeight: 600, marginBottom: "1rem" }}>Histórico de atendimentos</h4>
                  {agendamentosCliente.length === 0 ? (
                    <div className="empty-state">Nenhum atendimento registrado.</div>
                  ) : (
                    <table className="data-table">
                      <thead><tr><th>Data</th><th>Serviço</th><th>Valor</th><th>Pagamento</th><th>Status</th></tr></thead>
                      <tbody>
                        {agendamentosCliente.map(ag => (
                          <tr key={ag.id}>
                            <td style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                              {new Date(ag.data_hora).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}
                            </td>
                            <td>{ag.servico}</td>
                            <td>R$ {parseFloat(ag.valor || 0).toFixed(2)}</td>
                            <td>{ag.forma_pagamento ? <span className="badge badge-green">{ag.forma_pagamento}</span> : <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>—</span>}</td>
                            <td><span className={`badge ${statusColor[ag.status] || "badge-yellow"}`}>{ag.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {agendamentosCliente.filter(a => a.status === "confirmado").length > 0 && (
                    <div style={{ marginTop: "1rem", padding: "0.75rem 1rem", background: "var(--bg3)", borderRadius: "var(--radius-sm)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "0.835rem", color: "var(--text-muted)" }}>Total em atendimentos confirmados</span>
                      <strong style={{ color: "var(--accent)" }}>
                        R$ {agendamentosCliente.filter(a => a.status === "confirmado").reduce((acc, a) => acc + parseFloat(a.valor || 0), 0).toFixed(2)}
                      </strong>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FotoCard({ foto, onRemover, onAlterarTipo }) {
  return (
    <div style={{ position: "relative", borderRadius: "var(--radius-sm)", overflow: "hidden", border: "1px solid var(--border)", background: "var(--bg3)" }}>
      <img src={foto.url} alt={foto.tipo} style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", display: "block" }} />
      <div style={{ padding: "0.5rem 0.625rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <select value={foto.tipo} onChange={e => onAlterarTipo(foto.id, e.target.value)}
          style={{ fontSize: "0.72rem", border: "1px solid var(--border)", borderRadius: 4, background: "var(--bg)", color: "var(--text)", padding: "0.2rem 0.375rem", fontFamily: "var(--font-body)", cursor: "pointer" }}>
          <option value="antes">Antes</option>
          <option value="depois">Depois</option>
          <option value="outro">Outro</option>
        </select>
        <button onClick={() => onRemover(foto)}
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--red)", padding: "0.2rem 0.375rem", display: "flex", alignItems: "center" }}
          title="Remover foto" aria-label="Remover foto">
          <Trash2 size={15} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

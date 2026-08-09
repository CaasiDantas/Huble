import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Banknote, Smartphone, CreditCard, SearchX } from "lucide-react";
import { supabase, chamarNotificacao } from "../lib/supabase";
import { useAnimacao, gsap } from "../lib/motion";

const ICONES_PAGAMENTO = {
  "Dinheiro": Banknote,
  "PIX": Smartphone,
  "Cartão de crédito": CreditCard,
  "Cartão de débito": CreditCard,
};

// Tipos que são clínicas (não exibem valor fixo, usam "A partir de")
const TIPOS_CLINICA = ["clinica", "clínica", "dentista", "odontologia", "odontológico", "fisioterapia", "psicologia", "nutrição", "nutricao", "medico", "médico", "estetica", "estética", "veterinaria", "veterinária"];

const FORMAS_PAGAMENTO = ["Dinheiro", "PIX", "Cartão de crédito", "Cartão de débito"];

// Função para formatar a exibição do tempo
function minutosParaTexto(min) {
  if (!min) return "0 min";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export default function AgendarPublico() {
  const { slug } = useParams();
  const [empresa, setEmpresa] = useState(null);
  const [servicos, setServicos] = useState([]);
  const [horarios, setHorarios] = useState([]);
  const [dataSelecionada, setDataSelecionada] = useState("");
  const [horarioSelecionado, setHorarioSelecionado] = useState(null);
  const [servicosSelecionados, setServicosSelecionados] = useState([]);
  const [formaPagamento, setFormaPagamento] = useState("PIX");

  function toggleServico(s) {
    setServicosSelecionados(prev =>
      prev.find(x => x.id === s.id)
        ? prev.filter(x => x.id !== s.id)
        : [...prev, s]
    );
  }

  const totalServicos = servicosSelecionados.reduce((acc, s) => acc + parseFloat(s.preco), 0);
  const precoMinServicos = servicosSelecionados.length > 0
    ? Math.min(...servicosSelecionados.map(s => parseFloat(s.preco)))
    : 0;
  const nomesServicos = servicosSelecionados.map(s => s.nome).join(", ");
  const [form, setForm] = useState({ cliente_nome: "", telefone: "", email_cliente: "", observacoes: "" });
  const [etapa, setEtapa] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState("");
  const [isClinica, setIsClinica] = useState(false);

  useEffect(() => { loadEmpresa(); }, [slug]);

  async function loadEmpresa() {
    const { data } = await supabase.from("empresas").select("*").eq("slug", slug).single();
    if (data) {
      setEmpresa(data);
      const tipoNorm = (data.tipo || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      setIsClinica(TIPOS_CLINICA.some(t => tipoNorm.includes(t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))));
      await Promise.all([loadServicos(data.id), loadHorarios(data.id)]);
    }
    setLoading(false);
  }

  async function loadServicos(empresaId) {
    const { data } = await supabase.from("servicos").select("*")
      .eq("empresa_id", empresaId).eq("ativo", true).order("nome");
    setServicos(data || []);
  }

  async function loadHorarios(empresaId) {
    const agora = new Date();
    const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
    const horaAgora = `${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`;
    const { data } = await supabase.from("horarios").select("*")
      .eq("empresa_id", empresaId).eq("ocupado", false)
      .gte("data", hoje).order("data").order("hora");
    const filtrados = (data || []).filter(h => {
      if (h.data > hoje) return true;
      return h.hora.slice(0, 5) > horaAgora;
    });
    setHorarios(filtrados);
  }

  const datasDisponiveis = [...new Set(horarios.map(h => h.data))];
  const horariosDoDia = horarios.filter(h => h.data === dataSelecionada);

  async function handleConfirmar() {
    if (!horarioSelecionado || servicosSelecionados.length === 0) return;
    if (!form.cliente_nome || !form.telefone || !form.email_cliente) {
      setErro("Preencha todos os campos obrigatórios."); return;
    }
    setSaving(true);
    const agendamentoData = {
      empresa_id: empresa.id,
      cliente_nome: form.cliente_nome,
      telefone: form.telefone,
      email_cliente: form.email_cliente,
      servico: nomesServicos,
      observacoes: form.observacoes,
      data_hora: `${horarioSelecionado.data}T${horarioSelecionado.hora}`,
      status: "pendente",
      origem: "publico",
      horario_id: horarioSelecionado.id,
      valor: totalServicos,
      forma_pagamento: formaPagamento,
    };
    const { error } = await supabase.from("agendamentos").insert(agendamentoData);
    if (!error) {
      await supabase.from("horarios").update({ ocupado: true }).eq("id", horarioSelecionado.id);
      const { data: agComToken } = await supabase.from("agendamentos")
        .select("*").eq("empresa_id", empresa.id).eq("email_cliente", form.email_cliente)
        .order("criado_em", { ascending: false }).limit(1).single();
      await chamarNotificacao("novo_agendamento", agComToken || agendamentoData, empresa.email || "");
      setEtapa(5);
    } else {
      setErro("Erro ao confirmar agendamento. Tente novamente.");
    }
    setSaving(false);
  }

  // Cada etapa entra com um fade curto — dá continuidade espacial ao passo a passo.
  const escopo = useAnimacao(() => {
    gsap.from("[data-anim='card']", { opacity: 0, y: 14, duration: 0.4, ease: "power2.out" });
  }, [etapa, loading]);

  const s = {
    root: { minHeight: "100vh", background: "#f8fafc", fontFamily: "var(--font-body)", color: "#0f172a" },
    header: { background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)", padding: "1.125rem 1.5rem", display: "flex", alignItems: "center", gap: "0.875rem", position: "sticky", top: 0, zIndex: 10, boxShadow: "0 4px 20px rgba(47,91,255,0.2)" },
    headerName: { fontWeight: 700, fontSize: "1.05rem", color: "white", letterSpacing: "-0.015em" },
    headerType: { fontSize: "0.72rem", color: "rgba(255,255,255,0.65)", textTransform: "capitalize", fontWeight: 500 },
    content: { padding: "1.5rem 1.25rem", maxWidth: 520, margin: "0 auto" },
    stepBar: { display: "flex", alignItems: "center", marginBottom: "1.75rem", gap: 0 },
    stepDot: (ativo, feito) => ({
      width: 34, height: 34, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
      fontWeight: 700, fontSize: "0.8rem", flexShrink: 0,
      background: feito ? "#2563eb" : ativo ? "#2563eb" : "#e2e8f0",
      color: feito || ativo ? "white" : "#94a3b8",
      boxShadow: ativo ? "0 0 0 4px rgba(47,91,255,0.15), 0 2px 8px rgba(47,91,255,0.2)" : feito ? "0 2px 6px rgba(47,91,255,0.2)" : "none",
      transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)"
    }),
    stepLine: (feito) => ({ flex: 1, height: 2.5, background: feito ? "#2563eb" : "#e2e8f0", transition: "all 0.4s ease", borderRadius: 2 }),
    stepLabel: (ativo) => ({ fontSize: "0.65rem", color: ativo ? "#2563eb" : "#94a3b8", fontWeight: ativo ? 700 : 500, marginTop: "0.3rem", whiteSpace: "nowrap", letterSpacing: "0.01em" }),
    card: { background: "white", borderRadius: 20, padding: "1.5rem", boxShadow: "0 4px 24px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.04)", marginBottom: "1rem", border: "1px solid rgba(0,0,0,0.04)" },
    cardTitle: { fontSize: "1.15rem", fontWeight: 800, marginBottom: "0.3rem", letterSpacing: "-0.025em", color: "#0f172a" },
    cardSub: { fontSize: "0.82rem", color: "#64748b", marginBottom: "1.375rem", lineHeight: 1.5 },
    field: { marginBottom: "1rem" },
    label: { fontSize: "0.75rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "block", letterSpacing: "0.01em" },
    input: { width: "100%", padding: "0.8rem 1rem", border: "1.5px solid #e2e8f0", borderRadius: 12, fontSize: "0.9rem", fontFamily: "inherit", color: "#0f172a", background: "#f8fafc", outline: "none", boxSizing: "border-box", WebkitAppearance: "none", transition: "all 0.15s ease" },
    btnPrimary: { width: "100%", padding: "0.925rem", background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)", color: "white", border: "none", borderRadius: 14, fontSize: "0.95rem", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginTop: "0.5rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", boxShadow: "0 4px 14px rgba(47,91,255,0.3), 0 1px 3px rgba(47,91,255,0.2)", transition: "all 0.2s ease", letterSpacing: "-0.01em" },
    btnSecondary: { width: "100%", padding: "0.925rem", background: "white", color: "#475569", border: "1.5px solid #e2e8f0", borderRadius: 14, fontSize: "0.95rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s ease" },
    error: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", borderRadius: 12, padding: "0.75rem 1rem", fontSize: "0.82rem", marginBottom: "1rem", fontWeight: 500 },
    serviceCard: (sel) => ({ padding: "1.125rem", borderRadius: 14, border: sel ? "2px solid #2563eb" : "1.5px solid #e2e8f0", background: sel ? "#eff5ff" : "white", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.625rem", transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)", boxShadow: sel ? "0 4px 14px rgba(47,91,255,0.1)" : "0 1px 3px rgba(0,0,0,0.03)", transform: sel ? "scale(1.01)" : "scale(1)" }),
    dateBtn: (sel) => ({ padding: "0.55rem 0.925rem", borderRadius: 22, border: sel ? "2px solid #2563eb" : "1.5px solid #e2e8f0", background: sel ? "#2563eb" : "white", color: sel ? "white" : "#475569", fontSize: "0.8rem", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0, transition: "all 0.15s ease", boxShadow: sel ? "0 3px 10px rgba(47,91,255,0.25)" : "0 1px 3px rgba(0,0,0,0.04)" }),
    timeBtn: (sel) => ({ padding: "0.7rem 1rem", borderRadius: 12, border: sel ? "2px solid #2563eb" : "1.5px solid #e2e8f0", background: sel ? "#2563eb" : "white", color: sel ? "white" : "#475569", fontSize: "0.9rem", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", minWidth: 72, textAlign: "center", transition: "all 0.15s ease", boxShadow: sel ? "0 3px 10px rgba(47,91,255,0.25)" : "0 1px 3px rgba(0,0,0,0.04)" }),
    summary: { background: "linear-gradient(135deg, #eff5ff 0%, #e3edfe 100%)", borderRadius: 14, padding: "1.125rem", marginBottom: "1rem", border: "1px solid #bfd3fb" },
    summaryRow: { display: "flex", justifyContent: "space-between", padding: "0.375rem 0", fontSize: "0.85rem", borderBottom: "1px solid rgba(47,91,255,0.1)" },
    pagBtn: (sel) => ({
      padding: "0.8rem 0.625rem", borderRadius: 12,
      border: sel ? "2px solid #2563eb" : "1.5px solid #e2e8f0",
      background: sel ? "#eff5ff" : "white",
      color: sel ? "#2563eb" : "#475569",
      fontSize: "0.82rem", fontWeight: sel ? 700 : 500,
      cursor: "pointer", fontFamily: "inherit", textAlign: "center",
      transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
      boxShadow: sel ? "0 3px 10px rgba(47,91,255,0.1)" : "0 1px 3px rgba(0,0,0,0.04)",
    }),
  };

  if (loading) return (
    <div style={{ ...s.root, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="loader" />
    </div>
  );

  if (!empresa) return (
    <div style={{ ...s.root, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{
          width: 56, height: 56, borderRadius: "50%",
          background: "var(--red-bg)", color: "var(--red)",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 1rem",
        }}>
          <SearchX size={26} strokeWidth={2.2} />
        </div>
        <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "0.5rem" }}>Empresa não encontrada</h2>
        <p style={{ color: "#64748b", fontSize: "0.85rem" }}>Verifique o link e tente novamente.</p>
      </div>
    </div>
  );

  const etapas = ["Dados", "Serviço", "Pagamento", "Horário"];

  return (
    <div style={s.root} ref={escopo}>
      <div style={s.header}>
        {empresa.logo_url ? (
          <div style={{ width: 42, height: 42, borderRadius: 10, overflow: "hidden", background: "rgba(255,255,255,0.95)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
            <img src={empresa.logo_url} alt={empresa.nome} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          </div>
        ) : (
          <div style={{ width: 42, height: 42, borderRadius: 10, background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <img src="/logo.png" alt="HUBLE" style={{ width: 28, height: 28, objectFit: "contain", filter: "brightness(0) invert(1)" }} />
          </div>
        )}
        <div>
          <div style={s.headerName}>{empresa.nome}</div>
          <div style={s.headerType}>{empresa.tipo}</div>
        </div>
      </div>

      <div style={s.content}>
        {etapa < 5 && (
          <div style={{ ...s.stepBar, padding: "1.25rem 0 0.5rem" }}>
            {etapas.map((label, i) => {
              const n = i + 1;
              const ativo = etapa === n;
              const feito = etapa > n;
              return (
                <div key={n} style={{ display: "flex", alignItems: "center", flex: i < etapas.length - 1 ? 1 : "none" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.25rem" }}>
                    <div style={s.stepDot(ativo, feito)}>{feito ? "✓" : n}</div>
                    <span style={s.stepLabel(ativo || feito)}>{label}</span>
                  </div>
                  {i < etapas.length - 1 && <div style={{ ...s.stepLine(feito), marginBottom: "1.25rem" }} />}
                </div>
              );
            })}
          </div>
        )}

        {etapa === 1 && (
          <div data-anim="card" style={s.card}>
            <div style={s.cardTitle}>Seus dados</div>
            <div style={s.cardSub}>Preencha suas informações para continuar.</div>
            {erro && <div style={s.error}>{erro}</div>}
            <div style={s.field}>
              <label style={s.label}>Nome completo *</label>
              <input style={s.input} placeholder="João Silva" value={form.cliente_nome}
                onChange={e => { setForm({ ...form, cliente_nome: e.target.value }); setErro(""); }} />
            </div>
            <div style={s.field}>
              <label style={s.label}>WhatsApp *</label>
              <input style={s.input} type="tel" placeholder="(85) 99999-9999" value={form.telefone}
                onChange={e => { setForm({ ...form, telefone: e.target.value }); setErro(""); }} />
            </div>
            <div style={s.field}>
              <label style={s.label}>Email *</label>
              <input style={s.input} type="email" placeholder="joao@email.com" value={form.email_cliente}
                onChange={e => { setForm({ ...form, email_cliente: e.target.value }); setErro(""); }} />
            </div>
            <div style={s.field}>
              <label style={s.label}>Observações</label>
              <input style={s.input} placeholder="Alguma informação adicional..." value={form.observacoes}
                onChange={e => setForm({ ...form, observacoes: e.target.value })} />
            </div>
            <button style={s.btnPrimary} onClick={() => {
              if (!form.cliente_nome || !form.telefone || !form.email_cliente) { setErro("Preencha todos os campos obrigatórios."); return; }
              setErro(""); setEtapa(2);
            }}>Continuar →</button>
          </div>
        )}

        {etapa === 2 && (
          <div data-anim="card" style={s.card}>
            <div style={s.cardTitle}>Escolha os serviços</div>
            <div style={s.cardSub}>Selecione um ou mais serviços que deseja realizar.</div>
            {servicos.length === 0 ? (
              <p style={{ textAlign: "center", color: "#94a3b8", padding: "2rem 0" }}>Nenhum serviço disponível.</p>
            ) : (
              <div style={{ marginBottom: "1rem" }}>
                {servicos.map(s2 => {
                  const sel = servicosSelecionados.find(x => x.id === s2.id);
                  return (
                    <div key={s2.id} style={{ ...s.serviceCard(!!sel), position: "relative" }} onClick={() => toggleServico(s2)}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                        <div style={{ width: 22, height: 22, borderRadius: 6, border: sel ? "2px solid #2563eb" : "1.5px solid #cbd5e1", background: sel ? "#2563eb" : "white", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all 0.15s" }}>
                          {sel && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "0.9rem", color: sel ? "#2563eb" : "#0f172a" }}>{s2.nome}</div>
                          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.15rem" }}>{minutosParaTexto(s2.duracao_min)}</div>
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        {isClinica ? (
                          <div>
                            <div style={{ fontSize: "0.65rem", color: "#64748b", marginBottom: "0.1rem" }}>a partir de</div>
                            <div style={{ fontWeight: 700, fontSize: "1rem", color: sel ? "#2563eb" : "#0f172a" }}>
                              R$ {parseFloat(s2.preco).toFixed(2)}
                            </div>
                          </div>
                        ) : (
                          <div style={{ fontWeight: 700, fontSize: "1rem", color: sel ? "#2563eb" : "#0f172a" }}>
                            R$ {parseFloat(s2.preco).toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {servicosSelecionados.length > 0 && (
              <div style={{ background: "#eff5ff", borderRadius: 10, padding: "0.75rem 1rem", marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.82rem", color: "#2563eb", fontWeight: 500 }}>
                  {servicosSelecionados.length} serviço{servicosSelecionados.length > 1 ? "s" : ""} selecionado{servicosSelecionados.length > 1 ? "s" : ""}
                </span>
                {isClinica ? (
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "0.65rem", color: "#64748b" }}>a partir de</div>
                    <strong style={{ color: "#2563eb" }}>R$ {precoMinServicos.toFixed(2)}</strong>
                  </div>
                ) : (
                  <strong style={{ color: "#2563eb" }}>R$ {totalServicos.toFixed(2)}</strong>
                )}
              </div>
            )}
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button style={{ ...s.btnSecondary, flex: 1 }} onClick={() => setEtapa(1)}>← Voltar</button>
              <button style={{ ...s.btnPrimary, flex: 2, marginTop: 0 }} onClick={() => setEtapa(3)} disabled={servicosSelecionados.length === 0}>Continuar →</button>
            </div>
          </div>
        )}

        {etapa === 3 && (
          <div data-anim="card" style={s.card}>
            <div style={s.cardTitle}>Forma de pagamento</div>
            <div style={s.cardSub}>Como você pretende pagar pelo atendimento?</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem", marginBottom: "1.5rem" }}>
              {FORMAS_PAGAMENTO.map(f => {
                const Icone = ICONES_PAGAMENTO[f];
                return (
                  <button key={f}
                    style={{ ...s.pagBtn(formaPagamento === f), display: "flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}
                    onClick={() => setFormaPagamento(f)}>
                    <Icone size={16} strokeWidth={2} />
                    {f}
                  </button>
                );
              })}
            </div>
            <div style={{ background: "#eff5ff", borderRadius: 10, padding: "0.75rem 1rem", marginBottom: "1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.82rem", color: "#2563eb" }}>Pagamento selecionado</span>
              <strong style={{ color: "#2563eb" }}>{formaPagamento}</strong>
            </div>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button style={{ ...s.btnSecondary, flex: 1 }} onClick={() => setEtapa(2)}>← Voltar</button>
              <button style={{ ...s.btnPrimary, flex: 2, marginTop: 0 }} onClick={() => setEtapa(4)}>Continuar →</button>
            </div>
          </div>
        )}

        {etapa === 4 && (
          <div data-anim="card" style={s.card}>
            <div style={s.cardTitle}>Escolha o horário</div>
            <div style={s.cardSub}>Selecione a data e horário disponível.</div>
            {datasDisponiveis.length === 0 ? (
              <p style={{ textAlign: "center", color: "#94a3b8", padding: "2rem 0" }}>Nenhum horário disponível.</p>
            ) : (
              <>
                <div style={{ marginBottom: "1.25rem" }}>
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.625rem" }}>Data</div>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    {datasDisponiveis.map(data => (
                      <button key={data} style={s.dateBtn(dataSelecionada === data)}
                        onClick={() => { setDataSelecionada(data); setHorarioSelecionado(null); }}>
                        {new Date(data + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}
                      </button>
                    ))}
                  </div>
                </div>
                {dataSelecionada && (
                  <div style={{ marginBottom: "1.25rem" }}>
                    <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.625rem" }}>Horário</div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.5rem" }}>
                      {horariosDoDia.map(h => (
                        <button key={h.id} style={s.timeBtn(horarioSelecionado?.id === h.id)} onClick={() => setHorarioSelecionado(h)}>
                          {h.hora?.slice(0, 5)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {horarioSelecionado && (
                  <div style={s.summary}>
                    <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#2563eb", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem" }}>Resumo</div>
                    <div style={{ ...s.summaryRow }}>
                      <span style={{ color: "#64748b" }}>Serviço{servicosSelecionados.length > 1 ? "s" : ""}</span>
                      <strong style={{ textAlign: "right", maxWidth: "60%", fontSize: "0.8rem" }}>{nomesServicos}</strong>
                    </div>
                    <div style={{ ...s.summaryRow }}>
                      <span style={{ color: "#64748b" }}>Data</span>
                      <strong>{new Date(horarioSelecionado.data + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às {horarioSelecionado.hora?.slice(0, 5)}</strong>
                    </div>
                    <div style={{ ...s.summaryRow }}>
                      <span style={{ color: "#64748b" }}>Pagamento</span>
                      <strong>{formaPagamento}</strong>
                    </div>
                    <div style={{ ...s.summaryRow, borderBottom: "none" }}>
                      <span style={{ color: "#64748b" }}>
                        {isClinica ? "A partir de" : "Total"}
                      </span>
                      <strong style={{ color: "#2563eb" }}>
                        R$ {isClinica ? precoMinServicos.toFixed(2) : totalServicos.toFixed(2)}
                      </strong>
                    </div>
                  </div>
                )}
              </>
            )}
            {erro && <div style={s.error}>{erro}</div>}
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button style={{ ...s.btnSecondary, flex: 1 }} onClick={() => setEtapa(3)}>← Voltar</button>
              <button style={{ ...s.btnPrimary, flex: 2, marginTop: 0 }} onClick={handleConfirmar} disabled={saving || !horarioSelecionado}>
                {saving ? <span className="btn-loader" /> : "Confirmar ✓"}
              </button>
            </div>
          </div>
        )}

        {etapa === 5 && (
          <div data-anim="card" style={{ ...s.card, textAlign: "center", padding: "2.5rem 1.75rem" }}>
            <div style={{ width: 76, height: 76, borderRadius: "50%", background: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)", border: "2px solid #a7f3d0", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem", fontSize: "2rem" }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            </div>
            <div style={{ fontSize: "1.3rem", fontWeight: 800, marginBottom: "0.5rem", letterSpacing: "-0.025em", color: "#0f172a" }}>Solicitação enviada!</div>
            <p style={{ color: "#64748b", fontSize: "0.85rem", lineHeight: 1.7, marginBottom: "1.75rem" }}>
              Aguarde a confirmação de <strong style={{ color: "#334155" }}>{empresa.nome}</strong>. Você receberá uma mensagem no WhatsApp quando confirmado.
            </p>
            <div style={{ background: "#f8fafc", borderRadius: 14, padding: "1.125rem", textAlign: "left", border: "1px solid #e2e8f0" }}>
              {[
                ["Nome", form.cliente_nome],
                ["Serviço(s)", nomesServicos],
                ["Horário", `${new Date(horarioSelecionado?.data + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${horarioSelecionado?.hora?.slice(0, 5)}`],
                ["Pagamento", formaPagamento],
                [isClinica ? "A partir de" : "Total", `R$ ${isClinica ? precoMinServicos.toFixed(2) : totalServicos.toFixed(2)}`],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "0.5rem 0", borderBottom: "1px solid #eef2f9", fontSize: "0.85rem" }}>
                  <span style={{ color: "#94a3b8" }}>{k}</span>
                  <strong style={{ textAlign: "right", maxWidth: "65%", color: "#334155" }}>{v}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        <p style={{ textAlign: "center", fontSize: "0.72rem", color: "#94a3b8", marginTop: "1.5rem", paddingBottom: "1.5rem" }}>
          Powered by <strong style={{ color: "#2563eb" }}>HUBLE</strong>
        </p>
      </div>
    </div>
  );
}
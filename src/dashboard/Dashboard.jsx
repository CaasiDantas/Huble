import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { tocarNotificacao, pedirPermissaoNotificacao, notificacaoNativa } from "../lib/notify";
import { useAnimacao, gsap } from "../lib/motion";
import Estoque from "./components/Estoque";
import Agenda from "./components/Agenda";
import Horarios from "./components/Horarios";
import Servicos from "./components/Servicos";
import Vendas from "./components/Vendas";
import Configuracoes from "./components/Configuracoes";
import Clientes from "./components/Clientes";
import { QRCodeSVG } from "qrcode.react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const TIPOS_SEM_AGENDA = ["farmacia", "farmácia"];

const TIPOS_CLINICA = ["clinica", "clínica", "dentista", "odontologia", "odontológico", "fisioterapia", "psicologia", "nutrição", "nutricao", "medico", "médico", "estetica", "estética", "veterinaria", "veterinária"];

const Icons = {
  dashboard: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>,
  estoque: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /></svg>,
  vendas: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>,
  agenda: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>,
  horarios: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>,
  servicos: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>,
  clientes: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
  chevronDown: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>,
  collapse: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>,
  expand: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>,
  link: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>,
  moon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>,
  sun: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>,
  logout: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>,
  config: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>,
  trending: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>,
};

function tempoAte(dataHora) {
  const diff = new Date(dataHora) - new Date();
  if (diff <= 0) return "Agora";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (h > 0) return `em ${h}h ${m}min`;
  return `em ${m} min`;
}

export default function Dashboard({ session }) {
  const [empresa, setEmpresa] = useState(null);
  const [stats, setStats] = useState({ totalProdutos: 0, valorEstoque: 0, agendamentosHoje: 0, receitaMes: 0 });
  const [agendamentosHoje, setAgendamentosHoje] = useState([]);
  const [proximaConsulta, setProximaConsulta] = useState(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [loading, setLoading] = useState(true);
  const [showQR, setShowQR] = useState(false);
  const [pendentes, setPendentes] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("theme") === "dark");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  const isMobileScreen = windowWidth <= 768;
  const [expandedGroups, setExpandedGroups] = useState({ produtos: true, agenda: true });
  const [proximosAgendamentos, setProximosAgendamentos] = useState([]);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  function copiarLink() {
    navigator.clipboard.writeText(linkPublico);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2500);
  }

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  const pendentesRef = useRef(0);
  const canalRef = useRef(null);

  useEffect(() => {
    pedirPermissaoNotificacao();
    loadEmpresa();
    return () => {
      if (canalRef.current) supabase.removeChannel(canalRef.current);
    };
  }, []);

  async function loadEmpresa() {
    const { data } = await supabase.from("empresas").select("*").eq("user_id", session.user.id).single();
    if (data) {
      setEmpresa(data);
      await Promise.all([loadStats(data.id), loadPendentes(data.id, false), loadAgendamentosHoje(data.id)]);
      iniciarRealtime(data.id);
    }
    setLoading(false);
  }

  function iniciarRealtime(empresaId) {
    if (canalRef.current) supabase.removeChannel(canalRef.current);
    const canal = supabase
      .channel(`agendamentos-${empresaId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "agendamentos" }, (payload) => {
        const empresaIdPayload = payload?.new?.empresa_id || payload?.old?.empresa_id;
        if (empresaIdPayload && empresaIdPayload !== empresaId) return;
        loadPendentes(empresaId, true);
        loadStats(empresaId);
        loadAgendamentosHoje(empresaId);
        setRefreshKey(k => k + 1);
        if (typeof window.__agendaReload === "function") window.__agendaReload();
      })
      .subscribe();
    canalRef.current = canal;
  }

  async function loadPendentes(empresaId, notificar = true) {
    const { count } = await supabase.from("agendamentos")
      .select("*", { count: "exact", head: true })
      .eq("empresa_id", empresaId).eq("status", "pendente").eq("origem", "publico");
    const total = count || 0;
    if (notificar && total > pendentesRef.current) {
      tocarNotificacao();
      notificacaoNativa("Novo agendamento! 🔔", "Um cliente solicitou um agendamento.");
    }
    pendentesRef.current = total;
    setPendentes(total);
  }

  async function loadAgendamentosHoje(empresaId) {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");
    const hoje = `${ano}-${mes}-${dia}`;

    const { data: confirmados } = await supabase.from("agendamentos").select("*")
      .eq("empresa_id", empresaId).eq("status", "confirmado")
      .gte("data_hora", `${hoje}T00:00:00`).lte("data_hora", `${hoje}T23:59:59`).order("data_hora");
    setAgendamentosHoje(confirmados || []);

    const amanha = new Date(agora); amanha.setDate(agora.getDate() + 1);
    const amanhaStr = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, "0")}-${String(amanha.getDate()).padStart(2, "0")}`;
    const { data: proximos } = await supabase.from("agendamentos").select("*")
      .eq("empresa_id", empresaId).eq("status", "confirmado")
      .gte("data_hora", `${amanhaStr}T00:00:00`).order("data_hora").limit(5);
    setProximosAgendamentos(proximos || []);

    const agoraStr = agora.toISOString();
    const { data: prox } = await supabase.from("agendamentos").select("*")
      .eq("empresa_id", empresaId).eq("status", "confirmado")
      .gte("data_hora", agoraStr).order("data_hora").limit(1);
    setProximaConsulta(prox?.[0] || null);
  }

  const [graficos, setGraficos] = useState({ receitaMeses: [], agendamentosDia: [], formasPagamento: [], servicosTop: [] });

  async function loadStats(empresaId) {
    const [produtosRes, agendamentosRes, vendasRes] = await Promise.all([
      supabase.from("produtos").select("quantidade, preco").eq("empresa_id", empresaId),
      supabase.from("agendamentos").select("data_hora, valor, status, servico, forma_pagamento").eq("empresa_id", empresaId),
      supabase.from("vendas").select("total, criado_em, forma_pagamento").eq("empresa_id", empresaId),
    ]);
    const produtos = produtosRes.data || [];
    const agendamentos = agendamentosRes.data || [];
    const vendas = vendasRes.data || [];
    const agora = new Date();
    const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const receitaAgendamentos = agendamentos.filter(a => a.data_hora >= inicioMes && a.status === "confirmado").reduce((acc, a) => acc + (parseFloat(a.valor) || 0), 0);
    const receitaVendas = vendas.filter(v => v.criado_em >= inicioMes).reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);
    setStats({
      totalProdutos: produtos.length,
      valorEstoque: produtos.reduce((acc, p) => acc + (p.quantidade * parseFloat(p.preco)), 0),
      agendamentosHoje: agendamentos.filter(a => a.data_hora?.startsWith(hoje) && a.status === "confirmado").length,
      receitaMes: receitaAgendamentos + receitaVendas,
    });

    const meses = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
      const nomeMes = d.toLocaleDateString("pt-BR", { month: "short" });
      const inicioM = new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
      const fimM = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59).toISOString();
      const recAg = agendamentos.filter(a => a.status === "confirmado" && a.data_hora >= inicioM && a.data_hora <= fimM).reduce((s, a) => s + (parseFloat(a.valor) || 0), 0);
      const recVd = vendas.filter(v => v.criado_em >= inicioM && v.criado_em <= fimM).reduce((s, v) => s + (parseFloat(v.total) || 0), 0);
      meses.push({ mes: nomeMes, receita: parseFloat((recAg + recVd).toFixed(2)) });
    }

    const diasNomes = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const diasCount = [0, 0, 0, 0, 0, 0, 0];
    agendamentos.filter(a => a.status === "confirmado").forEach(a => {
      const [ano, mes, dia] = a.data_hora.split("T")[0].split("-").map(Number);
      const diaSemana = new Date(ano, mes - 1, dia).getDay();
      diasCount[diaSemana]++;
    });
    const agDia = diasNomes.map((d, i) => ({ dia: d, agendamentos: diasCount[i] }));

    const formasMap = {};
    agendamentos.filter(a => a.forma_pagamento).forEach(a => { formasMap[a.forma_pagamento] = (formasMap[a.forma_pagamento] || 0) + 1; });
    vendas.filter(v => v.forma_pagamento).forEach(v => { formasMap[v.forma_pagamento] = (formasMap[v.forma_pagamento] || 0) + 1; });
    const formas = Object.entries(formasMap).map(([name, value]) => ({ name, value }));

    const servicosMap = {};
    agendamentos.filter(a => a.servico && a.status === "confirmado").forEach(a => { servicosMap[a.servico] = (servicosMap[a.servico] || 0) + 1; });
    const servicosTop = Object.entries(servicosMap).map(([servico, total]) => ({ servico, total })).sort((a, b) => b.total - a.total).slice(0, 5);

    setGraficos({ receitaMeses: meses, agendamentosDia: agDia, formasPagamento: formas, servicosTop });
  }

  const handleLogout = useCallback(async () => { await supabase.auth.signOut(); }, []);

  const receitaTrend = useMemo(() => {
    const arr = graficos.receitaMeses;
    if (arr.length < 2) return null;
    const prev = arr[arr.length - 2].receita;
    const atual = arr[arr.length - 1].receita;
    if (!prev) return null;
    return ((atual - prev) / prev) * 100;
  }, [graficos.receitaMeses]);

  const tipoNormalizado = useMemo(() => empresa?.tipo?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), [empresa?.tipo]);
  const temAgenda = useMemo(() => !TIPOS_SEM_AGENDA.includes(tipoNormalizado), [tipoNormalizado]);
  const temClientes = useMemo(() => TIPOS_CLINICA.some(t => tipoNormalizado?.includes(t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))), [tipoNormalizado]);
  const linkPublico = useMemo(() => `${window.location.origin}/agendar/${empresa?.slug}`, [empresa?.slug]);

  const toggleGroup = useCallback((key) => {
    setExpandedGroups(g => ({ ...g, [key]: !g[key] }));
  }, []);

  // Reanima a cada troca de aba: os cards entram escalonados, depois os painéis.
  // Alvos separados de propósito — se animasse o container e os filhos juntos,
  // as opacidades se multiplicariam e o conteúdo piscaria.
  const escopoConteudo = useAnimacao(() => {
    gsap.timeline({ defaults: { ease: "power2.out" } })
      .from(".dash-content .stat-card", { opacity: 0, y: 12, duration: 0.4, stagger: 0.05 })
      .from(".dash-content .panel", { opacity: 0, y: 12, duration: 0.4, stagger: 0.06 }, "-=0.25");
  }, [activeTab, loading]);

  if (loading) return <div className="dash-loading"><div className="loader" /></div>;

  return (
    <div className="dash-root">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open-mobile" : ""} ${!sidebarOpen && !isMobileScreen ? "sidebar-collapsed" : ""}`}>
        <div className="sidebar-brand">
          <img src="/logo.png" alt="HUBLE" style={{ width: sidebarOpen ? 32 : 26, height: sidebarOpen ? 32 : 26, objectFit: "contain", filter: darkMode ? "brightness(0) invert(1)" : "brightness(0)", transition: "all 0.2s ease" }} />
          {sidebarOpen && <span>HUBLE</span>}
          {sidebarOpen && (
            <button onClick={() => setSidebarOpen(o => !o)} className="sidebar-collapse-btn" title="Recolher">
              {Icons.collapse}
            </button>
          )}
          {!sidebarOpen && !isMobileScreen && (
            <button onClick={() => setSidebarOpen(o => !o)} className="sidebar-collapse-btn" title="Expandir">
              {Icons.expand}
            </button>
          )}
        </div>

        <nav className="sidebar-nav">
          <button className={`nav-item ${activeTab === "dashboard" ? "active" : ""}`}
            onClick={() => { setActiveTab("dashboard"); if (empresa) loadStats(empresa.id); if (isMobileScreen) setSidebarOpen(false); }}>
            <span className="nav-icon">{Icons.dashboard}</span>
            {sidebarOpen && <span style={{ flex: 1 }}>Dashboard</span>}
          </button>

          <button className={`nav-item ${activeTab === "configuracoes" ? "active" : ""}`}
            onClick={() => setActiveTab("configuracoes")}>
            <span className="nav-icon">{Icons.config}</span>
            {sidebarOpen && <span style={{ flex: 1 }}>Configurações</span>}
          </button>

          {/* Grupo Produtos */}
          {sidebarOpen && (
            <button className="nav-group-header" onClick={() => toggleGroup("produtos")}>
              <span>Produtos</span>
              <span style={{ transition: "transform 0.2s", transform: expandedGroups.produtos ? "rotate(0deg)" : "rotate(-90deg)" }}>
                {Icons.chevronDown}
              </span>
            </button>
          )}
          {(!sidebarOpen || expandedGroups.produtos) && (
            <>
              <button className={`nav-item ${sidebarOpen ? "nav-item-sub" : ""} ${activeTab === "estoque" ? "active" : ""}`}
                onClick={() => setActiveTab("estoque")}>
                <span className="nav-icon">{Icons.estoque}</span>
                {sidebarOpen && <span style={{ flex: 1 }}>Estoque</span>}
              </button>
              <button className={`nav-item ${sidebarOpen ? "nav-item-sub" : ""} ${activeTab === "vendas" ? "active" : ""}`}
                onClick={() => setActiveTab("vendas")}>
                <span className="nav-icon">{Icons.vendas}</span>
                {sidebarOpen && <span style={{ flex: 1 }}>Vendas</span>}
              </button>
            </>
          )}

          {/* Grupo Agenda */}
          {temAgenda && (
            <>
              {sidebarOpen && (
                <button className="nav-group-header" onClick={() => toggleGroup("agenda")}>
                  <span>Agendamento</span>
                  <span style={{ transition: "transform 0.2s", transform: expandedGroups.agenda ? "rotate(0deg)" : "rotate(-90deg)" }}>
                    {Icons.chevronDown}
                  </span>
                </button>
              )}
              {(!sidebarOpen || expandedGroups.agenda) && (
                <>
                  <button className={`nav-item ${sidebarOpen ? "nav-item-sub" : ""} ${activeTab === "agenda" ? "active" : ""}`}
                    onClick={() => setActiveTab("agenda")}>
                    <span className="nav-icon">{Icons.agenda}</span>
                    {sidebarOpen && <span style={{ flex: 1 }}>Agenda</span>}
                    {pendentes > 0 && (
                      sidebarOpen ? (
                        <span style={{ background: "var(--red)", color: "white", fontSize: "0.65rem", fontWeight: 700, borderRadius: "20px", padding: "0.1rem 0.45rem", minWidth: 18, textAlign: "center", lineHeight: "1.6" }}>
                          {pendentes}
                        </span>
                      ) : (
                        <span style={{ position: "absolute", top: 4, right: 4, background: "var(--red)", color: "white", fontSize: "0.55rem", fontWeight: 700, borderRadius: "20px", padding: "0.05rem 0.3rem", minWidth: 14, textAlign: "center", lineHeight: "1.5" }}>
                          {pendentes}
                        </span>
                      )
                    )}
                  </button>
                  <button className={`nav-item ${sidebarOpen ? "nav-item-sub" : ""} ${activeTab === "horarios" ? "active" : ""}`}
                    onClick={() => setActiveTab("horarios")}>
                    <span className="nav-icon">{Icons.horarios}</span>
                    {sidebarOpen && <span style={{ flex: 1 }}>Horários</span>}
                  </button>
                  <button className={`nav-item ${sidebarOpen ? "nav-item-sub" : ""} ${activeTab === "servicos" ? "active" : ""}`}
                    onClick={() => setActiveTab("servicos")}>
                    <span className="nav-icon">{Icons.servicos}</span>
                    {sidebarOpen && <span style={{ flex: 1 }}>Serviços</span>}
                  </button>
                  {/* Aba Clientes — apenas clínicas */}
                  {temClientes && (
                    <button className={`nav-item ${sidebarOpen ? "nav-item-sub" : ""} ${activeTab === "clientes" ? "active" : ""}`}
                      onClick={() => setActiveTab("clientes")}>
                      <span className="nav-icon">{Icons.clientes}</span>
                      {sidebarOpen && <span style={{ flex: 1 }}>Clientes</span>}
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </nav>

        <div className="sidebar-bottom">
          {temAgenda && sidebarOpen && (
            <button className="btn-secondary"
              style={{ fontSize: "0.78rem", padding: "0.5rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}
              onClick={() => setShowQR(true)}>
              {Icons.link} Link de agendamento
            </button>
          )}
          <div className="sidebar-user">
            <div className="user-avatar">{empresa?.nome?.[0] || "U"}</div>
            <div className="user-info">
              <span className="user-name">{empresa?.nome}</span>
              <span className="user-type">{empresa?.tipo}</span>
            </div>
          </div>
          <button className="btn-logout" onClick={() => setDarkMode(d => !d)} style={{ display: "flex", alignItems: "center", justifyContent: sidebarOpen ? "flex-start" : "center", gap: "0.5rem", padding: sidebarOpen ? undefined : "0.5rem" }}>
            {darkMode ? Icons.sun : Icons.moon}
            {sidebarOpen && (darkMode ? "Tema claro" : "Tema escuro")}
          </button>
          <button className="btn-logout" onClick={handleLogout} style={{ display: "flex", alignItems: "center", justifyContent: sidebarOpen ? "flex-start" : "center", gap: "0.5rem", padding: sidebarOpen ? undefined : "0.5rem" }}>
            {Icons.logout}
            {sidebarOpen && "Sair"}
          </button>
        </div>
      </aside>

      {sidebarOpen && isMobileScreen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Mobile bottom nav */}
      <nav className="mobile-bottom-nav">
        <button className={`mobile-nav-item ${activeTab === "dashboard" ? "active" : ""}`}
          onClick={() => { setActiveTab("dashboard"); loadStats(empresa?.id); }}>
          {Icons.dashboard}<span>Home</span>
        </button>
        {temAgenda && (
          <button className={`mobile-nav-item ${activeTab === "agenda" ? "active" : ""}`}
            onClick={() => setActiveTab("agenda")} style={{ position: "relative" }}>
            {Icons.agenda}
            {pendentes > 0 && <span style={{ position: "absolute", top: 2, right: "calc(50% - 14px)", background: "var(--red)", color: "white", fontSize: "0.55rem", fontWeight: 700, borderRadius: "20px", padding: "0.05rem 0.35rem", lineHeight: "1.6" }}>{pendentes}</span>}
            <span>Agenda</span>
          </button>
        )}
        <button className={`mobile-nav-item ${activeTab === "estoque" ? "active" : ""}`}
          onClick={() => setActiveTab("estoque")}>
          {Icons.estoque}<span>Estoque</span>
        </button>
        <button className={`mobile-nav-item ${activeTab === "vendas" ? "active" : ""}`}
          onClick={() => setActiveTab("vendas")}>
          {Icons.vendas}<span>Vendas</span>
        </button>
        <button className={`mobile-nav-item ${["horarios", "servicos", "clientes", "configuracoes"].includes(activeTab) ? "active" : ""}`}
          onClick={() => setShowMobileMenu(m => !m)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>
          <span>Mais</span>
        </button>
      </nav>

      {showMobileMenu && (
        <div style={{ position: "fixed", inset: 0, zIndex: 150 }} onClick={() => setShowMobileMenu(false)}>
          <div style={{ position: "absolute", bottom: "4.5rem", right: "0.75rem", background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 14, padding: "0.5rem", boxShadow: "var(--shadow-lg)", minWidth: 200 }} onClick={e => e.stopPropagation()}>
            {temAgenda && (
              <>
                <button className={`mobile-nav-item ${activeTab === "horarios" ? "active" : ""}`} style={{ width: "100%", flexDirection: "row", justifyContent: "flex-start", gap: "0.75rem", padding: "0.625rem 0.875rem", borderRadius: 8 }}
                  onClick={() => { setActiveTab("horarios"); setShowMobileMenu(false); }}>
                  {Icons.horarios}<span style={{ fontSize: "0.835rem" }}>Horários</span>
                </button>
                <button className={`mobile-nav-item ${activeTab === "servicos" ? "active" : ""}`} style={{ width: "100%", flexDirection: "row", justifyContent: "flex-start", gap: "0.75rem", padding: "0.625rem 0.875rem", borderRadius: 8 }}
                  onClick={() => { setActiveTab("servicos"); setShowMobileMenu(false); }}>
                  {Icons.servicos}<span style={{ fontSize: "0.835rem" }}>Serviços</span>
                </button>
                {temClientes && (
                  <button className={`mobile-nav-item ${activeTab === "clientes" ? "active" : ""}`} style={{ width: "100%", flexDirection: "row", justifyContent: "flex-start", gap: "0.75rem", padding: "0.625rem 0.875rem", borderRadius: 8 }}
                    onClick={() => { setActiveTab("clientes"); setShowMobileMenu(false); }}>
                    {Icons.clientes}<span style={{ fontSize: "0.835rem" }}>Clientes</span>
                  </button>
                )}
              </>
            )}
            {temAgenda && (
              <button className="mobile-nav-item" style={{ width: "100%", flexDirection: "row", justifyContent: "flex-start", gap: "0.75rem", padding: "0.625rem 0.875rem", borderRadius: 8 }}
                onClick={() => { copiarLink(); setShowMobileMenu(false); }}>
                {Icons.link}<span style={{ fontSize: "0.835rem" }}>Copiar link</span>
              </button>
            )}
            <button className="mobile-nav-item" style={{ width: "100%", flexDirection: "row", justifyContent: "flex-start", gap: "0.75rem", padding: "0.625rem 0.875rem", borderRadius: 8 }}
              onClick={() => { setDarkMode(d => !d); setShowMobileMenu(false); }}>
              {darkMode ? Icons.sun : Icons.moon}
              <span style={{ fontSize: "0.835rem" }}>{darkMode ? "Tema claro" : "Tema escuro"}</span>
            </button>
            <button className={`mobile-nav-item ${activeTab === "configuracoes" ? "active" : ""}`} style={{ width: "100%", flexDirection: "row", justifyContent: "flex-start", gap: "0.75rem", padding: "0.625rem 0.875rem", borderRadius: 8 }}
              onClick={() => { setActiveTab("configuracoes"); setShowMobileMenu(false); }}>
              {Icons.config}<span style={{ fontSize: "0.835rem" }}>Configurações</span>
            </button>
            <div style={{ borderTop: "1px solid var(--border)", marginTop: "0.25rem", paddingTop: "0.25rem" }}>
              <button className="mobile-nav-item" style={{ width: "100%", flexDirection: "row", justifyContent: "flex-start", gap: "0.75rem", padding: "0.625rem 0.875rem", borderRadius: 8, color: "var(--red)" }}
                onClick={handleLogout}>
                {Icons.logout}<span style={{ fontSize: "0.835rem" }}>Sair</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="dash-main" ref={escopoConteudo}>
        <div className="dash-header">
          <div>
            <h2 className="page-title">
              {activeTab === "dashboard" && `Ola, ${empresa?.nome?.split(" ")?.[0] || ""}` }
              {activeTab === "estoque" && "Estoque"}
              {activeTab === "vendas" && "Vendas"}
              {activeTab === "agenda" && "Agenda"}
              {activeTab === "servicos" && "Servicos"}
              {activeTab === "horarios" && "Horarios"}
              {activeTab === "clientes" && "Clientes"}
              {activeTab === "configuracoes" && "Configuracoes"}
            </h2>
            <p className="page-sub">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            {temAgenda && (
              <button onClick={() => setActiveTab("agenda")} style={{ position: "relative", background: pendentes > 0 ? "var(--red-bg)" : "var(--bg)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "all 0.15s" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={pendentes > 0 ? "var(--red)" : "var(--text-muted)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
                {pendentes > 0 && (
                  <span style={{ position: "absolute", top: -5, right: -5, background: "var(--red)", color: "white", fontSize: "0.58rem", fontWeight: 700, borderRadius: "20px", padding: "0.1rem 0.375rem", minWidth: 16, textAlign: "center", lineHeight: "1.5", border: "2px solid var(--bg2)", animation: "pulsebell 1.5s ease-in-out infinite" }}>
                    {pendentes}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {temAgenda && pendentes > 0 && activeTab !== "agenda" && (
          <div onClick={() => setActiveTab("agenda")} style={{ margin: "0.875rem 2rem 0", background: "var(--yellow-bg)", border: "1px solid #fcd34d", borderRadius: "var(--radius-sm)", padding: "0.625rem 1rem", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", transition: "all 0.15s" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--yellow)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
              <span style={{ fontSize: "0.82rem", color: "var(--yellow)", fontWeight: 600 }}>
                {pendentes} {pendentes === 1 ? "agendamento pendente" : "agendamentos pendentes"}
              </span>
            </div>
            <span style={{ fontSize: "0.75rem", color: "var(--yellow)", fontWeight: 600 }}>Ver →</span>
          </div>
        )}

        {activeTab === "dashboard" && (
          <div className="dash-content">
            {temAgenda && proximaConsulta && (
              <div style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #16233d 100%)", borderRadius: "var(--radius)", padding: "1.375rem 1.625rem", marginBottom: "1.375rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", position: "relative", overflow: "hidden", boxShadow: "0 12px 32px -8px rgba(16,16,24,0.4)" }}>
                <div style={{ position: "absolute", top: "-60%", right: "-12%", width: "50%", height: "220%", background: "radial-gradient(circle, rgba(77,115,255,0.22) 0%, transparent 70%)", borderRadius: "50%", pointerEvents: "none" }} />
                <div style={{ display: "flex", alignItems: "center", gap: "1rem", position: "relative" }}>
                  <div style={{ width: 46, height: 46, borderRadius: 14, background: "rgba(77,115,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: "1px solid rgba(122,150,255,0.25)" }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#93b4fd" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                  </div>
                  <div>
                    <p style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.5)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.25rem" }}>Proxima consulta confirmada</p>
                    <p style={{ fontSize: "1.05rem", fontWeight: 700, color: "white", letterSpacing: "-0.015em" }}>{proximaConsulta.cliente_nome}</p>
                    <p style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.5)", marginTop: "0.15rem", fontWeight: 500 }}>{proximaConsulta.servico}</p>
                  </div>
                </div>
                <div style={{ textAlign: "right", position: "relative" }}>
                  <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "white", letterSpacing: "-0.03em" }}>{new Date(proximaConsulta.data_hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p>
                  <p style={{ fontSize: "0.78rem", color: "#93b4fd", marginTop: "0.15rem", fontWeight: 600 }}>{tempoAte(proximaConsulta.data_hora)}</p>
                </div>
              </div>
            )}

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-top">
                  <div className="stat-chip blue">{Icons.estoque}</div>
                </div>
                <p className="stat-value">{stats.totalProdutos}</p>
                <p className="stat-label">Produtos em estoque</p>
              </div>
              <div className="stat-card">
                <div className="stat-top">
                  <div className="stat-chip green">{Icons.vendas}</div>
                </div>
                <p className="stat-value">R$ {stats.valorEstoque.toFixed(2)}</p>
                <p className="stat-label">Valor do estoque</p>
              </div>
              {temAgenda && <>
                <div className="stat-card">
                  <div className="stat-top">
                    <div className="stat-chip yellow">{Icons.agenda}</div>
                  </div>
                  <p className="stat-value">{stats.agendamentosHoje}</p>
                  <p className="stat-label">Confirmados hoje</p>
                </div>
                <div className="stat-card">
                  <div className="stat-top">
                    <div className="stat-chip purple">{Icons.trending}</div>
                    {receitaTrend !== null && (
                      <span className={`stat-trend ${receitaTrend >= 0 ? "up" : "down"}`}>
                        {receitaTrend >= 0 ? "↑" : "↓"} {Math.abs(receitaTrend).toFixed(0)}%
                      </span>
                    )}
                  </div>
                  <p className="stat-value">R$ {stats.receitaMes.toFixed(2)}</p>
                  <p className="stat-label">Receita no mês</p>
                </div>
              </>}
            </div>

            <div className="dash-panels">
              <div className="panel">
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
                  <div style={{ width: 38, height: 38, borderRadius: "var(--radius-sm)", background: "var(--accent-light)", border: "1px solid var(--accent-mid)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ fontWeight: 700, fontSize: "1rem", color: "var(--accent)" }}>{empresa?.nome?.[0]?.toUpperCase()}</span>
                  </div>
                  <div>
                    <h3 style={{ fontWeight: 700, fontSize: "0.9rem", letterSpacing: "-0.01em", color: "var(--text)", margin: 0 }}>{empresa?.nome}</h3>
                    <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "capitalize" }}>{empresa?.tipo}</p>
                  </div>
                </div>
                <div className="panel-row"><span>Email</span><strong>{session.user.email}</strong></div>
                <div className="panel-row"><span>Desde</span><strong>{new Date(empresa?.criado_em).toLocaleDateString("pt-BR")}</strong></div>
                {temAgenda && (
                  <div style={{ marginTop: "1rem" }}>
                    <button className="btn-secondary" style={{ width: "100%", fontSize: "0.8rem", padding: "0.5rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }} onClick={() => setShowQR(true)}>
                      {Icons.link} Compartilhar link de agendamento
                    </button>
                  </div>
                )}
              </div>

              <div className="panel" style={{ display: "flex", flexDirection: "column" }}>
                <h3 className="panel-title" style={{ marginBottom: "0.75rem" }}>Acesso rapido</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", flex: 1 }}>
                  <button className="quick-btn" onClick={() => setActiveTab("estoque")}>
                    <span className="quick-btn-icon">{Icons.estoque}</span>
                    <span className="quick-btn-label">Estoque</span>
                  </button>
                  <button className="quick-btn" onClick={() => setActiveTab("vendas")}>
                    <span className="quick-btn-icon">{Icons.vendas}</span>
                    <span className="quick-btn-label">Vendas</span>
                  </button>
                  {temAgenda && <>
                    <button className="quick-btn" onClick={() => setActiveTab("agenda")}>
                      <span className="quick-btn-icon">{Icons.agenda}</span>
                      <span className="quick-btn-label">Agenda</span>
                      {pendentes > 0 && <span style={{ position: "absolute", top: 6, right: 6, background: "var(--red)", color: "white", fontSize: "0.55rem", fontWeight: 700, borderRadius: "20px", padding: "0.05rem 0.35rem", lineHeight: "1.6" }}>{pendentes}</span>}
                    </button>
                    <button className="quick-btn" onClick={() => setActiveTab("horarios")}>
                      <span className="quick-btn-icon">{Icons.horarios}</span>
                      <span className="quick-btn-label">Horarios</span>
                    </button>
                  </>}
                </div>
              </div>
            </div>

            {temAgenda && (
              <div style={{ display: "grid", gridTemplateColumns: proximosAgendamentos.length > 0 ? (isMobileScreen ? "1fr" : "1fr 1fr") : "1fr", gap: "1.125rem", marginTop: "1.375rem" }}>
                <div className="panel">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.125rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <h3 className="panel-title" style={{ margin: 0 }}>Hoje</h3>
                      <span style={{ background: agendamentosHoje.length > 0 ? "var(--green-bg)" : "var(--bg3)", color: agendamentosHoje.length > 0 ? "var(--green)" : "var(--text-muted)", fontSize: "0.68rem", fontWeight: 700, borderRadius: "20px", padding: "0.15rem 0.5rem", border: agendamentosHoje.length > 0 ? "1px solid #a7f3d0" : "1px solid var(--border)" }}>
                        {agendamentosHoje.length} confirmado{agendamentosHoje.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <button className="btn-action edit" onClick={() => setActiveTab("agenda")}>
                      Ver tudo
                    </button>
                  </div>
                  {agendamentosHoje.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2rem 1rem", color: "var(--text-muted)", fontSize: "0.835rem" }}>
                      Nenhum cliente confirmado para hoje.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      {agendamentosHoje.map(a => (
                        <div key={a.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.625rem 0.75rem", background: "var(--bg)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", transition: "all 0.15s" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                            <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--accent-light)", border: "1px solid var(--accent-mid)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              <span style={{ fontWeight: 700, fontSize: "0.75rem", color: "var(--accent)" }}>{a.cliente_nome?.[0]?.toUpperCase()}</span>
                            </div>
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                                <span style={{ fontWeight: 600, fontSize: "0.835rem", color: "var(--text)" }}>{a.cliente_nome}</span>
                                {a.origem === "publico" && (
                                  <span style={{ fontSize: "0.6rem", background: "var(--blue-bg)", color: "var(--blue)", border: "1px solid #bfd3fb", borderRadius: "20px", padding: "0.05rem 0.35rem", fontWeight: 700 }}>online</span>
                                )}
                              </div>
                              <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{a.servico}</span>
                            </div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontWeight: 700, fontSize: "0.875rem", color: "var(--text)", letterSpacing: "-0.01em" }}>
                              {new Date(a.data_hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                            </div>
                            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                              R$ {parseFloat(a.valor || 0).toFixed(2)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {proximosAgendamentos.length > 0 && (
                  <div className="panel">
                    <h3 className="panel-title" style={{ marginBottom: "1.125rem" }}>Proximos dias</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      {proximosAgendamentos.map(a => {
                        const d = new Date(a.data_hora);
                        const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
                        return (
                          <div key={a.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.625rem 0.75rem", background: "var(--bg)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", transition: "all 0.15s" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                              <div style={{ width: 38, height: 38, borderRadius: "var(--radius-xs)", background: "var(--bg3)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                <span style={{ fontSize: "0.9rem", fontWeight: 800, color: "var(--text)", lineHeight: 1 }}>{d.getDate()}</span>
                                <span style={{ fontSize: "0.55rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700 }}>{d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
                              </div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: "0.835rem", color: "var(--text)" }}>{a.cliente_nome}</div>
                                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{a.servico}</div>
                              </div>
                            </div>
                            <span style={{ fontWeight: 700, fontSize: "0.835rem", color: "var(--text-muted)", letterSpacing: "-0.01em" }}>{hora}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Graficos */}
            <div style={{ display: "grid", gridTemplateColumns: isMobileScreen ? "1fr" : "1fr 1fr", gap: "1.125rem", marginTop: "1.375rem" }}>
              <div className="panel">
                <h3 className="panel-title" style={{ marginBottom: "1.25rem" }}>Receita - ultimos 6 meses</h3>
                {graficos.receitaMeses.every(m => m.receita === 0) ? (
                  <div className="empty-state">Nenhuma receita registrada ainda.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={isMobileScreen ? 160 : 200}>
                    <AreaChart data={graficos.receitaMeses} margin={{ top: 5, right: 5, left: isMobileScreen ? -20 : 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorReceita" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="mes" tick={{ fontSize: isMobileScreen ? 10 : 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: isMobileScreen ? 10 : 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} tickFormatter={v => `R$${v}`} width={isMobileScreen ? 45 : undefined} />
                      <Tooltip formatter={(v) => [`R$ ${v.toFixed(2)}`, "Receita"]} contentStyle={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12, boxShadow: "var(--shadow-lg)" }} />
                      <Area type="monotone" dataKey="receita" stroke="#2563eb" strokeWidth={2.5} fill="url(#colorReceita)" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              {temAgenda && (
                <div className="panel">
                  <h3 className="panel-title" style={{ marginBottom: "1.25rem" }}>Agendamentos por dia</h3>
                  {graficos.agendamentosDia.every(d => d.agendamentos === 0) ? (
                    <div className="empty-state">Nenhum agendamento registrado ainda.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={isMobileScreen ? 160 : 200}>
                      <BarChart data={graficos.agendamentosDia} margin={{ top: 5, right: 5, left: isMobileScreen ? -20 : 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="var(--border)" />
                        <XAxis dataKey="dia" tick={{ fontSize: isMobileScreen ? 10 : 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: isMobileScreen ? 10 : 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                        <Tooltip cursor={{ fill: "var(--bg3)" }} formatter={(v) => [v, "Agendamentos"]} contentStyle={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12, boxShadow: "var(--shadow-lg)" }} />
                        <Bar dataKey="agendamentos" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={36} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}

              <div className="panel">
                <h3 className="panel-title" style={{ marginBottom: "1.25rem" }}>Formas de pagamento</h3>
                {graficos.formasPagamento.length === 0 ? (
                  <div className="empty-state">Nenhum pagamento registrado ainda.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={isMobileScreen ? 160 : 200}>
                    <PieChart>
                      <Pie data={graficos.formasPagamento} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={isMobileScreen ? 55 : 75} innerRadius={isMobileScreen ? 30 : 40}>
                        {graficos.formasPagamento.map((_, i) => (
                          <Cell key={i} fill={["#2563eb", "#3b82f6", "#60a5fa", "#93b4fd", "#d5e3fd"][i % 5]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12, boxShadow: "var(--shadow-lg)" }} />
                      <Legend iconType="circle" iconSize={isMobileScreen ? 7 : 8} formatter={(v) => <span style={{ fontSize: isMobileScreen ? 10 : 11, color: "var(--text-muted)" }}>{v}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>

              {temAgenda && (
                <div className="panel">
                  <h3 className="panel-title" style={{ marginBottom: "1.25rem" }}>Serviços mais agendados</h3>
                  {graficos.servicosTop.length === 0 ? (
                    <div className="empty-state">Nenhum serviço agendado ainda.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={isMobileScreen ? 160 : 200}>
                      <BarChart data={graficos.servicosTop} layout="vertical" margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                        <CartesianGrid stroke="var(--border)" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: isMobileScreen ? 10 : 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                        <YAxis type="category" dataKey="servico" tick={{ fontSize: isMobileScreen ? 10 : 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} width={isMobileScreen ? 80 : 90} />
                        <Tooltip cursor={{ fill: "var(--bg3)" }} formatter={(v) => [v, "Agendamentos"]} contentStyle={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12, boxShadow: "var(--shadow-lg)" }} />
                        <Bar dataKey="total" fill="#2563eb" radius={[0, 6, 6, 0]} maxBarSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "configuracoes" && empresa && <Configuracoes empresaId={empresa.id} />}
        {activeTab === "estoque" && empresa && <Estoque empresaId={empresa.id} onUpdate={() => loadStats(empresa.id)} />}
        {activeTab === "vendas" && empresa && <Vendas empresaId={empresa.id} onUpdate={() => loadStats(empresa.id)} />}
        {activeTab === "agenda" && empresa && temAgenda && <Agenda empresaId={empresa.id} refreshKey={refreshKey} onUpdate={() => { loadStats(empresa.id); loadPendentes(empresa.id, false); loadAgendamentosHoje(empresa.id); }} />}
        {activeTab === "horarios" && empresa && temAgenda && <Horarios empresaId={empresa.id} />}
        {activeTab === "servicos" && empresa && temAgenda && <Servicos empresaId={empresa.id} />}
        {activeTab === "clientes" && empresa && temClientes && <Clientes empresaId={empresa.id} />}
      </main>

      {showQR && (
        <div className="modal-overlay" onClick={() => setShowQR(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ alignItems: "center", textAlign: "center" }}>
            <h3 className="modal-title">Link de agendamento</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Compartilhe este QR Code ou link com seus clientes.</p>
            <div style={{ background: "white", padding: "1.25rem", borderRadius: "var(--radius)", border: "1px solid var(--border)", display: "inline-block" }}>
              <QRCodeSVG value={linkPublico} size={180} />
            </div>
            <div style={{ background: "var(--bg3)", borderRadius: "var(--radius-sm)", padding: "0.75rem 1rem", width: "100%" }}>
              <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginBottom: "0.375rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Link direto</p>
              <p style={{ fontSize: "0.8rem", color: "var(--text)", wordBreak: "break-all" }}>{linkPublico}</p>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", width: "100%" }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setShowQR(false)}>Fechar</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={copiarLink}>
                {linkCopied ? "✓ Copiado!" : "Copiar link"}
              </button>
            </div>
          </div>
        </div>
      )}

      {linkCopied && (
        <div style={{ position: "fixed", bottom: "5rem", left: "50%", transform: "translateX(-50%)", background: "#0f172a", color: "white", padding: "0.625rem 1.25rem", borderRadius: 99, fontSize: "0.835rem", fontWeight: 500, zIndex: 9999, whiteSpace: "nowrap", boxShadow: "0 4px 20px rgba(0,0,0,0.25)", animation: "slideUp 0.2s ease" }}>
          ✓ Link copiado!
        </div>
      )}
    </div>
  );
}

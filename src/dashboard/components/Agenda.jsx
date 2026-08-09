import { useState, useEffect } from "react";
import { Trash2, CreditCard } from "lucide-react";
import { supabase, chamarNotificacao, chamarWPP } from "../../lib/supabase";

// Ícone de destaque dos modais: círculo tonal + SVG (nunca emoji).
function ModalIcon({ icon, tone }) {
  const Icon = icon;
  return (
    <div style={{
      width: 48, height: 48, borderRadius: "50%",
      background: `var(--${tone}-bg)`, color: `var(--${tone})`,
      display: "flex", alignItems: "center", justifyContent: "center",
      margin: "0 auto 0.75rem",
    }}>
      <Icon size={22} strokeWidth={2.2} />
    </div>
  );
}

export default function Agenda({ empresaId, onUpdate, refreshKey }) {
  const [agendamentos, setAgendamentos] = useState([]);
  const [emailEmpresa, setEmailEmpresa] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(null);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ 
    cliente_nome: "", 
    email_cliente: "", 
    servico: "", 
    data_hora: "", 
    valor: "", 
    status: "pendente" 
  });
  const [saving, setSaving] = useState(false);
  const [filtro, setFiltro] = useState("todos");

  useEffect(() => {
    loadAgendamentos();
    loadEmailEmpresa();
  }, [refreshKey]);

  async function loadEmailEmpresa() {
    const { data } = await supabase.from("empresas").select("email").eq("id", empresaId).single();
    setEmailEmpresa(data?.email || "");
  }

  async function loadAgendamentos() {
    const { data } = await supabase.from("agendamentos").select("*")
      .eq("empresa_id", empresaId).order("data_hora", { ascending: true });
    setAgendamentos(data || []);
    setLoading(false);
  }

  function openNew() {
    setEditando(null);
    setForm({ cliente_nome: "", email_cliente: "", servico: "", data_hora: "", valor: "", status: "pendente" });
    setShowForm(true);
  }

  function openEdit(ag) {
    setEditando(ag.id);
    setForm({ 
      cliente_nome: ag.cliente_nome, 
      email_cliente: ag.email_cliente || "",
      servico: ag.servico,
      data_hora: ag.data_hora?.slice(0, 16), 
      valor: ag.valor, 
      status: ag.status 
    });
    setShowForm(true);
  }

  async function handleSave() {
    if (!form.cliente_nome || !form.servico || !form.data_hora) return;
    setSaving(true);
    
    const dadosAgendamento = {
      cliente_nome: form.cliente_nome,
      email_cliente: form.email_cliente,
      servico: form.servico,
      data_hora: form.data_hora,
      valor: parseFloat(form.valor) || 0,
      status: form.status,
    };

    if (editando) {
      await supabase.from("agendamentos").update(dadosAgendamento).eq("id", editando);
    } else {
      await supabase.from("agendamentos").insert({
        ...dadosAgendamento,
        empresa_id: empresaId,
      });
    }
    
    loadAgendamentos();
    setShowForm(false); 
    setSaving(false);
    if (onUpdate) onUpdate();
  }

  const [showPagamento, setShowPagamento] = useState(null);
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const FORMAS = ["Dinheiro", "PIX", "Cartão de crédito", "Cartão de débito"];

  async function handleDelete() {
    if (!showConfirmDelete) return;
    if (showConfirmDelete.horario_id) {
      await supabase.from("horarios").update({ ocupado: false }).eq("id", showConfirmDelete.horario_id);
    }
    if (showConfirmDelete.email_cliente && showConfirmDelete.status === "confirmado") {
      await chamarNotificacao("agendamento_cancelado_empresa", showConfirmDelete, emailEmpresa);
    }
    if (showConfirmDelete.telefone) {
      await chamarWPP(showConfirmDelete.id, "cancelar");
    }
    await supabase.from("agendamentos").delete().eq("id", showConfirmDelete.id);
    loadAgendamentos();
    setShowConfirmDelete(null);
  }

  async function handleConfirmarComPagamento() {
    if (!showPagamento) return;
    setSaving(true);
    await supabase.from("agendamentos")
      .update({ status: "confirmado", forma_pagamento: formaPagamento })
      .eq("id", showPagamento.id);
    if (showPagamento.email_cliente) {
      await chamarNotificacao("agendamento_confirmado", showPagamento, emailEmpresa);
    }
    loadAgendamentos();
    setShowPagamento(null);
    setFormaPagamento("PIX");
    setSaving(false);
    if (onUpdate) onUpdate();
  }

  async function updateStatus(ag, novoStatus) {
    if (novoStatus === "confirmado") {
      // ✅ CORRIGIDO: se o cliente já escolheu a forma de pagamento, confirma direto
      if (ag.forma_pagamento) {
        setSaving(true);
        await supabase.from("agendamentos")
          .update({ status: "confirmado" })
          .eq("id", ag.id);
        if (ag.email_cliente) {
          await chamarNotificacao("agendamento_confirmado", ag, emailEmpresa);
        }
        loadAgendamentos();
        setSaving(false);
        if (onUpdate) onUpdate();
      } else {
        // Agendamento interno sem pagamento definido: abre modal
        setFormaPagamento("PIX");
        setShowPagamento(ag);
      }
      return;
    }

    if (novoStatus === "cancelado" && ag.horario_id) {
      await supabase.from("horarios").update({ ocupado: false }).eq("id", ag.horario_id);
    }
    await supabase.from("agendamentos").update({ status: novoStatus }).eq("id", ag.id);
    if (novoStatus === "cancelado" && ag.email_cliente) {
      await chamarNotificacao("agendamento_cancelado_empresa", ag, emailEmpresa);
    }
    if (novoStatus === "cancelado" && ag.telefone) {
      await chamarWPP(ag.id, "cancelar");
    }
    loadAgendamentos();
    if (onUpdate) onUpdate();
  }

  const hoje = new Date().toISOString().split("T")[0];
  const filtrado = agendamentos.filter(a => {
    if (filtro === "hoje") return a.data_hora?.startsWith(hoje);
    if (filtro === "pendente") return a.status === "pendente";
    if (filtro === "confirmado") return a.status === "confirmado";
    return true;
  });

  const statusColor = { pendente: "badge-yellow", confirmado: "badge-green", cancelado: "badge-red" };

  return (
    <div className="dash-content">
      <div className="stats-grid" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot yellow" />Agendamentos hoje</p>
          <p className="stat-value">{agendamentos.filter(a => a.data_hora?.startsWith(hoje)).length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot green" />Confirmados</p>
          <p className="stat-value">{agendamentos.filter(a => a.status === "confirmado").length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot blue" />Receita confirmada</p>
          <p className="stat-value">R$ {agendamentos.filter(a => a.status === "confirmado").reduce((a, i) => a + (parseFloat(i.valor) || 0), 0).toFixed(2)}</p>
        </div>
      </div>

      <div className="panel" style={{ marginTop: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {["todos", "hoje", "pendente", "confirmado"].map(f => (
              <button key={f} className={`filter-btn ${filtro === f ? "active" : ""}`}
                onClick={() => setFiltro(f)} style={{ textTransform: "capitalize" }}>{f}</button>
            ))}
          </div>
          <button className="btn-primary" onClick={openNew}>+ Novo agendamento</button>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "3rem" }}><div className="loader" /></div>
        ) : filtrado.length === 0 ? (
          <div className="empty-state">Nenhum agendamento encontrado.</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Cliente</th><th>Serviço</th><th>Data e hora</th><th>Valor</th><th>Pagamento</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              {filtrado.map(a => (
                <tr key={a.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <strong>{a.cliente_nome}</strong>
                      {a.origem === "publico" && (
                        <span style={{ fontSize: "0.65rem", background: "var(--blue-bg)", color: "var(--blue)", border: "1px solid #bfd3fb", borderRadius: "20px", padding: "0.1rem 0.4rem", fontWeight: 600 }}>online</span>
                      )}
                    </div>
                    {a.email_cliente && <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{a.email_cliente}</div>}
                  </td>
                  <td>{a.servico}</td>
                  <td style={{ color: "var(--text-muted)" }}>
                    {new Date(a.data_hora).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td>R$ {parseFloat(a.valor || 0).toFixed(2)}</td>
                  <td>{a.forma_pagamento ? <span className="badge badge-green">{a.forma_pagamento}</span> : <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>—</span>}</td>
                  <td><span className={`badge ${statusColor[a.status]}`}>{a.status}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      {a.status === "pendente" && (
                        <button className="btn-action edit" onClick={() => updateStatus(a, "confirmado")}>Confirmar</button>
                      )}
                      <button className="btn-action edit" onClick={() => openEdit(a)}>Editar</button>
                      <button className="btn-action delete" onClick={() => setShowConfirmDelete(a)}>Remover</button>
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
            <h3 className="modal-title">{editando ? "Editar agendamento" : "Novo agendamento"}</h3>
            
            <div className="field">
              <label>Nome do cliente</label>
              <input placeholder="Ex: João Silva" value={form.cliente_nome}
                onChange={e => setForm({ ...form, cliente_nome: e.target.value })} />
            </div>

            <div className="field">
              <label>E-mail do cliente</label>
              <input type="email" placeholder="cliente@email.com" value={form.email_cliente}
                onChange={e => setForm({ ...form, email_cliente: e.target.value })} />
            </div>

            <div className="field">
              <label>Serviço</label>
              <input placeholder="Ex: Consulta..." value={form.servico}
                onChange={e => setForm({ ...form, servico: e.target.value })} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div className="field">
                <label>Data e hora</label>
                <input type="datetime-local" value={form.data_hora}
                  onChange={e => setForm({ ...form, data_hora: e.target.value })} />
              </div>
              <div className="field">
                <label>Valor (R$)</label>
                <input type="number" step="0.01" placeholder="0.00" value={form.valor}
                  onChange={e => setForm({ ...form, valor: e.target.value })} />
              </div>
            </div>

            <div className="field">
              <label>Status</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                <option value="pendente">Pendente</option>
                <option value="confirmado">Confirmado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>

            <div style={{ display: "flex", gap: "1rem", marginTop: "0.5rem" }}>
              <button className="btn-secondary" onClick={() => setShowForm(false)} style={{ flex: 1 }}>Cancelar</button>
              <button className="btn-primary" onClick={handleSave} disabled={saving} style={{ flex: 1 }}>
                {saving ? <span className="btn-loader" /> : editando ? "Salvar" : "Agendar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmDelete && (
        <div className="modal-overlay" onClick={() => setShowConfirmDelete(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div style={{ textAlign: "center", padding: "0.5rem 0" }}>
              <ModalIcon icon={Trash2} tone="red" />
              <h3 className="modal-title" style={{ textAlign: "center", marginBottom: "0.5rem" }}>Remover agendamento?</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", lineHeight: 1.6 }}>
                Você está prestes a remover o agendamento de <strong style={{ color: "var(--text)" }}>{showConfirmDelete.cliente_nome}</strong>. Esta ação não pode ser desfeita.
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
              <button className="btn-secondary" onClick={() => setShowConfirmDelete(null)} style={{ flex: 1 }}>Cancelar</button>
              <button onClick={handleDelete}
                style={{ flex: 1, background: "var(--red)", color: "white", border: "none", borderRadius: "var(--radius-sm)", padding: "0.625rem 1.25rem", fontFamily: "var(--font-body)", fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}>
                Sim, remover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de pagamento — só aparece para agendamentos sem forma_pagamento definida */}
      {showPagamento && (
        <div className="modal-overlay" onClick={() => setShowPagamento(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div style={{ textAlign: "center", marginBottom: "1.25rem" }}>
              <ModalIcon icon={CreditCard} tone="blue" />
              <h3 className="modal-title" style={{ textAlign: "center", marginBottom: "0.4rem" }}>Confirmar agendamento</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.835rem" }}>
                Selecione a forma de pagamento de <strong style={{ color: "var(--text)" }}>{showPagamento.cliente_nome}</strong>
              </p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", marginBottom: "1.5rem" }}>
              {FORMAS.map(f => (
                <button key={f}
                  onClick={() => setFormaPagamento(f)}
                  style={{
                    padding: "0.75rem 0.5rem",
                    borderRadius: "var(--radius-sm)",
                    border: formaPagamento === f ? "2px solid var(--accent)" : "1px solid var(--border)",
                    background: formaPagamento === f ? "var(--accent-light)" : "var(--bg2)",
                    color: formaPagamento === f ? "var(--accent)" : "var(--text-muted)",
                    fontWeight: formaPagamento === f ? 600 : 500,
                    fontSize: "0.835rem",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    transition: "all 0.12s"
                  }}>
                  {f}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button className="btn-secondary" onClick={() => setShowPagamento(null)} style={{ flex: 1 }}>Cancelar</button>
              <button className="btn-primary" onClick={handleConfirmarComPagamento} disabled={saving} style={{ flex: 1 }}>
                {saving ? <span className="btn-loader" /> : "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
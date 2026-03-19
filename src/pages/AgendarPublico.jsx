import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { supabase, chamarNotificacao } from "../lib/supabase";

export default function AgendarPublico() {
  const { slug } = useParams();
  const [empresa, setEmpresa] = useState(null);
  const [servicos, setServicos] = useState([]);
  const [horarios, setHorarios] = useState([]);
  const [dataSelecionada, setDataSelecionada] = useState("");
  const [horarioSelecionado, setHorarioSelecionado] = useState(null);
  const [servicosSelecionados, setServicosSelecionados] = useState([]);

  function toggleServico(s) {
    setServicosSelecionados(prev =>
      prev.find(x => x.id === s.id)
        ? prev.filter(x => x.id !== s.id)
        : [...prev, s]
    );
  }

  const totalServicos = servicosSelecionados.reduce((acc, s) => acc + parseFloat(s.preco), 0);
  const nomesServicos = servicosSelecionados.map(s => s.nome).join(", ");
  const [form, setForm] = useState({ cliente_nome:"", telefone:"", email_cliente:"", observacoes:"" });
  const [etapa, setEtapa] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => { loadEmpresa(); }, [slug]);

  async function loadEmpresa() {
    const { data } = await supabase.from("empresas").select("*").eq("slug", slug).single();
    if (data) {
      setEmpresa(data);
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
    const hoje = `${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,"0")}-${String(agora.getDate()).padStart(2,"0")}`;
    const horaAgora = `${String(agora.getHours()).padStart(2,"0")}:${String(agora.getMinutes()).padStart(2,"0")}`;
    const { data } = await supabase.from("horarios").select("*")
      .eq("empresa_id", empresaId).eq("ocupado", false)
      .gte("data", hoje).order("data").order("hora");
    const filtrados = (data || []).filter(h => {
      if (h.data > hoje) return true;
      return h.hora.slice(0,5) > horaAgora;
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
    };
    const { error } = await supabase.from("agendamentos").insert(agendamentoData);
    if (!error) {
      await supabase.from("horarios").update({ ocupado: true }).eq("id", horarioSelecionado.id);
      const { data: agComToken } = await supabase.from("agendamentos")
        .select("*").eq("empresa_id", empresa.id).eq("email_cliente", form.email_cliente)
        .order("criado_em", { ascending: false }).limit(1).single();
      await chamarNotificacao("novo_agendamento", agComToken || agendamentoData, empresa.email || "");
      setEtapa(4);
    } else {
      setErro("Erro ao confirmar agendamento. Tente novamente.");
    }
    setSaving(false);
  }

  const s = {
    root: { minHeight:"100vh", background:"#f8f8f8", fontFamily:"'Geist', -apple-system, sans-serif", color:"#1a1a1a" },
    header: { background:"#2f5bff", padding:"1rem 1.25rem", display:"flex", alignItems:"center", gap:"0.75rem", position:"sticky", top:0, zIndex:10 },
    headerName: { fontWeight:700, fontSize:"1rem", color:"white", letterSpacing:"-0.01em" },
    headerType: { fontSize:"0.72rem", color:"rgba(255,255,255,0.7)", textTransform:"capitalize" },
    content: { padding:"1.25rem", maxWidth:520, margin:"0 auto" },
    stepBar: { display:"flex", alignItems:"center", marginBottom:"1.5rem", gap:0 },
    stepDot: (ativo, feito) => ({
      width:32, height:32, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center",
      fontWeight:700, fontSize:"0.8rem", flexShrink:0,
      background: feito ? "#2f5bff" : ativo ? "#2f5bff" : "#e0e0e0",
      color: feito || ativo ? "white" : "#999",
      boxShadow: ativo ? "0 0 0 4px rgba(47,91,255,0.15)" : "none",
      transition:"all 0.2s"
    }),
    stepLine: (feito) => ({ flex:1, height:2, background: feito ? "#2f5bff" : "#e0e0e0", transition:"all 0.3s" }),
    stepLabel: (ativo) => ({ fontSize:"0.65rem", color: ativo ? "#2f5bff" : "#999", fontWeight: ativo ? 600 : 400, marginTop:"0.25rem", whiteSpace:"nowrap" }),
    card: { background:"white", borderRadius:16, padding:"1.25rem", boxShadow:"0 2px 12px rgba(0,0,0,0.06)", marginBottom:"1rem" },
    cardTitle: { fontSize:"1.1rem", fontWeight:700, marginBottom:"0.25rem", letterSpacing:"-0.02em" },
    cardSub: { fontSize:"0.8rem", color:"#666", marginBottom:"1.25rem" },
    field: { marginBottom:"0.875rem" },
    label: { fontSize:"0.75rem", fontWeight:600, color:"#444", marginBottom:"0.375rem", display:"block" },
    input: { width:"100%", padding:"0.75rem 0.875rem", border:"1.5px solid #e8e8e8", borderRadius:10, fontSize:"0.9rem", fontFamily:"inherit", color:"#1a1a1a", background:"#fafafa", outline:"none", boxSizing:"border-box", WebkitAppearance:"none" },
    btnPrimary: { width:"100%", padding:"0.875rem", background:"#2f5bff", color:"white", border:"none", borderRadius:12, fontSize:"0.95rem", fontWeight:600, cursor:"pointer", fontFamily:"inherit", marginTop:"0.5rem", display:"flex", alignItems:"center", justifyContent:"center", gap:"0.5rem" },
    btnSecondary: { width:"100%", padding:"0.875rem", background:"white", color:"#444", border:"1.5px solid #e8e8e8", borderRadius:12, fontSize:"0.95rem", fontWeight:600, cursor:"pointer", fontFamily:"inherit" },
    error: { background:"#fff0f0", border:"1px solid #ffd0d0", color:"#e53e3e", borderRadius:10, padding:"0.75rem 1rem", fontSize:"0.82rem", marginBottom:"1rem" },
    serviceCard: (sel) => ({ padding:"1rem", borderRadius:12, border: sel ? "2px solid #2f5bff" : "1.5px solid #ebebeb", background: sel ? "#f0f4ff" : "white", cursor:"pointer", display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"0.625rem", transition:"all 0.15s" }),
    dateBtn: (sel) => ({ padding:"0.5rem 0.875rem", borderRadius:20, border: sel ? "2px solid #2f5bff" : "1.5px solid #e8e8e8", background: sel ? "#2f5bff" : "white", color: sel ? "white" : "#444", fontSize:"0.8rem", fontWeight:600, cursor:"pointer", fontFamily:"inherit", flexShrink:0 }),
    timeBtn: (sel) => ({ padding:"0.625rem 1rem", borderRadius:10, border: sel ? "2px solid #2f5bff" : "1.5px solid #e8e8e8", background: sel ? "#2f5bff" : "white", color: sel ? "white" : "#444", fontSize:"0.9rem", fontWeight:600, cursor:"pointer", fontFamily:"inherit", minWidth:72, textAlign:"center" }),
    summary: { background:"#f0f4ff", borderRadius:12, padding:"1rem", marginBottom:"1rem" },
    summaryRow: { display:"flex", justifyContent:"space-between", padding:"0.3rem 0", fontSize:"0.85rem", borderBottom:"1px solid #e0e8ff" },
  };

  if (loading) return (
    <div style={{...s.root, display:"flex", alignItems:"center", justifyContent:"center"}}>
      <div className="loader"/>
    </div>
  );

  if (!empresa) return (
    <div style={{...s.root, display:"flex", alignItems:"center", justifyContent:"center", padding:"2rem"}}>
      <div style={{textAlign:"center"}}>
        <p style={{fontSize:"2.5rem", marginBottom:"1rem"}}>😕</p>
        <h2 style={{fontSize:"1.1rem", fontWeight:700, marginBottom:"0.5rem"}}>Empresa não encontrada</h2>
        <p style={{color:"#666", fontSize:"0.85rem"}}>Verifique o link e tente novamente.</p>
      </div>
    </div>
  );

  const etapas = ["Dados","Serviço","Horário"];

  return (
    <div style={s.root}>
      {/* Header */}
      <div style={s.header}>
        {empresa.logo_url ? (
          <div style={{
            width:40, height:40, borderRadius:8, overflow:"hidden",
            background:"white", display:"flex", alignItems:"center",
            justifyContent:"center", flexShrink:0,
          }}>
            <img
              src={empresa.logo_url}
              alt={empresa.nome}
              style={{width:"100%", height:"100%", objectFit:"contain"}}
            />
          </div>
        ) : (
          <img
            src="/logo.png"
            alt="HUBLE"
            style={{width:36, height:36, objectFit:"contain", filter:"brightness(0) invert(1)", flexShrink:0}}
          />
        )}
        <div>
          <div style={s.headerName}>{empresa.nome}</div>
          <div style={s.headerType}>{empresa.tipo}</div>
        </div>
      </div>

      <div style={s.content}>
        {/* Progress */}
        {etapa < 4 && (
          <div style={{...s.stepBar, padding:"1.25rem 0 0.5rem"}}>
            {etapas.map((label, i) => {
              const n = i+1;
              const ativo = etapa === n;
              const feito = etapa > n;
              return (
                <div key={n} style={{display:"flex", alignItems:"center", flex: i < etapas.length-1 ? 1 : "none"}}>
                  <div style={{display:"flex", flexDirection:"column", alignItems:"center", gap:"0.25rem"}}>
                    <div style={s.stepDot(ativo, feito)}>{feito ? "✓" : n}</div>
                    <span style={s.stepLabel(ativo || feito)}>{label}</span>
                  </div>
                  {i < etapas.length-1 && <div style={{...s.stepLine(feito), marginBottom:"1.25rem"}}/>}
                </div>
              );
            })}
          </div>
        )}

        {/* Etapa 1 — Dados */}
        {etapa === 1 && (
          <div style={s.card}>
            <div style={s.cardTitle}>Seus dados</div>
            <div style={s.cardSub}>Preencha suas informações para continuar.</div>
            {erro && <div style={s.error}>{erro}</div>}
            <div style={s.field}>
              <label style={s.label}>Nome completo *</label>
              <input style={s.input} placeholder="João Silva" value={form.cliente_nome}
                onChange={e=>{setForm({...form,cliente_nome:e.target.value});setErro("");}} />
            </div>
            <div style={s.field}>
              <label style={s.label}>WhatsApp *</label>
              <input style={s.input} type="tel" placeholder="(85) 99999-9999" value={form.telefone}
                onChange={e=>{setForm({...form,telefone:e.target.value});setErro("");}} />
            </div>
            <div style={s.field}>
              <label style={s.label}>Email *</label>
              <input style={s.input} type="email" placeholder="joao@email.com" value={form.email_cliente}
                onChange={e=>{setForm({...form,email_cliente:e.target.value});setErro("");}} />
            </div>
            <div style={s.field}>
              <label style={s.label}>Observações</label>
              <input style={s.input} placeholder="Alguma informação adicional..." value={form.observacoes}
                onChange={e=>setForm({...form,observacoes:e.target.value})} />
            </div>
            <button style={s.btnPrimary} onClick={()=>{
              if (!form.cliente_nome||!form.telefone||!form.email_cliente){setErro("Preencha todos os campos obrigatórios.");return;}
              setErro(""); setEtapa(2);
            }}>Continuar →</button>
          </div>
        )}

        {/* Etapa 2 — Serviço */}
        {etapa === 2 && (
          <div style={s.card}>
            <div style={s.cardTitle}>Escolha os serviços</div>
            <div style={s.cardSub}>Selecione um ou mais serviços que deseja realizar.</div>
            {servicos.length === 0 ? (
              <p style={{textAlign:"center", color:"#999", padding:"2rem 0"}}>Nenhum serviço disponível.</p>
            ) : (
              <div style={{marginBottom:"1rem"}}>
                {servicos.map(s2 => {
                  const sel = servicosSelecionados.find(x => x.id === s2.id);
                  return (
                    <div key={s2.id} style={{...s.serviceCard(!!sel), position:"relative"}} onClick={()=>toggleServico(s2)}>
                      <div style={{display:"flex", alignItems:"center", gap:"0.75rem"}}>
                        <div style={{width:22, height:22, borderRadius:6, border: sel ? "2px solid #2f5bff" : "1.5px solid #ccc", background: sel ? "#2f5bff" : "white", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, transition:"all 0.15s"}}>
                          {sel && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                        </div>
                        <div>
                          <div style={{fontWeight:600, fontSize:"0.9rem", color: sel ? "#2f5bff" : "#1a1a1a"}}>{s2.nome}</div>
                          <div style={{fontSize:"0.75rem", color:"#888", marginTop:"0.15rem"}}>{s2.duracao_min} min</div>
                        </div>
                      </div>
                      <div style={{fontWeight:700, fontSize:"1rem", color: sel ? "#2f5bff" : "#1a1a1a"}}>
                        R$ {parseFloat(s2.preco).toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {servicosSelecionados.length > 0 && (
              <div style={{background:"#f0f4ff", borderRadius:10, padding:"0.75rem 1rem", marginBottom:"1rem", display:"flex", justifyContent:"space-between", alignItems:"center"}}>
                <span style={{fontSize:"0.82rem", color:"#2f5bff", fontWeight:500}}>{servicosSelecionados.length} serviço{servicosSelecionados.length>1?"s":""} selecionado{servicosSelecionados.length>1?"s":""}</span>
                <strong style={{color:"#2f5bff"}}>R$ {totalServicos.toFixed(2)}</strong>
              </div>
            )}
            <div style={{display:"flex", gap:"0.75rem"}}>
              <button style={{...s.btnSecondary, flex:1}} onClick={()=>setEtapa(1)}>← Voltar</button>
              <button style={{...s.btnPrimary, flex:2, marginTop:0}} onClick={()=>setEtapa(3)} disabled={servicosSelecionados.length===0}>Continuar →</button>
            </div>
          </div>
        )}

        {/* Etapa 3 — Horário */}
        {etapa === 3 && (
          <div style={s.card}>
            <div style={s.cardTitle}>Escolha o horário</div>
            <div style={s.cardSub}>Selecione a data e horário disponível.</div>
            {datasDisponiveis.length === 0 ? (
              <p style={{textAlign:"center", color:"#999", padding:"2rem 0"}}>Nenhum horário disponível.</p>
            ) : (
              <>
                <div style={{marginBottom:"1.25rem"}}>
                  <div style={{fontSize:"0.72rem", fontWeight:700, color:"#888", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:"0.625rem"}}>Data</div>
                  <div style={{display:"flex", gap:"0.5rem", flexWrap:"wrap"}}>
                    {datasDisponiveis.map(data => (
                      <button key={data} style={s.dateBtn(dataSelecionada===data)}
                        onClick={()=>{setDataSelecionada(data);setHorarioSelecionado(null);}}>
                        {new Date(data+"T00:00:00").toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"2-digit"})}
                      </button>
                    ))}
                  </div>
                </div>
                {dataSelecionada && (
                  <div style={{marginBottom:"1.25rem"}}>
                    <div style={{fontSize:"0.72rem", fontWeight:700, color:"#888", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:"0.625rem"}}>Horário</div>
                    <div style={{display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:"0.5rem"}}>
                      {horariosDoDia.map(h => (
                        <button key={h.id} style={s.timeBtn(horarioSelecionado?.id===h.id)} onClick={()=>setHorarioSelecionado(h)}>
                          {h.hora?.slice(0,5)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {horarioSelecionado && (
                  <div style={s.summary}>
                    <div style={{fontSize:"0.72rem", fontWeight:700, color:"#2f5bff", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:"0.5rem"}}>Resumo</div>
                    <div style={{...s.summaryRow}}><span style={{color:"#666"}}>Serviço{servicosSelecionados.length>1?"s":""}</span><strong style={{textAlign:"right",maxWidth:"60%",fontSize:"0.8rem"}}>{nomesServicos}</strong></div>
                    <div style={{...s.summaryRow}}><span style={{color:"#666"}}>Data</span><strong>{new Date(horarioSelecionado.data+"T00:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})} às {horarioSelecionado.hora?.slice(0,5)}</strong></div>
                    <div style={{...s.summaryRow, borderBottom:"none"}}><span style={{color:"#666"}}>Total</span><strong style={{color:"#2f5bff"}}>R$ {totalServicos.toFixed(2)}</strong></div>
                  </div>
                )}
              </>
            )}
            {erro && <div style={s.error}>{erro}</div>}
            <div style={{display:"flex", gap:"0.75rem"}}>
              <button style={{...s.btnSecondary, flex:1}} onClick={()=>setEtapa(2)}>← Voltar</button>
              <button style={{...s.btnPrimary, flex:2, marginTop:0}} onClick={handleConfirmar} disabled={saving||!horarioSelecionado}>
                {saving ? <span className="btn-loader"/> : "Confirmar ✓"}
              </button>
            </div>
          </div>
        )}

        {/* Etapa 4 — Sucesso */}
        {etapa === 4 && (
          <div style={{...s.card, textAlign:"center", padding:"2.5rem 1.5rem"}}>
            <div style={{width:72, height:72, borderRadius:"50%", background:"#f0f4ff", display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 1.25rem", fontSize:"2rem"}}>✅</div>
            <div style={{fontSize:"1.25rem", fontWeight:700, marginBottom:"0.5rem", letterSpacing:"-0.02em"}}>Solicitação enviada!</div>
            <p style={{color:"#666", fontSize:"0.85rem", lineHeight:1.7, marginBottom:"1.5rem"}}>
              Aguarde a confirmação de <strong>{empresa.nome}</strong>. Você receberá uma mensagem no WhatsApp quando confirmado.
            </p>
            <div style={{background:"#f8f8f8", borderRadius:12, padding:"1rem", textAlign:"left"}}>
              {[
                ["Nome", form.cliente_nome],
                ["Serviço(s)", nomesServicos],
                ["Horário", `${new Date(horarioSelecionado?.data+"T00:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})} às ${horarioSelecionado?.hora?.slice(0,5)}`],
                ["Total", `R$ ${totalServicos.toFixed(2)}`],
              ].map(([k,v]) => (
                <div key={k} style={{display:"flex", justifyContent:"space-between", padding:"0.4rem 0", borderBottom:"1px solid #eee", fontSize:"0.85rem"}}>
                  <span style={{color:"#888"}}>{k}</span>
                  <strong style={{textAlign:"right",maxWidth:"65%"}}>{v}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        <p style={{textAlign:"center", fontSize:"0.72rem", color:"#bbb", marginTop:"1.5rem", paddingBottom:"1.5rem"}}>
          Powered by <strong style={{color:"#2f5bff"}}>HUBLE</strong>
        </p>
      </div>
    </div>
  );
}

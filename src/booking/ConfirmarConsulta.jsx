import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { AlertCircle, XCircle, CheckCircle2, CalendarCheck } from "lucide-react";
import { supabase, chamarNotificacao } from "../lib/supabase";

// Selo de status: círculo tonal + ícone SVG (nunca emoji).
function StatusIcon({ icon, tone }) {
  const Icon = icon;
  return (
    <div style={{
      width: 56, height: 56, borderRadius: "50%",
      background: `var(--${tone}-bg)`, color: `var(--${tone})`,
      display: "flex", alignItems: "center", justifyContent: "center",
      margin: "0 auto 1rem",
    }}>
      <Icon size={26} strokeWidth={2.2} />
    </div>
  );
}

export default function ConfirmarConsulta() {
  const { token } = useParams();
  const [agendamento, setAgendamento] = useState(null);
  const [empresa, setEmpresa] = useState(null);
  const [etapa, setEtapa] = useState("carregando");
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadAgendamento(); }, [token]);

  async function loadAgendamento() {
    const { data: ag } = await supabase.from("agendamentos").select("*")
      .eq("token_confirmacao", token).single();
    if (!ag) { setEtapa("erro"); return; }
    if (ag.status === "confirmado") { setEtapa("ja_confirmado"); setAgendamento(ag); return; }
    if (ag.status === "cancelado") { setEtapa("cancelado"); return; }
    setAgendamento(ag);

    const { data: emp } = await supabase.from("empresas").select("*").eq("id", ag.empresa_id).single();
    setEmpresa(emp);
    setEtapa("confirmar");
  }

  async function handleConfirmar() {
    setLoading(true);
    await supabase.from("agendamentos").update({ status: "confirmado" }).eq("id", agendamento.id);

    if (agendamento.email_cliente) {
      await chamarNotificacao("agendamento_confirmado", agendamento, empresa?.email || "");
    }
    setEtapa("confirmado");
    setLoading(false);
  }

  return (
    <div style={{minHeight:"100vh",background:"var(--bg)",display:"flex",flexDirection:"column"}}>
      <div style={{background:"var(--bg2)",borderBottom:"1px solid var(--border)",padding:"1.125rem 2rem",display:"flex",alignItems:"center",gap:"0.75rem"}}>
        <div style={{width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center"}}>
          <img src="/logo.png" alt="HUBLE" style={{width:36,height:36,objectFit:"contain"}} />
        </div>
        <div style={{fontWeight:600,fontSize:"0.9rem",letterSpacing:"-0.01em"}}>HUBLE</div>
      </div>

      <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:"2rem 1rem"}}>
        <div style={{width:"100%",maxWidth:460}}>

          {etapa === "carregando" && (
            <div style={{textAlign:"center"}}><div className="loader"/></div>
          )}

          {etapa === "erro" && (
            <div className="panel" style={{textAlign:"center",padding:"2.5rem"}}>
              <StatusIcon icon={AlertCircle} tone="red" />
              <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.5rem"}}>Link inválido</h2>
              <p style={{color:"var(--text-muted)",fontSize:"0.85rem"}}>Este link de confirmação não é válido ou expirou.</p>
            </div>
          )}

          {etapa === "ja_confirmado" && (
            <div className="panel" style={{textAlign:"center",padding:"2.5rem"}}>
              <StatusIcon icon={CheckCircle2} tone="green" />
              <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.5rem"}}>Já confirmado!</h2>
              <p style={{color:"var(--text-muted)",fontSize:"0.85rem"}}>Este agendamento já foi confirmado anteriormente.</p>
            </div>
          )}

          {etapa === "cancelado" && (
            <div className="panel" style={{textAlign:"center",padding:"2.5rem"}}>
              <StatusIcon icon={XCircle} tone="red" />
              <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.5rem"}}>Agendamento cancelado</h2>
              <p style={{color:"var(--text-muted)",fontSize:"0.85rem"}}>Este agendamento foi cancelado e não pode ser confirmado.</p>
            </div>
          )}

          {etapa === "confirmar" && agendamento && (
            <div className="panel">
              <div style={{textAlign:"center",marginBottom:"1.5rem"}}>
                <StatusIcon icon={CalendarCheck} tone="blue" />
                <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.4rem",letterSpacing:"-0.02em"}}>Confirmar agendamento</h2>
                <p style={{color:"var(--text-muted)",fontSize:"0.85rem"}}>Clique em confirmar para aceitar este agendamento.</p>
              </div>

              <div style={{background:"var(--bg3)",borderRadius:"var(--radius-sm)",padding:"1rem",fontSize:"0.835rem",marginBottom:"1.5rem"}}>
                <div className="panel-row"><span>Cliente</span><strong>{agendamento.cliente_nome}</strong></div>
                <div className="panel-row"><span>Serviço</span><strong>{agendamento.servico}</strong></div>
                <div className="panel-row"><span>Data</span><strong>{new Date(agendamento.data_hora).toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"})}</strong></div>
                <div className="panel-row"><span>Horário</span><strong>{new Date(agendamento.data_hora).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</strong></div>
                <div className="panel-row" style={{border:"none"}}><span>Valor</span><strong>R$ {parseFloat(agendamento.valor||0).toFixed(2)}</strong></div>
              </div>

              <button className="btn-primary" style={{width:"100%"}} onClick={handleConfirmar} disabled={loading}>
                {loading ? <span className="btn-loader"/> : "✓ Confirmar agendamento"}
              </button>
            </div>
          )}

          {etapa === "confirmado" && (
            <div className="panel" style={{textAlign:"center",padding:"2.5rem"}}>
              <StatusIcon icon={CheckCircle2} tone="green" />
              <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.5rem",letterSpacing:"-0.02em"}}>Agendamento confirmado!</h2>
              <p style={{color:"var(--text-muted)",fontSize:"0.855rem",lineHeight:1.7}}>
                O cliente <strong style={{color:"var(--text)"}}>{agendamento?.cliente_nome}</strong> foi notificado por email.
              </p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

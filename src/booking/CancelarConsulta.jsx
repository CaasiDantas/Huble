import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { AlertCircle, Info, XCircle, CheckCircle2 } from "lucide-react";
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

export default function CancelarConsulta() {
  const { id } = useParams();
  const [agendamento, setAgendamento] = useState(null);
  const [empresa, setEmpresa] = useState(null);
  const [etapa, setEtapa] = useState("carregando"); // carregando | confirmar | cancelado | erro
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadAgendamento(); }, [id]);

  async function loadAgendamento() {
    const { data: ag } = await supabase.from("agendamentos").select("*").eq("id", id).single();
    if (!ag) { setEtapa("erro"); return; }
    if (ag.status === "cancelado") { setEtapa("ja_cancelado"); return; }
    setAgendamento(ag);

    const { data: emp } = await supabase.from("empresas").select("*").eq("id", ag.empresa_id).single();
    setEmpresa(emp);
    setEtapa("confirmar");
  }

  async function handleCancelar() {
    setLoading(true);

    // Libera o horário
    if (agendamento.horario_id) {
      await supabase.from("horarios").update({ ocupado: false }).eq("id", agendamento.horario_id);
    }

    // Atualiza status
    await supabase.from("agendamentos").update({ status: "cancelado" }).eq("id", agendamento.id);

    // Notifica empresa
    await chamarNotificacao("agendamento_cancelado", agendamento, empresa?.email || "");
    setEtapa("cancelado");
    setLoading(false);
  }

  if (etapa === "carregando") return (
    <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"var(--bg)"}}>
      <div className="loader"/>
    </div>
  );

  return (
    <div style={{minHeight:"100vh",background:"var(--bg)",display:"flex",flexDirection:"column"}}>
      <div style={{background:"var(--bg2)",borderBottom:"1px solid var(--border)",padding:"1.125rem 2rem",display:"flex",alignItems:"center",gap:"0.75rem"}}>
        <div style={{width:48,height:48,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
          <img src="/logo.png" alt="HUBLE" style={{width:48,height:48,objectFit:"contain"}} />
        </div>
        <div style={{fontWeight:600,fontSize:"0.9rem",letterSpacing:"-0.01em"}}>HUBLE</div>
      </div>

      <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:"2rem 1rem"}}>
        <div style={{width:"100%",maxWidth:460}}>

          {etapa === "erro" && (
            <div className="panel" style={{textAlign:"center",padding:"2.5rem"}}>
              <StatusIcon icon={AlertCircle} tone="red" />
              <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.5rem"}}>Agendamento não encontrado</h2>
              <p style={{color:"var(--text-muted)",fontSize:"0.85rem"}}>O link pode ter expirado ou o agendamento já foi removido.</p>
            </div>
          )}

          {etapa === "ja_cancelado" && (
            <div className="panel" style={{textAlign:"center",padding:"2.5rem"}}>
              <StatusIcon icon={Info} tone="blue" />
              <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.5rem"}}>Consulta já cancelada</h2>
              <p style={{color:"var(--text-muted)",fontSize:"0.85rem"}}>Esta consulta já foi cancelada anteriormente.</p>
            </div>
          )}

          {etapa === "confirmar" && agendamento && (
            <div className="panel">
              <div style={{textAlign:"center",marginBottom:"1.5rem"}}>
                <StatusIcon icon={XCircle} tone="red" />
                <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.4rem",letterSpacing:"-0.02em"}}>Cancelar consulta</h2>
                <p style={{color:"var(--text-muted)",fontSize:"0.85rem"}}>Tem certeza que deseja cancelar sua consulta?</p>
              </div>

              <div style={{background:"var(--bg3)",borderRadius:"var(--radius-sm)",padding:"1rem",fontSize:"0.835rem",marginBottom:"1.5rem"}}>
                <div className="panel-row"><span>Estabelecimento</span><strong>{empresa?.nome}</strong></div>
                <div className="panel-row"><span>Serviço</span><strong>{agendamento.servico}</strong></div>
                <div className="panel-row"><span>Data</span><strong>{new Date(agendamento.data_hora).toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"})}</strong></div>
                <div className="panel-row" style={{border:"none"}}><span>Horário</span><strong>{new Date(agendamento.data_hora).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</strong></div>
              </div>

              <div style={{display:"flex",gap:"0.75rem"}}>
                <a href="/" className="btn-secondary" style={{flex:1,textAlign:"center",textDecoration:"none",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  Voltar
                </a>
                <button onClick={handleCancelar} disabled={loading}
                  style={{flex:1,background:"var(--red)",color:"white",border:"none",borderRadius:"var(--radius-sm)",padding:"0.625rem 1.25rem",fontFamily:"var(--font-body)",fontSize:"0.875rem",fontWeight:500,cursor:"pointer"}}>
                  {loading ? <span className="btn-loader"/> : "Sim, cancelar consulta"}
                </button>
              </div>
            </div>
          )}

          {etapa === "cancelado" && (
            <div className="panel" style={{textAlign:"center",padding:"2.5rem"}}>
              <StatusIcon icon={CheckCircle2} tone="green" />
              <h2 style={{fontSize:"1.1rem",fontWeight:600,marginBottom:"0.5rem",letterSpacing:"-0.02em"}}>Consulta cancelada</h2>
              <p style={{color:"var(--text-muted)",fontSize:"0.855rem",lineHeight:1.7}}>
                Sua consulta foi cancelada com sucesso. O estabelecimento foi notificado e o horário foi liberado.
              </p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
import { useState, useEffect } from "react";
import { Building2 } from "lucide-react";
import { supabase } from "../../lib/supabase";

export default function Configuracoes({ empresaId }) {
  const [form, setForm] = useState({ nome:"", tipo:"", whatsapp:"", slug:"", logo_url:"" });
  const [saving, setSaving] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");

  useEffect(() => { loadEmpresa(); }, []);

  async function loadEmpresa() {
    const { data } = await supabase.from("empresas").select("*").eq("id", empresaId).single();
    if (data) setForm({
      nome: data.nome || "",
      tipo: data.tipo || "",
      whatsapp: data.whatsapp || "",
      slug: data.slug || "",
      logo_url: data.logo_url || "",
    });
    setLoading(false);
  }

  async function handleLogoUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    setLogoError("");

    if (file.size > 2 * 1024 * 1024) {
      setLogoError("A logo deve ter no máximo 2MB.");
      return;
    }

    const ext = file.name.split(".").pop().toLowerCase();
    if (!["png", "jpg", "jpeg", "svg", "webp"].includes(ext)) {
      setLogoError("Formato inválido. Use PNG, JPG, SVG ou WebP.");
      return;
    }

    setUploadingLogo(true);
    const path = `${empresaId}.${ext}`;

    const { error } = await supabase.storage
      .from("logos")
      .upload(path, file, { upsert: true });

    if (error) {
      setLogoError("Erro ao fazer upload. Tente novamente.");
      setUploadingLogo(false);
      return;
    }

    const { data } = supabase.storage.from("logos").getPublicUrl(path);

    // Força cache-bust pra atualizar preview imediatamente
    const urlComTimestamp = `${data.publicUrl}?t=${Date.now()}`;
    setForm(f => ({ ...f, logo_url: urlComTimestamp }));

    // Salva a URL limpa (sem timestamp) no banco
    await supabase.from("empresas").update({ logo_url: data.publicUrl }).eq("id", empresaId);

    setUploadingLogo(false);
  }

  async function handleRemoverLogo() {
    setForm(f => ({ ...f, logo_url: "" }));
    await supabase.from("empresas").update({ logo_url: null }).eq("id", empresaId);
  }

  async function handleSave() {
    setSaving(true);
    setSucesso(false);
    await supabase.from("empresas").update({
      nome: form.nome,
      whatsapp: form.whatsapp,
      logo_url: form.logo_url || null,
    }).eq("id", empresaId);
    setSucesso(true);
    setSaving(false);
    setTimeout(() => setSucesso(false), 3000);
  }

  function formatWhatsapp(v) {
    const nums = v.replace(/\D/g, "");
    if (nums.length <= 2) return nums;
    if (nums.length <= 7) return `(${nums.slice(0,2)}) ${nums.slice(2)}`;
    if (nums.length <= 11) return `(${nums.slice(0,2)}) ${nums.slice(2,7)}-${nums.slice(7)}`;
    return `(${nums.slice(0,2)}) ${nums.slice(2,7)}-${nums.slice(7,11)}`;
  }

  if (loading) return (
    <div className="dash-content">
      <div style={{textAlign:"center",padding:"3rem"}}><div className="loader"/></div>
    </div>
  );

  return (
    <div className="dash-content">
      <div className="panel" style={{maxWidth:560}}>
        <h3 className="panel-title" style={{marginBottom:"1.5rem"}}>Configurações da empresa</h3>

        {/* Logo */}
        <div className="field">
          <label>Logo da empresa</label>
          <div style={{display:"flex", alignItems:"center", gap:"1rem", marginBottom:"0.75rem"}}>
            {form.logo_url ? (
              <div style={{position:"relative", flexShrink:0}}>
                <img
                  src={form.logo_url}
                  alt="Logo"
                  style={{
                    width:80, height:80, objectFit:"contain",
                    borderRadius:"var(--radius-sm)",
                    border:"1px solid var(--border)",
                    background:"var(--bg3)",
                    display:"block",
                  }}
                />
                <button
                  onClick={handleRemoverLogo}
                  title="Remover logo"
                  style={{
                    position:"absolute", top:-8, right:-8,
                    width:22, height:22, borderRadius:"50%",
                    background:"var(--red)", color:"white",
                    border:"none", cursor:"pointer",
                    fontSize:"0.7rem", display:"flex",
                    alignItems:"center", justifyContent:"center",
                    lineHeight:1,
                  }}
                >✕</button>
              </div>
            ) : (
              <div style={{
                width:80, height:80, borderRadius:"var(--radius-sm)",
                border:"1.5px dashed var(--border)",
                background:"var(--bg3)",
                display:"flex", alignItems:"center", justifyContent:"center",
                color:"var(--text-faint)", flexShrink:0,
              }}>
                <Building2 size={30} strokeWidth={1.6} />
              </div>
            )}
            <div style={{flex:1}}>
              <label
                htmlFor="logo-upload"
                style={{
                  display:"inline-flex", alignItems:"center", gap:"0.4rem",
                  padding:"0.5rem 0.875rem",
                  border:"1px solid var(--border)",
                  borderRadius:"var(--radius-sm)",
                  fontSize:"0.835rem", fontWeight:500,
                  cursor: uploadingLogo ? "not-allowed" : "pointer",
                  background:"var(--bg2)",
                  color:"var(--text)",
                  opacity: uploadingLogo ? 0.6 : 1,
                  transition:"opacity 0.15s",
                }}
              >
                {uploadingLogo ? (
                  <><span className="btn-loader" style={{width:14,height:14}}/> Enviando...</>
                ) : (
                  <>{form.logo_url ? "Trocar logo" : "Escolher logo"}</>
                )}
              </label>
              <input
                id="logo-upload"
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={handleLogoUpload}
                disabled={uploadingLogo}
                style={{display:"none"}}
              />
            </div>
          </div>
          {logoError && (
            <span style={{fontSize:"0.75rem", color:"var(--red)"}}>{logoError}</span>
          )}
          <span style={{fontSize:"0.75rem", color:"var(--text-muted)"}}>
            PNG, JPG, SVG ou WebP. Máx 2MB. Aparece na página pública de agendamento.
          </span>
        </div>

        <div className="field">
          <label>Nome da empresa</label>
          <input value={form.nome} onChange={e=>setForm({...form,nome:e.target.value})} placeholder="Nome da empresa" />
        </div>

        <div className="field">
          <label>Segmento</label>
          <input value={form.tipo} disabled style={{opacity:0.6,cursor:"not-allowed"}} />
          <span style={{fontSize:"0.75rem",color:"var(--text-muted)"}}>O segmento não pode ser alterado.</span>
        </div>

        <div className="field">
          <label>Slug (link público)</label>
          <div style={{display:"flex",alignItems:"center",gap:"0.5rem"}}>
            <span style={{fontSize:"0.835rem",color:"var(--text-muted)",whiteSpace:"nowrap"}}>
              {window.location.origin}/agendar/
            </span>
            <input value={form.slug} disabled style={{opacity:0.6,cursor:"not-allowed",flex:1}} />
          </div>
          <span style={{fontSize:"0.75rem",color:"var(--text-muted)"}}>O slug não pode ser alterado.</span>
        </div>

        <div className="field">
          <label>WhatsApp da empresa</label>
          <input
            value={form.whatsapp}
            onChange={e=>setForm({...form,whatsapp:formatWhatsapp(e.target.value)})}
            placeholder="(11) 99999-9999"
            maxLength={15}
          />
          <span style={{fontSize:"0.75rem",color:"var(--text-muted)"}}>
            Usado para receber notificações de agendamento via WhatsApp.
          </span>
        </div>

        {sucesso && (
          <div style={{
            background:"var(--green-bg)", border:"1px solid #a7f3d0",
            color:"var(--green)", borderRadius:"var(--radius-sm)",
            padding:"0.65rem 0.875rem", fontSize:"0.835rem", marginBottom:"0.5rem",
          }}>
            ✓ Configurações salvas com sucesso!
          </div>
        )}

        <button className="btn-primary" onClick={handleSave} disabled={saving || uploadingLogo} style={{marginTop:"0.5rem"}}>
          {saving ? <span className="btn-loader"/> : "Salvar alterações"}
        </button>
      </div>
    </div>
  );
}

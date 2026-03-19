import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Auth() {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", nome: "", tipo: "clinica" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
    if (error) setError("Email ou senha inválidos.");
    setLoading(false);
  }

  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    if (!form.nome.trim()) { setError("Informe o nome da empresa."); setLoading(false); return; }
    const { data, error: authError } = await supabase.auth.signUp({ email: form.email, password: form.password });
    if (authError) { setError(authError.message); setLoading(false); return; }
    if (data.user) {
      const tipoFinal = form.tipo === "outro" ? (form.tipoCustom || "outro") : form.tipo;
      const { error: dbError } = await supabase.from("empresas").insert({ nome: form.nome, tipo: tipoFinal, user_id: data.user.id });
      if (dbError) setError("Conta criada, mas erro ao salvar empresa.");
      else setSuccess("Conta criada com sucesso! Faça login para continuar.");
    }
    setLoading(false);
  }

  return (
    <div className="auth-root">
      {/* Painel esquerdo */}
      <div className="auth-left">
        <div className="auth-left-top">
          <div className="auth-left-logo" style={{background:"none",border:"none"}}>
            <img src="/logo.png" alt="HUBLE" style={{width:36,height:36,objectFit:"contain",filter:"brightness(0) invert(1)"}} />
          </div>
          <span className="auth-left-name">HUBLE</span>
        </div>
        <div className="auth-left-center">
          <h2 className="auth-left-headline">
            Gestão simples<br />
            <em>para quem faz</em><br />
            acontecer.
          </h2>
          <p className="auth-left-desc">
            Controle de estoque, agenda de clientes e relatórios financeiros — tudo em um só lugar, para clínicas, petshops e pequenos negócios.
          </p>
        </div>
        <div className="auth-left-bottom">
          <div className="auth-left-stats">
            <div>
              <div className="auth-stat-num">100%</div>
              <div className="auth-stat-label">Online</div>
            </div>
            <div>
              <div className="auth-stat-num">24h</div>
              <div className="auth-stat-label">Disponível</div>
            </div>
          </div>
        </div>
      </div>

      {/* Painel direito */}
      <div className="auth-right">
        <div className="auth-form-wrap">
          <h1 className="auth-form-title">
            {mode === "login" ? "Boas-vindas de volta" : "Criar sua conta"}
          </h1>
          <p className="auth-form-sub">
            {mode === "login" ? "Entre com seu email e senha para continuar." : "Preencha os dados da sua empresa para começar."}
          </p>

          <div className="auth-tabs">
            <button className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => { setMode("login"); setError(""); setSuccess(""); }}>Entrar</button>
            <button className={`auth-tab ${mode === "register" ? "active" : ""}`}
              onClick={() => { setMode("register"); setError(""); setSuccess(""); }}>Criar conta</button>
          </div>

          {error && <div className="auth-error">{error}</div>}
          {success && <div className="auth-success">{success}</div>}

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="auth-form">
              <div className="field">
                <label>Email</label>
                <input name="email" type="email" placeholder="seu@email.com" value={form.email} onChange={handleChange} required />
              </div>
              <div className="field">
                <label>Senha</label>
                <input name="password" type="password" placeholder="••••••••" value={form.password} onChange={handleChange} required />
              </div>
              <button type="submit" className="btn-primary" disabled={loading} style={{marginTop:"0.25rem"}}>
                {loading ? <span className="btn-loader" /> : "Entrar"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="auth-form">
              <div className="field">
                <label>Nome da empresa</label>
                <input name="nome" type="text" placeholder="Ex: Clínica Vida" value={form.nome} onChange={handleChange} required />
              </div>
              <div className="field">
                <label>Tipo de negócio</label>
                <select name="tipo" value={form.tipo} onChange={handleChange} style={{background:"#ffffff",color:"#1a1a18",borderColor:"#e4e4e0"}}>
                  <option value="clinica">Clínica</option>
                  <option value="petshop">Petshop</option>
                  <option value="salao">Salão de beleza</option>
                  <option value="farmacia">Farmácia</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
              {form.tipo === "outro" && (
                <div className="field">
                  <label>Qual tipo de negócio?</label>
                  <input name="tipoCustom" type="text" placeholder="Ex: Barbearia, Consultório..." 
                    value={form.tipoCustom || ""} onChange={handleChange} required />
                </div>
              )}
              <div className="field">
                <label>Email</label>
                <input name="email" type="email" placeholder="seu@email.com" value={form.email} onChange={handleChange} required />
              </div>
              <div className="field">
                <label>Senha</label>
                <input name="password" type="password" placeholder="mínimo 6 caracteres" value={form.password} onChange={handleChange} required minLength={6} />
              </div>
              <button type="submit" className="btn-primary" disabled={loading} style={{marginTop:"0.25rem"}}>
                {loading ? <span className="btn-loader" /> : "Criar conta"}
              </button>
            </form>
          )}

          <p className="auth-footer-link">© 2025 HUBLE · Todos os direitos reservados</p>
        </div>
      </div>
    </div>
  );
}
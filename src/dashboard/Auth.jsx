import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import { supabase } from "../lib/supabase";

export default function Auth({ initialMode = "login" }) {
  const [mode, setMode] = useState(initialMode);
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
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={14} /> Voltar ao site
          </Link>
        </div>
        <div className="auth-left-center">
          <div className="auth-left-brand">
            <img src="/logo.png" alt="HUBLE" />
            <span>HUBLE</span>
          </div>
          <h2 className="auth-left-headline">
            Gestão simples<br />
            <em>para quem faz</em><br />
            acontecer.
          </h2>
          <p className="auth-left-desc">
            Agenda, estoque, vendas e relatórios — tudo em um só lugar, para clínicas,
            petshops, salões e pequenos negócios.
          </p>
          <ul className="auth-left-list">
            <li><Check size={14} /> Grátis durante o lançamento</li>
            <li><Check size={14} /> Link de agendamento online</li>
            <li><Check size={14} /> Pronto para usar em 1 minuto</li>
          </ul>
        </div>
        <div className="auth-left-bottom">
          <p className="auth-left-foot">© {new Date().getFullYear()} Huble · Todos os direitos reservados</p>
        </div>
      </div>

      {/* Painel direito */}
      <div className="auth-right">
        <div className="auth-form-wrap">
          <Link to="/" className="auth-back-link mobile-only">
            <ArrowLeft size={14} /> Voltar ao site
          </Link>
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
                <select name="tipo" value={form.tipo} onChange={handleChange}>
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

          <p className="auth-footer-link">
            {mode === "login"
              ? <>Ainda não tem conta? <button className="auth-switch" onClick={() => { setMode("register"); setError(""); setSuccess(""); }}>Criar conta</button></>
              : <>Já tem conta? <button className="auth-switch" onClick={() => { setMode("login"); setError(""); setSuccess(""); }}>Entrar</button></>}
          </p>
        </div>
      </div>
    </div>
  );
}

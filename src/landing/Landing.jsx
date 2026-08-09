import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Calendar, Package, ShoppingCart, BarChart3, Bell,
  Link2, Check, ArrowRight, Menu, X, Sparkles,
  Stethoscope, PawPrint, Scissors, Pill, Store, ChevronDown,
} from "lucide-react";
import { useAnimacao, revelar, parallax, gsap } from "../lib/motion";
import "./landing.css";

const FEATURES = [
  {
    icon: <Calendar size={20} />,
    title: "Agenda inteligente",
    desc: "Visualize todos os agendamentos do dia, confirme ou recuse solicitações e nunca mais perca um horário.",
  },
  {
    icon: <Link2 size={20} />,
    title: "Link de agendamento online",
    desc: "Seus clientes agendam sozinhos pelo seu link exclusivo, a qualquer hora — sem ligações nem mensagens.",
  },
  {
    icon: <Package size={20} />,
    title: "Controle de estoque",
    desc: "Cadastre produtos, acompanhe quantidades e saiba o valor total do seu estoque em tempo real.",
  },
  {
    icon: <ShoppingCart size={20} />,
    title: "Registro de vendas",
    desc: "Lance vendas em segundos, com baixa automática no estoque e histórico completo por forma de pagamento.",
  },
  {
    icon: <BarChart3 size={20} />,
    title: "Relatórios e gráficos",
    desc: "Receita por mês, serviços mais procurados e dias mais movimentados — decisões com base em dados.",
  },
  {
    icon: <Bell size={20} />,
    title: "Notificações em tempo real",
    desc: "Receba um aviso na hora em que um cliente solicita um agendamento, direto no navegador.",
  },
];

const SEGMENTS = [
  { icon: <Stethoscope size={16} />, label: "Clínicas" },
  { icon: <PawPrint size={16} />, label: "Petshops" },
  { icon: <Scissors size={16} />, label: "Salões e barbearias" },
  { icon: <Pill size={16} />, label: "Farmácias" },
  { icon: <Store size={16} />, label: "Pequenos negócios" },
];

const STEPS = [
  {
    num: "01",
    title: "Crie sua conta",
    desc: "Informe o nome do seu negócio, email e senha. Leva menos de um minuto e não pedimos cartão.",
  },
  {
    num: "02",
    title: "Configure serviços e horários",
    desc: "Cadastre o que você oferece, defina seus horários de atendimento e personalize sua página.",
  },
  {
    num: "03",
    title: "Compartilhe seu link",
    desc: "Envie seu link de agendamento no WhatsApp e nas redes sociais. Os clientes agendam sozinhos.",
  },
];

const FAQS = [
  {
    q: "O Huble é gratuito?",
    a: "Durante o período de lançamento, sim — você cria sua conta e usa todos os recursos sem pagar nada e sem cartão de crédito. Futuramente o Huble terá planos pagos, e quem já estiver usando será avisado com antecedência.",
  },
  {
    q: "Para que tipo de negócio o Huble serve?",
    a: "Clínicas, consultórios, petshops, salões de beleza, barbearias, farmácias e qualquer pequeno negócio que precise organizar agenda, estoque e vendas em um só lugar.",
  },
  {
    q: "Meus clientes precisam baixar algum aplicativo?",
    a: "Não. Eles acessam seu link de agendamento direto pelo navegador do celular, escolhem o serviço e o horário, e pronto. Você recebe a solicitação na hora.",
  },
  {
    q: "Funciona no celular?",
    a: "Sim. O painel foi feito para funcionar bem tanto no computador quanto no celular, com navegação adaptada para telas menores.",
  },
  {
    q: "Meus dados estão seguros?",
    a: "Sim. Seus dados ficam armazenados com criptografia em infraestrutura profissional na nuvem, e cada empresa só tem acesso às próprias informações.",
  },
];

function HeroMockup() {
  return (
    <div className="lp-mockup" aria-hidden="true">
      <div className="lp-mockup-topbar">
        <span className="lp-mockup-dot" />
        <span className="lp-mockup-dot" />
        <span className="lp-mockup-dot" />
        <span className="lp-mockup-url">huble.app</span>
      </div>
      <div className="lp-mockup-body">
        <div className="lp-mockup-sidebar">
          <div className="lp-mockup-logo" />
          <div className="lp-mockup-navitem active" />
          <div className="lp-mockup-navitem" />
          <div className="lp-mockup-navitem" />
          <div className="lp-mockup-navitem" />
          <div className="lp-mockup-navitem" />
        </div>
        <div className="lp-mockup-main">
          <div className="lp-mockup-next">
            <div>
              <div className="lp-mockup-next-label" />
              <div className="lp-mockup-next-name" />
            </div>
            <div className="lp-mockup-next-time">14:30</div>
          </div>
          <div className="lp-mockup-stats">
            <div className="lp-mockup-stat">
              <span className="lp-mockup-stat-label" />
              <span className="lp-mockup-stat-value">128</span>
            </div>
            <div className="lp-mockup-stat">
              <span className="lp-mockup-stat-label" />
              <span className="lp-mockup-stat-value">R$ 4.2k</span>
            </div>
            <div className="lp-mockup-stat">
              <span className="lp-mockup-stat-label" />
              <span className="lp-mockup-stat-value">9</span>
            </div>
          </div>
          <div className="lp-mockup-chart">
            {[34, 58, 42, 70, 52, 86, 64, 92, 76, 100, 84, 68].map((h, i) => (
              <span key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.title = "Huble — Gestão completa para o seu negócio";
  }, []);

  const escopo = useAnimacao(() => {
    // O GSAP assume o transform do mockup (ver landing.css).
    gsap.set(".lp-mockup", { transformPerspective: 1600, rotationX: 4 });

    // Abertura: cascata curta, cada elemento entrando antes do anterior terminar.
    gsap.timeline({ defaults: { ease: "power2.out" } })
      .from(".lp-hero-badge", { opacity: 0, y: 14, duration: 0.45 })
      .from(".lp-hero-title", { opacity: 0, y: 18, duration: 0.5 }, "-=0.30")
      .from(".lp-hero-sub", { opacity: 0, y: 14, duration: 0.45 }, "-=0.34")
      .from(".lp-hero-ctas > *", { opacity: 0, y: 12, duration: 0.4, stagger: 0.08 }, "-=0.30")
      .from(".lp-hero-checks span", { opacity: 0, y: 10, duration: 0.35, stagger: 0.06 }, "-=0.28")
      .from(".lp-mockup", { opacity: 0, y: 44, rotationX: 10, duration: 0.75, ease: "power3.out" }, "-=0.35");

    // Parallax só no mockup — camada decorativa, nunca em texto.
    parallax(".lp-mockup", -6);

    revelar(".lp-segments-label");
    revelar(".lp-segment", { trigger: ".lp-segments-list", stagger: 0.05 });
    gsap.utils.toArray(".lp-section-head").forEach(el => revelar(el));
    revelar(".lp-feature-card", { trigger: ".lp-features-grid", stagger: 0.08, y: 16 });
    revelar(".lp-step", { trigger: ".lp-steps", stagger: 0.1, y: 16 });
    revelar(".lp-free-card", { y: 20 });
    revelar(".lp-faq-item", { trigger: ".lp-faq-list", stagger: 0.06 });
    revelar([".lp-cta h2", ".lp-cta p", ".lp-cta .lp-btn-primary"], { trigger: ".lp-cta", stagger: 0.08 });
  }, []);

  return (
    <div className="lp-root" ref={escopo}>
      {/* ===== NAVBAR ===== */}
      <header className={`lp-nav ${scrolled ? "scrolled" : ""}`}>
        <div className="lp-container lp-nav-inner">
          <a href="#" className="lp-brand">
            <img src="/logo.png" alt="" className="lp-brand-logo" />
            <span>HUBLE</span>
          </a>
          <nav className="lp-nav-links">
            <a href="#recursos">Recursos</a>
            <a href="#como-funciona">Como funciona</a>
            <a href="#gratuito">Preço</a>
            <a href="#faq">Perguntas</a>
          </nav>
          <div className="lp-nav-actions">
            <Link to="/entrar" className="lp-btn-ghost">Entrar</Link>
            <Link to="/criar-conta" className="lp-btn-primary">
              Criar conta <ArrowRight size={15} />
            </Link>
          </div>
          <button className="lp-menu-btn" onClick={() => setMenuOpen(o => !o)} aria-label="Menu">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {menuOpen && (
          <div className="lp-mobile-menu">
            <a href="#recursos" onClick={() => setMenuOpen(false)}>Recursos</a>
            <a href="#como-funciona" onClick={() => setMenuOpen(false)}>Como funciona</a>
            <a href="#gratuito" onClick={() => setMenuOpen(false)}>Preço</a>
            <a href="#faq" onClick={() => setMenuOpen(false)}>Perguntas</a>
            <div className="lp-mobile-menu-actions">
              <Link to="/entrar" className="lp-btn-ghost">Entrar</Link>
              <Link to="/criar-conta" className="lp-btn-primary">Criar conta</Link>
            </div>
          </div>
        )}
      </header>

      {/* ===== HERO ===== */}
      <section className="lp-hero">
        <div className="lp-container">
          <div className="lp-hero-badge">
            <Sparkles size={13} />
            Acesso gratuito durante o lançamento
          </div>
          <h1 className="lp-hero-title">
            A gestão do seu negócio,<br />
            <span>simples e em um só lugar.</span>
          </h1>
          <p className="lp-hero-sub">
            Agenda com link de agendamento online, controle de estoque, registro de vendas
            e relatórios — tudo o que clínicas, petshops, salões e pequenos negócios
            precisam para se organizar e crescer.
          </p>
          <div className="lp-hero-ctas">
            <Link to="/criar-conta" className="lp-btn-primary lp-btn-lg">
              Criar minha conta <ArrowRight size={16} />
            </Link>
            <a href="#recursos" className="lp-btn-secondary lp-btn-lg">Conhecer recursos</a>
          </div>
          <div className="lp-hero-checks">
            <span><Check size={14} /> Pronto em 1 minuto</span>
            <span><Check size={14} /> Sem cartão de crédito</span>
            <span><Check size={14} /> Funciona no celular</span>
          </div>
          <HeroMockup />
        </div>
      </section>

      {/* ===== SEGMENTS ===== */}
      <section className="lp-segments">
        <div className="lp-container">
          <p className="lp-segments-label">Feito para quem atende todos os dias</p>
          <div className="lp-segments-list">
            {SEGMENTS.map(s => (
              <span key={s.label} className="lp-segment">{s.icon} {s.label}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FEATURES ===== */}
      <section className="lp-section" id="recursos">
        <div className="lp-container">
          <div className="lp-section-head">
            <span className="lp-eyebrow">Recursos</span>
            <h2 className="lp-section-title">Tudo o que você precisa.<br />Nada do que você não usa.</h2>
            <p className="lp-section-sub">
              Sem telas complicadas nem funções que ninguém entende. O Huble reúne o
              essencial da gestão do dia a dia, do jeito mais direto possível.
            </p>
          </div>
          <div className="lp-features-grid">
            {FEATURES.map(f => (
              <div key={f.title} className="lp-feature-card">
                <div className="lp-feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section className="lp-section lp-section-alt" id="como-funciona">
        <div className="lp-container">
          <div className="lp-section-head">
            <span className="lp-eyebrow">Como funciona</span>
            <h2 className="lp-section-title">Do cadastro ao primeiro<br />agendamento em minutos.</h2>
          </div>
          <div className="lp-steps">
            {STEPS.map(s => (
              <div key={s.num} className="lp-step">
                <span className="lp-step-num">{s.num}</span>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FREE / PRICING ===== */}
      <section className="lp-section" id="gratuito">
        <div className="lp-container">
          <div className="lp-free-card">
            <div className="lp-free-left">
              <span className="lp-eyebrow light">Preço</span>
              <h2>Grátis durante<br />o lançamento.</h2>
              <p>
                Estamos em período de lançamento: crie sua conta agora e use todos os
                recursos sem pagar nada. Em breve o Huble terá planos pagos — quem
                entrar agora aproveita tudo desde já e será avisado com antecedência.
              </p>
              <Link to="/criar-conta" className="lp-btn-white">
                Criar minha conta <ArrowRight size={16} />
              </Link>
            </div>
            <div className="lp-free-right">
              <div className="lp-price">
                <span className="lp-price-currency">R$</span>
                <span className="lp-price-value">0</span>
                <span className="lp-price-period">durante o lançamento</span>
              </div>
              <ul className="lp-free-list">
                <li><Check size={15} /> Agenda e link de agendamento online</li>
                <li><Check size={15} /> Estoque e vendas ilimitados</li>
                <li><Check size={15} /> Relatórios e gráficos completos</li>
                <li><Check size={15} /> Notificações em tempo real</li>
                <li><Check size={15} /> Tema claro e escuro</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="lp-section lp-section-alt" id="faq">
        <div className="lp-container lp-faq-container">
          <div className="lp-section-head">
            <span className="lp-eyebrow">Perguntas frequentes</span>
            <h2 className="lp-section-title">Ficou alguma dúvida?</h2>
          </div>
          <div className="lp-faq-list">
            {FAQS.map(f => (
              <details key={f.q} className="lp-faq-item">
                <summary>
                  {f.q}
                  <ChevronDown size={17} className="lp-faq-chevron" />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FINAL CTA ===== */}
      <section className="lp-cta">
        <div className="lp-container">
          <h2>Comece a organizar seu negócio hoje.</h2>
          <p>Crie sua conta e tenha agenda, estoque e vendas sob controle ainda hoje — grátis durante o lançamento.</p>
          <Link to="/criar-conta" className="lp-btn-primary lp-btn-lg">
            Começar agora <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div className="lp-footer-brand">
            <img src="/logo.png" alt="" className="lp-brand-logo" />
            <span>HUBLE</span>
          </div>
          <nav className="lp-footer-links">
            <a href="#recursos">Recursos</a>
            <a href="#como-funciona">Como funciona</a>
            <a href="#gratuito">Preço</a>
            <a href="#faq">Perguntas</a>
            <Link to="/entrar">Entrar</Link>
          </nav>
          <p className="lp-footer-copy">© {new Date().getFullYear()} Huble. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}

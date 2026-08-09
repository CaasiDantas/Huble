import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "./lib/supabase";

// Cada grupo vira um chunk próprio: quem abre a landing não baixa o Dashboard,
// e quem agenda pelo link público não baixa nada do painel.
const Landing = lazy(() => import("./landing/Landing"));

const AgendarPublico = lazy(() => import("./booking/AgendarPublico"));
const CancelarConsulta = lazy(() => import("./booking/CancelarConsulta"));
const ConfirmarConsulta = lazy(() => import("./booking/ConfirmarConsulta"));

const Auth = lazy(() => import("./dashboard/Auth"));
const Dashboard = lazy(() => import("./dashboard/Dashboard"));
const AdminPanel = lazy(() => import("./dashboard/AdminPanel"));

const ADMIN_EMAIL = "admin@huble.com";

function Carregando() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)" }}>
      <div className="loader" />
    </div>
  );
}

export default function AppRoutes() {
  const [session, setSession] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) checkRole(session.user.email);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) checkRole(session.user.email);
      else setUserRole(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  function checkRole(email) {
    if (email === ADMIN_EMAIL) setUserRole("admin");
    else setUserRole("cliente");
  }

  if (loading) return <Carregando />;

  const appHome =
    userRole === "admin" ? <AdminPanel session={session} /> :
    <Dashboard session={session} />;

  return (
    <Suspense fallback={<Carregando />}>
      <Routes>
        <Route path="/agendar/:slug" element={<AgendarPublico />} />
        <Route path="/cancelar/:id" element={<CancelarConsulta />} />
        <Route path="/confirmar/:token" element={<ConfirmarConsulta />} />
        <Route path="/entrar" element={!session ? <Auth initialMode="login" /> : <Navigate to="/" replace />} />
        <Route path="/criar-conta" element={!session ? <Auth initialMode="register" /> : <Navigate to="/" replace />} />
        <Route path="*" element={!session ? <Landing /> : appHome} />
      </Routes>
    </Suspense>
  );
}

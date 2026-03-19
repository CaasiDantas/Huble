import { useState, useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { supabase } from "./lib/supabase";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import AdminPanel from "./pages/AdminPanel";
import AgendarPublico from "./pages/AgendarPublico";
import CancelarConsulta from "./pages/CancelarConsulta";
import ConfirmarConsulta from "./pages/ConfirmarConsulta";

const ADMIN_EMAIL = "admin@huble.com";

export default function App() {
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

  if (loading) return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"var(--bg)" }}>
      <div className="loader" />
    </div>
  );

  return (
    <Routes>
      <Route path="/agendar/:slug" element={<AgendarPublico />} />
      <Route path="/cancelar/:id" element={<CancelarConsulta />} />
      <Route path="/confirmar/:token" element={<ConfirmarConsulta />} />
      <Route path="*" element={
        !session ? <Auth /> :
        userRole === "admin" ? <AdminPanel session={session} /> :
        <Dashboard session={session} />
      } />
    </Routes>
  );
}

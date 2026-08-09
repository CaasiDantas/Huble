import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  // x-application-name vem do global.headers do cliente (src/lib/supabase.js).
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-application-name",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    const pedidos = req.headers.get("access-control-request-headers");
    return new Response("ok", {
      headers: pedidos
        ? { ...corsHeaders, "Access-Control-Allow-Headers": pedidos }
        : corsHeaders,
    });
  }

  try {
    const { agendamento_id, acao } = await req.json();
    if (!agendamento_id || !["confirmar","cancelar"].includes(acao)) {
      return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), { status: 400 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const novoStatus = acao === "confirmar" ? "confirmado" : "cancelado";

    const { data: ag } = await supabase.from("agendamentos")
      .update({ status: novoStatus })
      .eq("id", agendamento_id)
      .select("*")
      .single();

    // Notifica cliente por email
    if (ag?.email_cliente) {
      const tipo = acao === "confirmar" ? "agendamento_confirmado" : "agendamento_cancelado_empresa";
      const { data: emp } = await supabase.from("empresas").select("email").eq("id", ag.empresa_id).single();
      await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/resend-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // resend-email roda com verify_jwt = true; sem este header a chamada
          // interna volta 401.
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({ tipo, agendamento: ag, emailEmpresa: emp?.email }),
      });
    }

    return new Response(JSON.stringify({ ok: true, status: novoStatus, agendamento: ag }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500 });
  }
});
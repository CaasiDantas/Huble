import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  "https://tkcfqwttfhiscxepgfzq.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY2Zxd3R0Zmhpc2N4ZXBnZnpxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI3NDgzMTUsImV4cCI6MjA4ODMyNDMxNX0.Z3yfEFyUb7VWZmWoIYvxahCaRzPOSExgSWkLqYmOINQ",
  {
    realtime: {
      params: {
        eventsPerSecond: -1, 
      },
    },
    global: {
      headers: {
        "x-application-name": "huble",
      },
    },
  }
);

export async function chamarNotificacao(tipo, agendamento, emailEmpresa) {
  try {
    await supabase.functions.invoke("resend-email", {
      body: { tipo, agendamento, emailEmpresa },
    });
  } catch (e) {
    console.error("Erro ao enviar notificação:", e);
  }
}

export async function chamarWPP(agendamentoId, acao, formaPagamento = null) {
  try {
    await supabase.functions.invoke("webhook-whatsapp", {
      body: { agendamento_id: agendamentoId, acao, forma_pagamento: formaPagamento },
    });
  } catch (e) {
    console.error("Erro ao enviar WPP:", e);
  }
}
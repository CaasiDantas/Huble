// Envio de notificações por email via Resend (plano free: 3.000 emails/mês).
//
// Secrets necessários (Project Settings → Edge Functions → Secrets):
//   RESEND_API_KEY  re_xxxxxxxx
//   APP_URL         https://seu-app.vercel.app   (sem barra no fim)
//   FROM_EMAIL      HUBLE <noreply@idsolution.dev.br>   (domínio verificado)
//
// Diferença crítica para a versão anterior: aqui a resposta do Resend É
// verificada. Se o envio falhar, a function retorna 502 com o corpo do erro em
// vez de devolver {"ok":true} e perder o email em silêncio.
//
// Tipos aceitos:
//   novo_agendamento              → avisa a EMPRESA, com link de confirmação
//   agendamento_confirmado        → avisa o CLIENTE, com link de cancelamento
//   agendamento_cancelado_empresa → avisa o CLIENTE que a empresa cancelou
//   agendamento_cancelado         → avisa a EMPRESA que o cliente cancelou

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  // x-application-name vem do global.headers do cliente em src/lib/supabase.js.
  // Se faltar aqui, o navegador bloqueia a chamada no preflight e a function
  // nunca chega a ser executada.
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-application-name",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Ecoa os headers que o navegador pediu, para não quebrar de novo caso algum
// header custom seja adicionado ao cliente no futuro.
function preflight(req: Request) {
  const pedidos = req.headers.get("access-control-request-headers");
  return new Response("ok", {
    headers: pedidos
      ? { ...corsHeaders, "Access-Control-Allow-Headers": pedidos }
      : corsHeaders,
  });
}

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const APP_URL = (Deno.env.get("APP_URL") ?? "").replace(/\/+$/, "");
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "HUBLE <noreply@idsolution.dev.br>";

// data_hora chega como "2026-08-08T14:00:00" (sem fuso). Formata sem deixar o
// Deno converter para UTC.
function formatarDataHora(valor?: string) {
  if (!valor) return "—";
  const [dataParte, horaParte = ""] = valor.split("T");
  const [ano, mes, dia] = dataParte.split("-");
  const hora = horaParte.slice(0, 5);
  if (!ano || !mes || !dia) return valor;
  return hora ? `${dia}/${mes}/${ano} às ${hora}` : `${dia}/${mes}/${ano}`;
}

function formatarValor(valor?: number | string) {
  const n = parseFloat(String(valor ?? 0)) || 0;
  return `R$ ${n.toFixed(2).replace(".", ",")}`;
}

function escapar(texto?: string | null) {
  return String(texto ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

type Agendamento = {
  id?: string;
  cliente_nome?: string;
  telefone?: string;
  email_cliente?: string;
  servico?: string;
  observacoes?: string;
  data_hora?: string;
  valor?: number | string;
  forma_pagamento?: string;
  token_confirmacao?: string;
};

function layout(opts: {
  titulo: string;
  subtitulo: string;
  linhas: Array<[string, string]>;
  cta?: { texto: string; url: string; cor: string };
  rodape?: string;
}) {
  const linhas = opts.linhas
    .map(
      ([k, v]) => `
        <tr>
          <td style="padding:9px 0;color:#8a8a8a;font-size:13px;">${escapar(k)}</td>
          <td style="padding:9px 0;color:#1a1a1a;font-size:13px;font-weight:600;text-align:right;">${escapar(v)}</td>
        </tr>`,
    )
    .join("");

  const cta = opts.cta
    ? `<tr><td style="padding:22px 0 4px;">
         <a href="${opts.cta.url}"
            style="display:block;background:${opts.cta.cor};color:#ffffff;text-decoration:none;
                   padding:14px 24px;border-radius:12px;font-size:15px;font-weight:700;
                   text-align:center;font-family:-apple-system,Segoe UI,sans-serif;">
           ${escapar(opts.cta.texto)}
         </a>
       </td></tr>`
    : "";

  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:24px 12px;background:#f5f5f4;
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="max-width:480px;background:#ffffff;border-radius:18px;
                    border:1px solid #e8e8e5;overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#2f5bff 0%,#1a3fcc 100%);padding:22px 26px;">
            <div style="color:#ffffff;font-size:17px;font-weight:800;letter-spacing:-0.02em;">HUBLE</div>
          </td>
        </tr>
        <tr><td style="padding:26px;">
          <div style="font-size:19px;font-weight:800;color:#111;letter-spacing:-0.02em;margin-bottom:6px;">
            ${escapar(opts.titulo)}
          </div>
          <div style="font-size:14px;color:#777;line-height:1.6;margin-bottom:18px;">
            ${escapar(opts.subtitulo)}
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="background:#fafaf9;border:1px solid #eeeeec;border-radius:12px;padding:4px 16px;">
            ${linhas}
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${cta}</table>
        </td></tr>
        <tr><td style="padding:0 26px 24px;">
          <div style="font-size:11px;color:#bbb;text-align:center;line-height:1.6;">
            ${escapar(opts.rodape ?? "Este é um email automático, não é necessário responder.")}
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function montarEmail(tipo: string, ag: Agendamento, emailEmpresa?: string) {
  const linhasBase: Array<[string, string]> = [
    ["Cliente", ag.cliente_nome ?? "—"],
    ["Serviço", ag.servico ?? "—"],
    ["Data e hora", formatarDataHora(ag.data_hora)],
    ["Valor", formatarValor(ag.valor)],
  ];

  switch (tipo) {
    case "novo_agendamento": {
      if (!emailEmpresa) return null;
      const linhas = [...linhasBase];
      if (ag.forma_pagamento) linhas.push(["Pagamento", ag.forma_pagamento]);
      if (ag.telefone) linhas.push(["WhatsApp", ag.telefone]);
      if (ag.email_cliente) linhas.push(["Email", ag.email_cliente]);
      if (ag.observacoes) linhas.push(["Observações", ag.observacoes]);
      return {
        to: emailEmpresa,
        subject: `Novo agendamento — ${ag.cliente_nome ?? "cliente"}`,
        html: layout({
          titulo: "Novo agendamento solicitado",
          subtitulo: "Um cliente solicitou um horário pelo seu link público. Confirme para reservar a vaga.",
          linhas,
          cta: ag.token_confirmacao && APP_URL
            ? { texto: "Confirmar agendamento", url: `${APP_URL}/confirmar/${ag.token_confirmacao}`, cor: "#2f5bff" }
            : undefined,
        }),
      };
    }

    case "agendamento_confirmado": {
      if (!ag.email_cliente) return null;
      return {
        to: ag.email_cliente,
        subject: "Seu agendamento foi confirmado ✓",
        html: layout({
          titulo: "Agendamento confirmado!",
          subtitulo: "Seu horário está reservado. Guarde este email — se precisar desmarcar, use o botão abaixo.",
          linhas: linhasBase,
          cta: ag.id && APP_URL
            ? { texto: "Preciso cancelar", url: `${APP_URL}/cancelar/${ag.id}`, cor: "#dc2626" }
            : undefined,
        }),
      };
    }

    case "agendamento_cancelado_empresa": {
      if (!ag.email_cliente) return null;
      return {
        to: ag.email_cliente,
        subject: "Seu agendamento foi cancelado",
        html: layout({
          titulo: "Agendamento cancelado",
          subtitulo: "O estabelecimento cancelou este agendamento. Entre em contato para remarcar.",
          linhas: linhasBase,
        }),
      };
    }

    case "agendamento_cancelado": {
      if (!emailEmpresa) return null;
      return {
        to: emailEmpresa,
        subject: `Agendamento cancelado pelo cliente — ${ag.cliente_nome ?? ""}`.trim(),
        html: layout({
          titulo: "Um cliente cancelou",
          subtitulo: "O horário foi liberado automaticamente na sua agenda.",
          linhas: linhasBase,
        }),
      };
    }

    default:
      return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight(req);

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    if (!RESEND_API_KEY) return json({ error: "RESEND_API_KEY não configurada" }, 500);

    const { tipo, agendamento, emailEmpresa } = await req.json();
    if (!tipo || !agendamento) return json({ error: "Parâmetros inválidos" }, 400);

    const email = montarEmail(tipo, agendamento as Agendamento, emailEmpresa);
    // Sem destinatário (ex.: agendamento interno sem email) não é erro.
    if (!email) return json({ ok: true, enviado: false, motivo: "sem destinatário para este tipo" });

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [email.to],
        subject: email.subject,
        html: email.html,
      }),
    });

    const resultado = await res.json();
    if (!res.ok) {
      console.error("Resend recusou o envio:", resultado);
      return json({ error: "Falha ao enviar email", detalhe: resultado }, 502);
    }

    return json({ ok: true, enviado: true, id: resultado.id });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});

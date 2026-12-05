// ==========================================================
// enviar-lembretes — Edge Function do Supabase
//
// FAZ DUAS COISAS:
//  1) A cada minuto (chamada pelo agendador do banco, com o cabeçalho
//     x-cron-secret) confere os compromissos e manda as notificações
//     push para os celulares, mesmo com o app fechado.
//  2) Quando a pessoa toca em "Enviar notificação de teste" no app
//     (chamada com o login dela), manda uma notificação de verdade
//     para os aparelhos DELA.
//
// SEGREDOS (nunca no código nem no frontend). Cadastre em:
//   Supabase > Edge Functions > Secrets
//     VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET
// ==========================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { enviarTeste, rodarLembretes, type Assinatura, type Entregador, type Repositorio } from "./motor.ts";
import { FRASES } from "./lembretes.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function resposta(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// Compara textos sem revelar, pelo tempo de resposta, quantas letras acertou
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function segredo(nome: string): string {
  const v = Deno.env.get(nome);
  if (!v) throw new Error(`Falta o segredo ${nome} (Supabase > Edge Functions > Secrets).`);
  return v;
}

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("CHAVE_SERVICO") ?? "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// ---------- ACESSO AOS DADOS (implementa o "Repositorio" do motor) ----------
function falhou(contexto: string, erro: { message: string } | null) {
  if (erro) throw new Error(`${contexto}: ${erro.message}`);
}

const COLUNAS_EVENTO = "id, titulo, local, data, horario, criado_por";

const repositorio: Repositorio = {
  async assinaturasAtivas() {
    const { data, error } = await admin
      .from("push_subscriptions")
      .select("id, usuario_id, endpoint, p256dh, auth, avisar, antecedencia_min, escopo, ocultar_titulo")
      .eq("avisar", true);
    falhou("assinaturas", error);
    return (data ?? []) as Assinatura[];
  },

  async membros(usuarioIds) {
    const { data, error } = await admin.from("family_members").select("usuario_id, familia_id").in("usuario_id", usuarioIds);
    falhou("membros", error);
    return data ?? [];
  },

  async eventosFamilia(familiaIds, de, ate) {
    const { data, error } = await admin
      .from("events")
      .select(`${COLUNAS_EVENTO}, familia_id`)
      .in("familia_id", familiaIds)
      .eq("concluido", false)
      .gte("data", de)
      .lte("data", ate)
      .limit(5000);
    falhou("eventos da família", error);
    return data ?? [];
  },

  async eventosPessoais(usuarioIds, de, ate) {
    const { data, error } = await admin
      .from("personal_events")
      .select("id, titulo, local, data, horario, usuario_id")
      .in("usuario_id", usuarioIds)
      .eq("concluido", false)
      .gte("data", de)
      .lte("data", ate)
      .limit(5000);
    falhou("eventos pessoais", error);
    return data ?? [];
  },

  async reservar(assinaturaId, chaves) {
    // ignoreDuplicates: o que já existia NÃO volta no resultado, só o que foi inserido agora
    const { data, error } = await admin
      .from("push_enviados")
      .upsert(chaves.map((chave) => ({ assinatura_id: assinaturaId, chave })), {
        onConflict: "assinatura_id,chave",
        ignoreDuplicates: true,
      })
      .select("chave");
    falhou("reservar avisos", error);
    return (data ?? []).map((l: { chave: string }) => l.chave);
  },

  async liberar(assinaturaId, chaves) {
    await admin.from("push_enviados").delete().eq("assinatura_id", assinaturaId).in("chave", chaves);
  },

  async removerAssinatura(assinaturaId) {
    await admin.from("push_subscriptions").delete().eq("id", assinaturaId);
  },

  async limparAntigos() {
    const limite = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
    await admin.from("push_enviados").delete().lt("enviado_em", limite);
  },
};

// ---------- ENTREGA (de fato, pelo serviço de push do Google/Apple/Mozilla) ----------
let vapidPronto = false;
function prepararVapid() {
  if (vapidPronto) return;
  webpush.setVapidDetails(segredo("VAPID_SUBJECT"), segredo("VAPID_PUBLIC_KEY"), segredo("VAPID_PRIVATE_KEY"));
  vapidPronto = true;
}

const entregar: Entregador = async (sub, msg) => {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ titulo: msg.titulo, corpo: msg.corpo, tag: msg.tag, url: "./agenda.html" }),
      { TTL: 3600, urgency: "high" }, // um lembrete com mais de 1 h já não serve mais
    );
    return { ok: true };
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return { ok: false, removerAparelho: true, erro: `aparelho expirado (${status})` };
    return { ok: false, erro: `${status ?? ""} ${(e as Error).message}`.trim() };
  }
};

// ---------- ENTRADA ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resposta({ erro: "Use POST." }, 405);

  try {
    prepararVapid();

    // 1) Chamada do agendador (a cada minuto)
    const cron = req.headers.get("x-cron-secret");
    if (cron !== null) {
      if (!iguais(cron, segredo("CRON_SECRET"))) return resposta({ erro: "Não autorizado." }, 401);
      return resposta(await rodarLembretes(repositorio, entregar));
    }

    // 2) Chamada do app, com o login da pessoa (teste)
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: sessao } = await admin.auth.getUser(token);
    if (!sessao?.user) return resposta({ erro: "Faça login de novo e tente outra vez." }, 401);

    const corpo = await req.json().catch(() => ({}));
    if (corpo?.acao !== "teste") return resposta({ erro: "Ação desconhecida." }, 400);

    const { data: aparelhos, error } = await admin
      .from("push_subscriptions")
      .select("id, usuario_id, endpoint, p256dh, auth, avisar, antecedencia_min, escopo, ocultar_titulo")
      .eq("usuario_id", sessao.user.id);
    falhou("aparelhos", error);

    const frase = FRASES[Math.floor(Math.random() * FRASES.length)];
    return resposta(await enviarTeste((aparelhos ?? []) as Assinatura[], entregar, repositorio, frase));
  } catch (e) {
    console.error(e);
    return resposta({ erro: (e as Error).message }, 500);
  }
});

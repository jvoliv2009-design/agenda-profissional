/* ==========================================================
   push.js — Notificações no celular (Web Push)

   COMO FUNCIONA (resumo):
   1. A pessoa toca em "Ativar" e o navegador pede permissão.
   2. O navegador cria uma "inscrição" (um endereço de entrega, gerado
      pelo Google/Apple/Mozilla). Guardamos esse endereço no Supabase.
   3. Um servidor (Edge Function "enviar-lembretes") confere os
      compromissos a cada minuto e envia o aviso a esse endereço.
   4. O aparelho mostra a notificação mesmo com o app fechado.

   Nada aqui é simulado: se algo faltar, a tela diz o que falta.
   ========================================================== */

const CHAVE_PUSH_ATIVO = "agenda-push-ativo"; // "1" = esta pessoa ativou neste aparelho

// Foto do momento (a tela desenha a partir daqui, de forma síncrona)
const pushEstado = {
  carregado: false,
  configurado: false,   // a chave pública VAPID foi colada em push-config.js?
  suportado: false,     // o navegador sabe fazer push?
  precisaInstalar: false, // iPhone/iPad fora do app instalado
  permissao: "default",
  inscrito: false,
  ocupado: false,
};

// ---------- DIAGNÓSTICO ----------
function pushEhIOS() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function pushEstaInstalado() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function pushConfigurado() {
  return typeof VAPID_PUBLICA === "string" && VAPID_PUBLICA.trim().length >= 80;
}

function pushSuportado() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function pushAtivoNesteAparelho() {
  try {
    return (
      localStorage.getItem(CHAVE_PUSH_ATIVO) === "1" &&
      "Notification" in window &&
      Notification.permission === "granted"
    );
  } catch (erro) {
    return false;
  }
}

function plataformaDoAparelho() {
  if (pushEhIOS()) return "ios";
  if (/android/i.test(navigator.userAgent)) return /samsungbrowser/i.test(navigator.userAgent) ? "android-samsung" : "android";
  return "computador";
}

// ---------- UTILIDADES ----------
function chaveVapidEmBytes() {
  const base64 = (VAPID_PUBLICA.trim() + "=".repeat((4 - (VAPID_PUBLICA.trim().length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bruto = atob(base64);
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
}

function mesmosBytes(a, b) {
  if (!a || !b || a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  return x.every((v, i) => v === y[i]);
}

// O service worker só fica "pronto" depois de registrado (o pwa.js faz isso).
// Não esperamos para sempre.
function servicoPronto(limiteMs = 6000) {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error("service worker indisponível")), limiteMs)),
  ]);
}

function textoPushErro(erro) {
  const m = ((erro && erro.message) || "").toLowerCase();
  if (m.includes("push service error") || m.includes("registration failed"))
    return "O serviço de notificações do navegador recusou o cadastro. Tente de novo mais tarde, ou use outro navegador.";
  if (m.includes("service worker")) return "O app ainda está terminando de carregar. Aguarde alguns segundos e tente de novo.";
  return "Não foi possível concluir agora. Tente novamente em instantes.";
}

// ---------- ESTADO ----------
async function atualizarEstadoPush() {
  pushEstado.configurado = pushConfigurado();
  pushEstado.suportado = pushSuportado();
  pushEstado.precisaInstalar = pushEhIOS() && !pushEstaInstalado() && !pushEstado.suportado;
  pushEstado.permissao = "Notification" in window ? Notification.permission : "indisponivel";
  pushEstado.inscrito = false;

  if (pushEstado.configurado && pushEstado.suportado) {
    try {
      const registro = await servicoPronto();
      const inscricao = await registro.pushManager.getSubscription();
      pushEstado.inscrito = Boolean(inscricao) && pushAtivoNesteAparelho();
    } catch (erro) {}
  }

  pushEstado.carregado = true;
  // Se a pessoa está olhando a aba Avisos, redesenha com o estado novo
  if (typeof estado !== "undefined" && estado.visao === "avisos" && !pushEstado.ocupado) {
    if (!el.conteudo.contains(document.activeElement)) render();
  }
}

// ---------- GRAVAR NO SERVIDOR ----------
async function salvarInscricao(inscricao) {
  const cfg = lerConfigAvisos();
  const dados = inscricao.toJSON();
  return await clienteSupabase.rpc("registrar_push", {
    p_endpoint: dados.endpoint,
    p_p256dh: dados.keys.p256dh,
    p_auth: dados.keys.auth,
    p_avisar: cfg.ativos,
    p_antecedencia: cfg.antecedencia,
    p_escopo: modoPessoal() ? "todos" : cfg.escopo,
    p_ocultar_titulo: Boolean(cfg.ocultarTitulo),
    p_plataforma: plataformaDoAparelho(),
  });
}

async function obterOuCriarInscricao(registro) {
  const chave = chaveVapidEmBytes();
  let inscricao = await registro.pushManager.getSubscription();
  // Se a chave do servidor mudou, a inscrição antiga não serve mais
  if (inscricao && !mesmosBytes(inscricao.options && inscricao.options.applicationServerKey, chave)) {
    await inscricao.unsubscribe();
    inscricao = null;
  }
  if (!inscricao) {
    inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  }
  return inscricao;
}

// ---------- AÇÕES (cada uma devolve { ok, erro }) ----------

// IMPORTANTE: precisa ser chamada por um toque da pessoa (o iPhone exige isso).
async function ativarPush() {
  if (!pushConfigurado()) return { ok: false, erro: "As notificações no celular ainda não foram configuradas neste app." };
  if (!pushSuportado()) return { ok: false, erro: "Este navegador não oferece notificações no celular." };

  try {
    const permissao = await Notification.requestPermission();
    if (permissao !== "granted") {
      return {
        ok: false,
        erro:
          permissao === "denied"
            ? "As notificações estão bloqueadas. Libere nas configurações do navegador ou do aplicativo."
            : "Sem a sua permissão não dá para enviar notificações. Toque em Ativar e escolha “Permitir”.",
      };
    }

    const registro = await servicoPronto();
    const inscricao = await obterOuCriarInscricao(registro);
    const { error } = await salvarInscricao(inscricao);
    if (error) {
      // Não deixamos a inscrição "pela metade": sem registro no servidor ninguém seria avisado
      await inscricao.unsubscribe().catch(() => {});
      return { ok: false, erro: textoDeErro(error) };
    }

    try {
      localStorage.setItem(CHAVE_PUSH_ATIVO, "1");
    } catch (erro) {}
    return { ok: true };
  } catch (erro) {
    console.error("Erro ao ativar push:", erro);
    return { ok: false, erro: textoPushErro(erro) };
  }
}

// Remove este aparelho do servidor e cancela a inscrição.
// "silencioso" = usado ao sair da conta (não mostra nada nem falha).
async function desativarPush() {
  try {
    const registro = await servicoPronto(3000);
    const inscricao = await registro.pushManager.getSubscription();
    if (inscricao) {
      await clienteSupabase.from("push_subscriptions").delete().eq("endpoint", inscricao.endpoint);
      await inscricao.unsubscribe();
    }
  } catch (erro) {
    console.warn("Não foi possível remover a inscrição por completo:", erro);
  }
  try {
    localStorage.removeItem(CHAVE_PUSH_ATIVO);
  } catch (erro) {}
  return { ok: true };
}

// Ao SAIR da conta: este aparelho para de receber os avisos dessa conta (privacidade).
async function removerPushDesteAparelho() {
  if (!pushSuportado()) return;
  await desativarPush();
}

// Mudou uma configuração (antecedência, escopo...): avisa o servidor
async function sincronizarPushConfig() {
  if (!pushAtivoNesteAparelho() || !pushConfigurado() || !pushSuportado()) return;
  try {
    const registro = await servicoPronto(3000);
    const inscricao = await registro.pushManager.getSubscription();
    if (inscricao) await salvarInscricao(inscricao);
  } catch (erro) {
    console.warn("Não foi possível atualizar as preferências de aviso:", erro);
  }
}

// Ao abrir o app: se a pessoa tinha ativado, garante que continua tudo certo
// (o navegador pode ter renovado ou apagado a inscrição).
async function revalidarPush() {
  try {
    if (!pushConfigurado() || !pushSuportado()) return;
    if (localStorage.getItem(CHAVE_PUSH_ATIVO) !== "1") return;

    if (Notification.permission !== "granted") {
      // Permissão foi retirada nas configurações do aparelho
      await desativarPush();
      return;
    }
    const registro = await servicoPronto();
    const inscricao = await obterOuCriarInscricao(registro);
    await salvarInscricao(inscricao);
  } catch (erro) {
    console.warn("Não foi possível conferir as notificações:", erro);
  }
}

// Teste DE VERDADE: o servidor envia uma notificação para os seus aparelhos.
async function enviarTestePush() {
  try {
    const { data } = await clienteSupabase.auth.getSession();
    if (!data.session) return { ok: false, erro: "Faça login de novo e tente outra vez." };

    const resposta = await fetch(URL_FUNCAO_PUSH, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + data.session.access_token,
        apikey: SUPABASE_CHAVE_PUBLICA,
      },
      body: JSON.stringify({ acao: "teste" }),
    });

    if (resposta.status === 404) {
      return { ok: false, erro: "A função de envio ainda não foi publicada no Supabase (veja o LEIA-ME-ATUALIZACAO.md)." };
    }
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) return { ok: false, erro: corpo.erro || "O servidor de notificações não respondeu direito." };
    if (!corpo.aparelhos) return { ok: false, erro: "Nenhum aparelho seu está cadastrado. Toque em Ativar de novo." };
    if (corpo.enviadas === 0) return { ok: false, erro: "O envio falhou. Desative e ative as notificações de novo." };
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: "Não foi possível falar com o servidor. Verifique a internet." };
  }
}

// ---------- A PARTE DA TELA "AVISOS" ----------
function htmlNotificacoesPush() {
  const e = pushEstado;
  const cfg = lerConfigAvisos();
  let corpo;

  if (!e.carregado) {
    corpo = '<p class="dica">Verificando este aparelho…</p>';
  } else if (!e.configurado) {
    corpo = `<p class="dica">⚙️ As notificações no celular ainda não foram configuradas neste app
      (falta a chave pública no arquivo <strong>push-config.js</strong>). Até lá, os avisos só aparecem
      enquanto o app está aberto.</p>`;
  } else if (e.precisaInstalar) {
    corpo = `<p>📲 <strong>No iPhone e no iPad</strong>, as notificações só funcionam com o app instalado:</p>
      <ol class="passos">
        <li>Abra esta página no <strong>Safari</strong>.</li>
        <li>Toque em <strong>Compartilhar</strong> (o quadrado com a seta) e depois em <strong>Adicionar à Tela de Início</strong>.</li>
        <li>Abra o app pelo <strong>ícone da tela inicial</strong> e volte a esta tela para ativar.</li>
      </ol>
      <p class="dica">Precisa do iOS 16.4 ou mais novo.</p>`;
  } else if (!e.suportado) {
    corpo = `<p class="dica">Este navegador não oferece notificações no celular. Tente o Chrome (Android) ou
      o Safari com o app instalado (iPhone).</p>`;
  } else if (e.permissao === "denied") {
    corpo = `<p>🚫 As notificações estão <strong>bloqueadas</strong> para este app.</p>
      <p class="dica">Para liberar: abra as configurações do aparelho ou do navegador, procure as notificações do
      site/aplicativo “Agenda” e escolha “Permitir”. Depois volte aqui.</p>`;
  } else if (!e.inscrito) {
    corpo = `<p>Receba o aviso dos seus compromissos no celular, <strong>mesmo com o app fechado</strong>.</p>
      <button class="btn btn-primario" type="button" data-acao="push-ativar" ${e.ocupado ? "disabled" : ""}>
        🔔 Ativar notificações neste aparelho</button>`;
  } else {
    corpo = `<p>✅ Notificações <strong>ativadas</strong> neste aparelho.</p>
      <label class="linha-config">
        <span>Esconder o título na tela bloqueada</span>
        <input type="checkbox" id="cfg-ocultar-titulo" ${cfg.ocultarTitulo ? "checked" : ""}>
      </label>
      <div class="perfil-acoes">
        <button class="btn btn-secundario btn-pequeno" type="button" data-acao="push-testar" ${e.ocupado ? "disabled" : ""}>Enviar notificação de teste</button>
        <button class="btn btn-perigo btn-pequeno" type="button" data-acao="push-desativar" ${e.ocupado ? "disabled" : ""}>Desativar</button>
      </div>`;
  }

  return `<div class="linha-config bloco-push">${corpo}</div>`;
}

// Botões da tela Avisos
document.addEventListener("click", async (e) => {
  const botao = e.target.closest("[data-acao^='push-']");
  if (!botao) return;
  const acao = botao.dataset.acao;
  if (pushEstado.ocupado) return;

  pushEstado.ocupado = true;
  botao.disabled = true;
  try {
    if (acao === "push-ativar") {
      const r = await ativarPush();
      if (r.ok) mostrarToast("Notificações ativadas ✅", "Toque em “Enviar notificação de teste” para conferir.", false);
      else mostrarToast("Não foi possível ativar", r.erro, false);
    } else if (acao === "push-desativar") {
      await desativarPush();
      mostrarToast("Notificações desativadas", "Este aparelho não receberá mais avisos com o app fechado.", false);
    } else if (acao === "push-testar") {
      const r = await enviarTestePush();
      if (r.ok) mostrarToast("🔔 Teste enviado", "A notificação deve aparecer em alguns segundos.", false);
      else mostrarToast("Teste não enviado", r.erro, false);
    }
  } finally {
    pushEstado.ocupado = false;
    await atualizarEstadoPush();
    if (estado.visao === "avisos") render();
  }
});

// Quando o app volta para a frente, a permissão pode ter mudado nas configurações
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) atualizarEstadoPush();
});

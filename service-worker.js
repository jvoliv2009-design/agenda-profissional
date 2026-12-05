/* ==========================================================
   service-worker.js — O "porteiro" do app
   Guarda uma cópia dos arquivos do site para abrir rápido
   e abrir mesmo sem internet. NUNCA mexe nos dados do Supabase.
   ========================================================== */

// Se você mudar a lista de arquivos, aumente este número (ex.: "4")
const VERSAO = "4";
const CACHE = "agenda-v" + VERSAO;

// Quanto esperar a internet antes de usar a cópia guardada
const LIMITE_REDE_MS = 5000;

// Os arquivos que guardamos de antemão.
// ATENÇÃO: os nomes precisam ser IGUAIS aos nomes reais dos arquivos
// (letras maiúsculas e acentos contam).
const ARQUIVOS = [
  "./",
  "index.html",
  "login.html",
  "cadrastro.html",
  "recuperar.html",
  "redefinir-senha.html",
  "modo.html",
  "familia.html",
  "agenda.html",
  "manifest.json",
  "style.css",
  "login.css",
  "agenda.css",
  "tema.js",
  "supabase-client.js",
  "config.JS",
  "app.JS",
  "auth.js",
  "database.js",
  "familia.Js",
  "familia-painel.JS",
  "tempo-real.js",
  "notificaçoes.js",
  "interfaçe.js",
  "fechamento.js",
  "perfil.js",
  "ajuda.js",
  "navegacao.js",
  "agenda.js",
  "pwa.js",
  "modo.js",
  "push-config.js",
  "push.js",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png",
  "assets/icons/apple-touch-icon.png",
  "assets/icons/favicon-32.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
];

// ---------- 1. INSTALAÇÃO: guarda os arquivos ----------
self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // Um arquivo que falhe não impede os outros de serem guardados
        Promise.all(
          ARQUIVOS.map((arquivo) =>
            cache.add(arquivo).catch(() => console.warn("Não foi possível guardar:", arquivo))
          )
        )
      )
      .then(() => self.skipWaiting()) // assume o comando sem esperar
  );
});

// ---------- 2. ATIVAÇÃO: limpa cópias de versões antigas ----------
self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((nome) => nome !== CACHE).map((nome) => caches.delete(nome))))
      .then(() => self.clients.claim()) // passa a controlar as páginas já abertas
  );
});

// ---------- 3. CADA PEDIDO DE ARQUIVO PASSA POR AQUI ----------
self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return; // gravações (POST etc.) nunca são interceptadas

  const url = new URL(pedido.url);

  // Dados, login e tempo real do Supabase: SEMPRE direto, sem cópia, sem interferência
  if (url.hostname.endsWith("supabase.co")) return;

  // O próprio service worker é atualizado pelo navegador
  if (url.pathname.endsWith("/service-worker.js")) return;

  const mesmoSite = url.origin === self.location.origin;
  const bibliotecaSupabase = url.hostname === "cdn.jsdelivr.net";

  if (mesmoSite || bibliotecaSupabase) {
    evento.respondWith(redePrimeiro(evento));
  }
});

function esperar(ms) {
  return new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error("tempo esgotado")), ms));
}

// "Rede primeiro": tenta a internet; se falhar ou demorar, usa a cópia guardada
async function redePrimeiro(evento) {
  const pedido = evento.request;
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(pedido, { ignoreSearch: true });

  try {
    const rede = fetch(pedido);
    rede.catch(() => {}); // evita aviso de erro se a rede perder a corrida

    // Se já temos cópia, só esperamos a internet por alguns segundos
    const resposta = guardada ? await Promise.race([rede, esperar(LIMITE_REDE_MS)]) : await rede;

    // Deu certo: atualiza a cópia guardada
    if (resposta && resposta.ok && resposta.type !== "opaque") {
      evento.waitUntil(cache.put(pedido, resposta.clone()));
    }
    return resposta;
  } catch (erro) {
    if (guardada) return guardada;

    // Abrindo uma página sem internet e sem cópia: mostra a página inicial
    if (pedido.mode === "navigate") {
      const inicial = await cache.match("index.html");
      if (inicial) return inicial;
    }
    throw erro;
  }
}

// ---------- 4. NOTIFICAÇÃO PUSH: chegou um aviso do servidor ----------
// Isto roda MESMO com o app fechado: é o que faz a notificação aparecer no celular.
// (Todo push precisa mostrar uma notificação; o iPhone exige isso.)
self.addEventListener("push", (evento) => {
  let dados = {};
  try {
    dados = evento.data ? evento.data.json() : {};
  } catch (erro) {
    dados = { corpo: evento.data ? evento.data.text() : "" };
  }

  const opcoes = {
    body: dados.corpo || "Você tem um aviso na agenda.",
    icon: "assets/icons/icon-192.png",
    lang: "pt-BR",
    data: { url: dados.url || "./agenda.html" },
  };
  if (dados.tag) opcoes.tag = String(dados.tag); // mesma etiqueta = substitui, não duplica

  evento.waitUntil(self.registration.showNotification(dados.titulo || "🔔 Agenda Profissional", opcoes));
});

// ---------- 5. CLIQUE NA NOTIFICAÇÃO: abre (ou volta para) o app ----------
self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const destino = new URL((evento.notification.data && evento.notification.data.url) || "./agenda.html", self.registration.scope).href;

  evento.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      const doApp = janelas.filter((j) => j.url.startsWith(self.registration.scope));
      const naAgenda = doApp.find((j) => j.url.includes("agenda.html")) || doApp[0];
      if (naAgenda && "focus" in naAgenda) return naAgenda.focus();
      return self.clients.openWindow(destino);
    })
  );
});

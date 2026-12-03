/* ==========================================================
   pwa.js — Registra o service worker, oferece "Instalar app"
   e avisa quando a internet cai
   ========================================================== */

// ---------- 1. REGISTRAR O SERVICE WORKER ----------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("service-worker.js")
      .catch((erro) => console.error("Service worker não registrado:", erro));
  });
}

// ---------- 2. BOTÃO "INSTALAR APLICATIVO" (menu da conta) ----------
let eventoInstalacao = null;
const botaoInstalar = document.getElementById("btn-instalar");

function jaEstaInstalado() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function ehIphoneOuIpad() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

// Chrome/Edge/Android avisam quando o app pode ser instalado
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // seguramos o aviso para mostrar no NOSSO botão
  eventoInstalacao = e;
  if (botaoInstalar && !jaEstaInstalado()) botaoInstalar.hidden = false;
});

window.addEventListener("appinstalled", () => {
  eventoInstalacao = null;
  if (botaoInstalar) botaoInstalar.hidden = true;
});

if (botaoInstalar) {
  // O iPhone não tem esse aviso: mostramos o botão com o passo a passo
  if (ehIphoneOuIpad() && !jaEstaInstalado()) botaoInstalar.hidden = false;

  botaoInstalar.addEventListener("click", async () => {
    if (eventoInstalacao) {
      eventoInstalacao.prompt(); // abre a janelinha de instalação do navegador
      await eventoInstalacao.userChoice;
      eventoInstalacao = null;
      botaoInstalar.hidden = true;
    } else if (typeof abrirDialogo === "function") {
      await abrirDialogo({
        titulo: "Adicionar à tela inicial",
        mensagem:
          "No iPhone ou iPad:\n\n" +
          "1. Abra esta página no Safari.\n" +
          "2. Toque no botão Compartilhar (o quadrado com uma seta para cima).\n" +
          '3. Role a lista e toque em "Adicionar à Tela de Início".\n' +
          "4. Toque em Adicionar.",
        textoOk: "Entendi",
        semCancelar: true,
      });
    }
  });
}

// ---------- 3. FAIXA "SEM INTERNET" ----------
function mostrarFaixaSemInternet(mostrar) {
  let faixa = document.getElementById("faixa-offline");
  if (!faixa) {
    faixa = document.createElement("div");
    faixa.id = "faixa-offline";
    faixa.className = "faixa-offline";
    faixa.setAttribute("role", "status");
    faixa.textContent = "📡 Sem conexão com a internet. Não é possível carregar nem salvar dados agora.";
    document.body.appendChild(faixa);
  }
  faixa.hidden = !mostrar;
}

window.addEventListener("offline", () => mostrarFaixaSemInternet(true));
window.addEventListener("online", () => mostrarFaixaSemInternet(false));
if (!navigator.onLine) mostrarFaixaSemInternet(true);
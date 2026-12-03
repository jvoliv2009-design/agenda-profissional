/* ==========================================================
   navegacao.js — O menu lateral (botão ☰ no canto esquerdo)
   ========================================================== */

(function () {
  const botao = document.getElementById("btn-gaveta");
  const gaveta = document.getElementById("gaveta");
  const fundo = document.getElementById("gaveta-fundo");
  const botaoFechar = document.getElementById("btn-fechar-gaveta");
  if (!botao || !gaveta || !fundo) return;

  function estaAberta() {
    return gaveta.classList.contains("aberta");
  }

  function abrir(abrirMenu) {
    gaveta.classList.toggle("aberta", abrirMenu);
    fundo.classList.toggle("aberto", abrirMenu);
    botao.setAttribute("aria-expanded", String(abrirMenu));
    gaveta.setAttribute("aria-hidden", String(!abrirMenu));
    if (abrirMenu) {
      const primeiro = gaveta.querySelector(".gaveta-item");
      if (primeiro) primeiro.focus();
    }
  }

  botao.addEventListener("click", () => abrir(!estaAberta()));
  fundo.addEventListener("click", () => abrir(false));
  if (botaoFechar) botaoFechar.addEventListener("click", () => abrir(false));

  // Escolheu uma tela: fecha o menu
  gaveta.addEventListener("click", (e) => {
    if (e.target.closest("[data-visao]")) abrir(false);
  });

  // Tecla Esc fecha
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && estaAberta()) {
      abrir(false);
      botao.focus();
    }
  });

  // Quando se escolhe uma tela pelo menu do círculo (avatar), esse menu também fecha
  document.addEventListener("click", (e) => {
    const item = e.target.closest(".menu-painel [data-visao]");
    if (!item) return;
    const painel = document.getElementById("menu-usuario");
    const botaoAvatar = document.getElementById("btn-menu-usuario");
    if (painel) painel.hidden = true;
    if (botaoAvatar) botaoAvatar.setAttribute("aria-expanded", "false");
  });
})();

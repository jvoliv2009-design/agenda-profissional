/* ==========================================================
   tema.js — Tema (claro/escuro)
   Este arquivo vai no <head>, para valer ANTES da página
   aparecer (evita "piscar").
   O tamanho do texto não muda mais: fica sempre no padrão.
   ========================================================== */

(function () {
  const CHAVE_TEMA = "agenda-tema";
  const raiz = document.documentElement; // a tag <html>

  function ler(chave) {
    try {
      return localStorage.getItem(chave);
    } catch (erro) {
      return null;
    }
  }

  function gravar(chave, valor) {
    try {
      localStorage.setItem(chave, valor);
    } catch (erro) {}
  }

  // ---------- TEMA ----------
  function temaDoAparelho() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
  }

  function aplicarTema(tema) {
    raiz.setAttribute("data-tema", tema);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", tema === "escuro" ? "#0f1419" : "#0f9d8a");
  }

  function atualizarBotaoTema() {
    const botao = document.getElementById("btn-tema");
    if (!botao) return;
    const escuro = raiz.getAttribute("data-tema") === "escuro";
    botao.textContent = escuro ? "☀️ Modo claro" : "🌙 Modo escuro";
  }

  function alternarTema() {
    const novo = raiz.getAttribute("data-tema") === "escuro" ? "claro" : "escuro";
    aplicarTema(novo);
    gravar(CHAVE_TEMA, novo);
    atualizarBotaoTema();
  }

  // ---------- LIMPEZA: remove o tamanho de texto que ficou guardado antes ----------
  raiz.removeAttribute("data-fonte");
  try {
    localStorage.removeItem("agenda-fonte");
  } catch (erro) {}

  // ---------- APLICAR JÁ (antes de a página aparecer) ----------
  const temaSalvo = ler(CHAVE_TEMA);
  aplicarTema(temaSalvo === "claro" || temaSalvo === "escuro" ? temaSalvo : temaDoAparelho());

  // ---------- LIGAR O BOTÃO (quando a página terminar de carregar) ----------
  document.addEventListener("DOMContentLoaded", () => {
    atualizarBotaoTema();

    const botaoTema = document.getElementById("btn-tema");
    if (botaoTema) botaoTema.addEventListener("click", alternarTema);
  });
})();

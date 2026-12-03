/* ==========================================================
   app.js — Ferramentas auxiliares usadas por todo o projeto
   ========================================================== */

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const MESES_CURTOS = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
];
const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Transforma uma data do JavaScript em texto "2026-10-07".
// Guardamos datas como TEXTO neste formato para evitar confusão de fuso horário.
function paraISO(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

// Faz o contrário: de "2026-10-07" para uma data do JavaScript.
function deISO(texto) {
  const [ano, mes, dia] = texto.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

// Devolve uma data nova, N dias depois (ou antes, se N for negativo).
function somarDias(data, quantidade) {
  const nova = new Date(data);
  nova.setDate(nova.getDate() + quantidade);
  return nova;
}

// Coloca a primeira letra em maiúscula: "outubro" -> "Outubro"
function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// SEGURANÇA: troca caracteres especiais por versões inofensivas.
// Sem isso, alguém poderia digitar código malicioso no título de um evento.
function escaparHTML(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Cria um identificador único para eventos novos (provisório, até termos banco).
function gerarId() {
  return "ev" + Date.now() + Math.floor(Math.random() * 1000);
}
  
/* ==========================================================
   config.js — Configurações que VOCÊ pode editar facilmente
   ========================================================== */

const CONFIG = {
  // Categorias de eventos.
  // "id" = nome interno, sem acento e sem espaço (não mude!).
  // "nome" = o que aparece na tela.
  // "emoji" = o ícone que aparece junto do nome.
  categorias: [
    { id: "familia", nome: "Família", emoji: "👨‍👩‍👧" },
    { id: "trabalho", nome: "Trabalho", emoji: "💼" },
    { id: "escola", nome: "Escola", emoji: "🎒" },
    { id: "medico", nome: "Médico", emoji: "🏥" },
    { id: "compras", nome: "Compras", emoji: "🛒" },
    { id: "contas", nome: "Contas", emoji: "💳" },
    { id: "lazer", nome: "Lazer", emoji: "🎉" },
    { id: "outros", nome: "Outros", emoji: "📌" },
  ],

  // Níveis de prioridade
  prioridades: [
    { id: "baixa", nome: "Baixa" },
    { id: "media", nome: "Média" },
    { id: "alta", nome: "Alta" },
  ],

  // Botões de atalho de pontos que aparecem no formulário
  atalhosPontos: [0, 5, 10, 20, 50],

  // Máximo de pontos que um evento pode valer
  pontosMaximo: 1000,
};
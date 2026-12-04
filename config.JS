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

  // Mensagens motivadoras (aparecem nos avisos e ao concluir uma tarefa).
  // Para mudar, basta editar as frases abaixo.
  frases: [
    "Você está no caminho certo. Continue assim! 💪",
    "Um passo de cada vez, e você chega lá. 🚀",
    "Bom trabalho! Cada tarefa feita conta. ✅",
    "Foco e constância levam longe. 🌟",
    "Você consegue! Falta pouco. 🙌",
    "A organização de hoje traz a tranquilidade de amanhã. 🌿",
    "Que orgulho do seu esforço! 👏",
    "Respire fundo e faça o seu melhor. 💙",
  ],
};

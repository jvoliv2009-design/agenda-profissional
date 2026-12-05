/* ==========================================================
   tempo-real.js — Atualização automática da agenda
   ========================================================== */

let canalTempoReal = null;     // a "linha" aberta com o Supabase
let temporizador = null;       // usado para juntar vários avisos em um
let sincronizando = false;     // true enquanto estamos atualizando
let atualizacaoPendente = false;
let jaConectouAntes = false;


// Mostra a bolinha no avatar (verde = ao vivo) e o texto no menu da conta
function mostrarStatusConexao(status) {
  const ponto = document.getElementById("status-conexao");
  const texto = document.getElementById("texto-conexao");
  if (!ponto) return;

  let mensagem;
  if (status === "SUBSCRIBED") {
    ponto.className = "status-conexao ao-vivo";
    mensagem = "Atualização automática ligada";
  } else if (status === "CONNECTING") {
    ponto.className = "status-conexao";
    mensagem = "Conectando...";
  } else {
    ponto.className = "status-conexao sem-conexao";
    mensagem = "Sem conexão ao vivo. Tentando de novo.";
  }

  ponto.title = mensagem;
  if (texto) texto.textContent = "● " + mensagem;
}

// Busca tudo de novo no banco e redesenha a tela
async function sincronizarTudo() {
  // Se já estamos atualizando, só anotamos que precisa de outra rodada
  if (sincronizando) {
    atualizacaoPendente = true;
    return;
  }
  sincronizando = true;

  try {
    // Agenda pessoal: não há família para conferir, só os compromissos da própria pessoa
    if (modoPessoal()) {
      await atualizarPainelFamilia();
      await recarregarTudo();
      render();
      return;
    }

    // Sua família ainda existe? Você ainda é membro?
    const minha = await buscarMinhaFamilia();
    if (minha && minha.erro) return; // sem conexão: tentamos de novo na próxima vez
    if (!minha) {
      window.location.href = "familia.html"; // fomos removidos (ou a família acabou)
      return;
    }
    familiaAtual.nome = minha.familia.nome;
    familiaAtual.funcao = minha.funcao;

    await atualizarPainelFamilia(); // membros e código
    await recarregarTudo();         // eventos e ranking
    render();
  } finally {
    sincronizando = false;
    if (atualizacaoPendente) {
      atualizacaoPendente = false;
      agendarAtualizacao();
    }
  }
}

// Espera 0,4 segundo antes de atualizar (se chegarem vários avisos, atualiza uma vez só)
function agendarAtualizacao() {
  clearTimeout(temporizador);
  temporizador = setTimeout(sincronizarTudo, 400);
}

// Abre a "linha" com o Supabase
function iniciarTempoReal() {
  if (canalTempoReal) clienteSupabase.removeChannel(canalTempoReal);
  mostrarStatusConexao("CONNECTING");

  // Não olhamos o CONTEÚDO do aviso: ele só significa "algo mudou, vá conferir"
  let canal;
  if (modoPessoal()) {
    canal = clienteSupabase
      .channel("agenda-pessoal-" + familiaAtual.meuId)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "personal_events", filter: "usuario_id=eq." + familiaAtual.meuId },
        agendarAtualizacao
      );
  } else {
    canal = clienteSupabase
      .channel("agenda-" + familiaAtual.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, agendarAtualizacao)
      .on("postgres_changes", { event: "*", schema: "public", table: "family_members" }, agendarAtualizacao);
  }

  canalTempoReal = canal
    .subscribe((status) => {
      mostrarStatusConexao(status);
      // Se a linha caiu e voltou, pode ter perdido avisos: confere tudo
      if (status === "SUBSCRIBED") {
        if (jaConectouAntes) agendarAtualizacao();
        jaConectouAntes = true;
      }
    });
}

// Voltou para a aba/app, ou a internet voltou: confere tudo
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && canalTempoReal) agendarAtualizacao();
});
window.addEventListener("online", () => {
  if (canalTempoReal) agendarAtualizacao();
});

// Ao sair da página, fecha a linha
window.addEventListener("pagehide", () => {
  if (canalTempoReal) clienteSupabase.removeChannel(canalTempoReal);
});
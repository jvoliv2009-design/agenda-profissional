/* ==========================================================
   modo.js — Tela "Como você deseja utilizar sua agenda?"
   Primeira configuração da conta: agenda pessoal ou familiar.
   A escolha fica gravada na conta (banco de dados) e é
   respeitada nos próximos acessos, em qualquer aparelho.
   ========================================================== */

(async function () {
  // 1) Precisa estar logado
  const usuario = await exigirLogin();
  if (!usuario) return;

  // 2) Quem já escolheu antes (ou já tem família) não precisa estar aqui
  const atual = await buscarModoAgenda();
  if (atual.erro) {
    mostrarMensagem("Não foi possível conectar. Verifique a internet e recarregue a página.", "erro");
    return;
  }
  if (atual.modo) {
    window.location.href = "agenda.html";
    return;
  }
  const minha = await buscarMinhaFamilia();
  if (minha && minha.erro) {
    mostrarMensagem("Não foi possível conectar. Verifique a internet e recarregue a página.", "erro");
    return;
  }
  if (minha) {
    await definirModoAgenda("familiar"); // já estava em uma família: nada muda
    window.location.href = "agenda.html";
    return;
  }

  // 3) Saudação com o primeiro nome
  const perfil = await buscarMeuPerfil();
  const primeiroNome = String((perfil && perfil.nome) || nomeDoUsuario(usuario) || "").trim().split(" ")[0];
  if (primeiroNome) document.getElementById("subtitulo-modo").textContent =
    `Olá, ${primeiroNome}! Você poderá mudar essa escolha depois, em “Meu perfil”.`;

  // 4) A escolha
  const botoes = document.querySelectorAll(".opcao-modo");
  botoes.forEach((botao) => {
    botao.addEventListener("click", async () => {
      const modo = botao.dataset.modo;
      botoes.forEach((b) => (b.disabled = true));
      botao.classList.add("ocupado");

      const { error } = await definirModoAgenda(modo);
      if (error) {
        mostrarMensagem(textoDeErro(error), "erro");
        botoes.forEach((b) => (b.disabled = false));
        botao.classList.remove("ocupado");
        return;
      }
      // Pessoal: já pode usar. Familiar: vai criar uma família ou entrar em uma.
      window.location.href = modo === "pessoal" ? "agenda.html" : "familia.html";
    });
  });
})();

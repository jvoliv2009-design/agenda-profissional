/* ==========================================================
   familia.js — Tela para criar ou entrar em uma família
   ========================================================== */

(async function () {
  // 1) Precisa estar logado
  const usuario = await exigirLogin();
  if (!usuario) return;

  // 2) Se já tem família, não precisa estar aqui

    const minha = await buscarMinhaFamilia();
  if (minha && minha.erro) {
    mostrarMensagem("Não foi possível conectar. Verifique a internet e recarregue a página.", "erro");
    return;
  }
  if (minha) {
    window.location.href = "agenda.html";
    return;
  }

  // 3) Criar família
  const formCriar = document.getElementById("form-criar-familia");
  formCriar.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = formCriar.querySelector("button[type=submit]");
    botaoOcupado(botao, true, "Criar família");

    const nome = document.getElementById("nome-familia").value.trim();
    await definirModoAgenda("familiar"); // registra a escolha na conta (se falhar, segue como sempre foi)
    const { error } = await criarFamilia(nome);

    if (error) {
      mostrarMensagem(textoDeErro(error), "erro");
      botaoOcupado(botao, false, "Criar família");
    } else {
      window.location.href = "agenda.html";
    }
  });

  // 4) Entrar com código
  const formEntrar = document.getElementById("form-entrar-familia");
  formEntrar.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = formEntrar.querySelector("button[type=submit]");
    botaoOcupado(botao, true, "Entrar na família");

    const codigo = document.getElementById("codigo-familia").value.trim();
    await definirModoAgenda("familiar"); // registra a escolha na conta (se falhar, segue como sempre foi)
    const { data, error } = await entrarNaFamilia(codigo);

    if (error) {
      mostrarMensagem(textoDeErro(error), "erro");
      botaoOcupado(botao, false, "Entrar na família");
    } else if (!data) {
      // A função devolve "nada" quando o código não existe
      mostrarMensagem("Código inválido. Confira com o administrador da família.", "erro");
      botaoOcupado(botao, false, "Entrar na família");
    } else {
      window.location.href = "agenda.html";
    }
  });

  // 5) Prefiro usar só a agenda pessoal
  const botaoPessoal = document.getElementById("btn-agenda-pessoal");
  if (botaoPessoal) {
    botaoPessoal.addEventListener("click", async () => {
      botaoOcupado(botaoPessoal, true, "Usar só a minha agenda pessoal");
      const { error } = await definirModoAgenda("pessoal");
      if (error) {
        mostrarMensagem(textoDeErro(error), "erro");
        botaoOcupado(botaoPessoal, false, "Usar só a minha agenda pessoal");
      } else {
        window.location.href = "agenda.html";
      }
    });
  }
})();

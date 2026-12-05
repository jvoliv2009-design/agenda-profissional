/* ==========================================================
   auth.js — Cadastro, login, logout e recuperação de senha
   ========================================================== */

// ---------- 1. FUNÇÕES QUE FALAM COM O SUPABASE ----------

async function cadastrar(nome, email, senha) {
  return await clienteSupabase.auth.signUp({
    email: email,
    password: senha,
    options: {
      data: { nome: nome }, // guarda o nome junto com a conta
      emailRedirectTo: new URL("login.html", window.location.href).href,
    },
  });
}

async function entrar(email, senha) {
  return await clienteSupabase.auth.signInWithPassword({ email: email, password: senha });
}

async function sair() {
  // Este aparelho para de receber os avisos desta conta (precisa ser ANTES de sair)
  if (typeof removerPushDesteAparelho === "function") {
    try {
      await removerPushDesteAparelho();
    } catch (erro) {}
  }
  await clienteSupabase.auth.signOut();
  window.location.href = "login.html";
}

async function pedirRecuperacao(email) {
  return await clienteSupabase.auth.resetPasswordForEmail(email, {
    redirectTo: new URL("redefinir-senha.html", window.location.href).href,
  });
}

async function salvarNovaSenha(novaSenha) {
  return await clienteSupabase.auth.updateUser({ password: novaSenha });
}

// ---------- 2. PROTEÇÃO DE PÁGINAS ----------

// Para páginas que EXIGEM login (a agenda).
// Devolve o usuário, ou manda a pessoa para o login.
async function exigirLogin() {
  const { data } = await clienteSupabase.auth.getSession();
  if (!data.session) {
    window.location.href = "login.html";
    return null;
  }
  return data.session.user;
}

// Para login/cadastro: se a pessoa já está logada, vai direto para a agenda.
async function redirecionarSeLogado() {
  const { data } = await clienteSupabase.auth.getSession();
  if (data.session) window.location.href = "agenda.html";
}

function nomeDoUsuario(usuario) {
  const nome = usuario.user_metadata && usuario.user_metadata.nome;
  return nome || usuario.email;
}

// ---------- 3. MENSAGENS PARA A PESSOA ----------

// Traduz as mensagens de erro do Supabase (em inglês) para português simples e gentil.
function traduzirErro(erro) {
  const original = (erro && erro.message) || "";
  const texto = original.toLowerCase();
  if (texto.includes("invalid login credentials"))
    return "Não encontramos uma conta com este e-mail e esta senha. Confira os dados e tente novamente, por favor.";
  if (texto.includes("email not confirmed"))
    return "Falta só confirmar o seu e-mail. Abra a mensagem que enviamos e clique no link de confirmação.";
  if (texto.includes("already registered"))
    return "Já existe uma conta com este e-mail. Que tal entrar com ela?";
  if (texto.includes("at least"))
    return "Sua senha está curta. Use pelo menos 6 caracteres (o ideal é 8 ou mais).";
  if (texto.includes("rate limit") || texto.includes("too many"))
    return "Recebemos muitas tentativas seguidas. Aguarde alguns minutos e tente novamente, por favor.";
  if (texto.includes("same password"))
    return "A nova senha precisa ser diferente da atual.";
  if (texto.includes("could not find the function") || texto.includes("schema cache") || texto.includes("does not exist"))
    return "Este recurso ainda não foi liberado no banco de dados. Peça a quem administra o app para aplicar a atualização do Supabase (bloco-14.sql).";
  if (texto.includes("failed to fetch") || texto.includes("network"))
    return "Não conseguimos conectar à internet. Verifique sua conexão e tente novamente.";
  return "Não foi possível concluir agora. Tente novamente em instantes. (" + original + ")";
}

function mostrarMensagem(texto, tipo) {
  const caixa = document.getElementById("mensagem");
  if (!caixa) return;
  caixa.textContent = texto; // textContent = texto puro, seguro
  caixa.className = tipo === "sucesso" ? "sucesso" : "erro";
  caixa.hidden = false;
}

// Desliga o botão enquanto espera a resposta (evita clicar duas vezes)
function botaoOcupado(botao, ocupado, textoNormal) {
  botao.disabled = ocupado;
  botao.textContent = ocupado ? "Aguarde..." : textoNormal;
}

// ---------- 4. LIGAR OS FORMULÁRIOS ----------
// Cada bloco só funciona se o formulário existir na página atual.

// --- Login ---
const formLogin = document.getElementById("form-login");
if (formLogin) {
  redirecionarSeLogado();
  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = formLogin.querySelector("button[type=submit]");
    botaoOcupado(botao, true, "Entrar");

    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;
    const { error } = await entrar(email, senha);

    if (error) {
      mostrarMensagem(traduzirErro(error), "erro");
      botaoOcupado(botao, false, "Entrar");
    } else {
      window.location.href = "agenda.html";
    }
  });
}

// --- Cadastro ---
const formCadastro = document.getElementById("form-cadastro");
if (formCadastro) {
  redirecionarSeLogado();
  formCadastro.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = formCadastro.querySelector("button[type=submit]");

    const nome = document.getElementById("nome").value.trim();
    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;
    const senha2 = document.getElementById("senha2").value;

    if (nome.length < 2) return mostrarMensagem("Por favor, digite o seu nome.", "erro");
    if (senha.length < 6) return mostrarMensagem("Sua senha precisa ter pelo menos 6 caracteres.", "erro");
    if (senha !== senha2) return mostrarMensagem("As senhas digitadas não são iguais. Confira e tente novamente.", "erro");

    botaoOcupado(botao, true, "Criar conta");
    const { data, error } = await cadastrar(nome, email, senha);

    if (error) {
      mostrarMensagem(traduzirErro(error), "erro");
      botaoOcupado(botao, false, "Criar conta");
    } else if (data.session) {
      // Confirmação de e-mail desligada: já entrou direto
      window.location.href = "agenda.html";
    } else {
      // Confirmação de e-mail ligada: precisa clicar no link do e-mail
      mostrarMensagem(
        "Conta criada com sucesso! Enviamos uma mensagem de confirmação para o seu e-mail. Clique no link dela e depois entre na agenda.",
        "sucesso"
      );
      botaoOcupado(botao, false, "Criar conta");
    }
  });
}

// --- Esqueci a senha ---
const formRecuperar = document.getElementById("form-recuperar");
if (formRecuperar) {
  formRecuperar.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = formRecuperar.querySelector("button[type=submit]");
    botaoOcupado(botao, true, "Enviar link");

    const email = document.getElementById("email").value.trim();
    const { error } = await pedirRecuperacao(email);

    if (error) {
      mostrarMensagem(traduzirErro(error), "erro");
    } else {
      // Mensagem propositalmente igual para qualquer e-mail (não revela se a conta existe)
      mostrarMensagem(
        "Pronto! Se este e-mail tiver uma conta, enviamos um link para você criar uma nova senha. Confira também a caixa de spam.",
        "sucesso"
      );
    }
    botaoOcupado(botao, false, "Enviar link");
  });
}

// --- Criar nova senha (página aberta pelo link do e-mail) ---
const formRedefinir = document.getElementById("form-redefinir");
if (formRedefinir) {
  formRedefinir.hidden = true; // só aparece se o link do e-mail for válido

  clienteSupabase.auth.onAuthStateChange((evento) => {
    if (evento === "PASSWORD_RECOVERY") formRedefinir.hidden = false;
  });

  // Se em 3 segundos o formulário não apareceu, o link não funcionou
  setTimeout(() => {
    if (formRedefinir.hidden) {
      mostrarMensagem(
        "Este link não é mais válido ou já expirou. Peça um novo em 'Esqueci minha senha', por favor.",
        "erro"
      );
    }
  }, 3000);

  formRedefinir.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = formRedefinir.querySelector("button[type=submit]");

    const senha = document.getElementById("senha").value;
    const senha2 = document.getElementById("senha2").value;
    if (senha.length < 6) return mostrarMensagem("Sua senha precisa ter pelo menos 6 caracteres.", "erro");
    if (senha !== senha2) return mostrarMensagem("As senhas digitadas não são iguais. Confira e tente novamente.", "erro");

    botaoOcupado(botao, true, "Salvar nova senha");
    const { error } = await salvarNovaSenha(senha);

    if (error) {
      mostrarMensagem(traduzirErro(error), "erro");
      botaoOcupado(botao, false, "Salvar nova senha");
    } else {
      mostrarMensagem("Senha alterada com sucesso! Estamos levando você para a agenda...", "sucesso");
      setTimeout(() => (window.location.href = "agenda.html"), 1500);
    }
  });
}

// --- Botão "Sair" da agenda ---
const botaoSair = document.getElementById("btn-sair");
if (botaoSair) botaoSair.addEventListener("click", sair);

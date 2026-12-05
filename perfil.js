/* ==========================================================
   perfil.js — Tela "Meu perfil": nome, foto, senha e papel
   (pedir para ser administrador / tornar-me membro)
   ========================================================== */

let perfilAtual = null; // { id, nome, email, avatar }

const elPerfil = {
  modal: document.getElementById("modal-perfil"),
  form: document.getElementById("form-perfil"),
  previa: document.getElementById("perfil-previa"),
  arquivo: document.getElementById("perfil-arquivo"),
  btnEscolher: document.getElementById("perfil-escolher-foto"),
  btnRemover: document.getElementById("perfil-remover-foto"),
  nome: document.getElementById("perfil-nome"),
  erro: document.getElementById("erro-perfil"),
  btnCancelar: document.getElementById("perfil-cancelar"),

  modalSenha: document.getElementById("modal-senha"),
  formSenha: document.getElementById("form-senha"),
  senhaAtual: document.getElementById("senha-atual"),
  senhaNova: document.getElementById("senha-nova"),
  senhaNova2: document.getElementById("senha-nova2"),
  erroSenha: document.getElementById("erro-senha"),
  btnCancelarSenha: document.getElementById("senha-cancelar"),
};

// undefined = não mexeu na foto; null = quer remover; texto = foto nova
let avatarEditado;

// ---------- A TELA ----------
function desenharPerfil() {
  el.titulo.textContent = "Meu perfil";
  const p = perfilAtual || { nome: "", email: "", avatar: null };
  const souAdmin = familiaAtual.funcao === "admin";

  let blocoPapel;
  let tituloPapel = "Seu papel na família";
  let blocoModo = "";

  if (modoPessoal()) {
    // ----- Agenda pessoal: não existe papel de família -----
    tituloPapel = "Sua agenda";
    blocoPapel = `
      <p>Você usa a <strong>agenda pessoal</strong>. Seus compromissos são só seus: ninguém mais consegue vê-los.</p>
      <button class="btn btn-secundario" type="button" data-perfil="usar-familiar">👨‍👩‍👧 Quero usar uma agenda familiar</button>
      <p class="dica">Seus compromissos pessoais ficam guardados. Você pode voltar a usá-los quando quiser.</p>`;
  } else if (souAdmin) {
    const temOutroAdmin = familiaAtual.membros.some(
      (m) => m.funcao === "admin" && m.usuarioId !== familiaAtual.meuId
    );
    blocoPapel = `
      <p>Você é <strong>administrador</strong> desta família.</p>
      ${
        temOutroAdmin
          ? '<button class="btn btn-secundario" type="button" data-perfil="virar-membro">Tornar-me membro</button>'
          : '<p class="dica">Para se tornar membro, outra pessoa precisa ser administradora. Aprove um pedido na tela Família.</p>'
      }`;
  } else if (familiaAtual.meuPedidoEm) {
    blocoPapel = `
      <p>Você é <strong>membro</strong> desta família.</p>
      <p class="dica">⏳ Seu pedido para ser administrador foi enviado e aguarda a resposta de um administrador.</p>
      <button class="btn btn-secundario" type="button" data-perfil="cancelar-pedido">Cancelar pedido</button>`;
  } else {
    blocoPapel = `
      <p>Você é <strong>membro</strong> desta família.</p>
      <button class="btn btn-secundario" type="button" data-perfil="pedir-admin">Pedir para ser administrador</button>`;
  }

  if (!modoPessoal()) {
    blocoModo = `
      <h3 class="secao-titulo">Modo da agenda</h3>
      <div class="perfil-papel">
        <p>Você usa a <strong>agenda familiar</strong>.</p>
        <button class="btn btn-secundario" type="button" data-perfil="usar-pessoal">👤 Usar somente a agenda pessoal</button>
        <p class="dica">Você sai da família (ela continua existindo para os outros) e passa a ter uma agenda só sua e privada.</p>
      </div>`;
  }

  el.conteudo.innerHTML = `
    <div class="perfil-cabecalho">
      ${avatarHTML(p.nome, p.avatar, "avatar-grande")}
      <h3>${escaparHTML(p.nome)}</h3>
      <small>${escaparHTML(p.email || "")}</small>
    </div>

    <div class="perfil-acoes">
      <button class="btn btn-primario" type="button" data-perfil="editar">✏️ Editar perfil</button>
      <button class="btn btn-secundario" type="button" data-perfil="senha">🔑 Alterar senha</button>
    </div>

    <h3 class="secao-titulo">${tituloPapel}</h3>
    <div class="perfil-papel">${blocoPapel}</div>
    ${blocoModo}`;
}

// ---------- EDITAR PERFIL ----------
function mostrarErroPerfil(texto) {
  elPerfil.erro.textContent = texto;
  elPerfil.erro.hidden = !texto;
}

function atualizarPrevia() {
  const foto = avatarEditado === undefined ? perfilAtual.avatar : avatarEditado;
  elPerfil.previa.innerHTML = conteudoDoAvatar(elPerfil.nome.value || perfilAtual.nome, foto);
}

function abrirEditarPerfil() {
  avatarEditado = undefined;
  elPerfil.nome.value = perfilAtual.nome;
  mostrarErroPerfil("");
  atualizarPrevia();
  elPerfil.modal.showModal();
}

// Corta a foto em quadrado e reduz para 192x192 (fica leve para guardar)
function reduzirImagem(arquivo, tamanho = 192) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.width, img.height);
      const tela = document.createElement("canvas");
      tela.width = tamanho;
      tela.height = tamanho;
      tela
        .getContext("2d")
        .drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tamanho, tamanho);
      URL.revokeObjectURL(url);
      resolve(tela.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("imagem"));
    };
    img.src = url;
  });
}

elPerfil.btnEscolher.addEventListener("click", () => elPerfil.arquivo.click());

elPerfil.arquivo.addEventListener("change", async () => {
  const arquivo = elPerfil.arquivo.files[0];
  elPerfil.arquivo.value = "";
  if (!arquivo) return;

  if (!arquivo.type.startsWith("image/")) {
    mostrarErroPerfil("Escolha um arquivo de imagem (foto).");
    return;
  }
  if (arquivo.size > 15 * 1024 * 1024) {
    mostrarErroPerfil("Esta imagem é grande demais. Escolha uma de até 15 MB.");
    return;
  }
  try {
    avatarEditado = await reduzirImagem(arquivo);
    mostrarErroPerfil("");
    atualizarPrevia();
  } catch (erro) {
    mostrarErroPerfil("Não foi possível abrir esta imagem. Tente uma foto em JPG ou PNG.");
  }
});

elPerfil.btnRemover.addEventListener("click", () => {
  avatarEditado = null;
  atualizarPrevia();
});

elPerfil.nome.addEventListener("input", atualizarPrevia);
elPerfil.btnCancelar.addEventListener("click", () => elPerfil.modal.close());

elPerfil.form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const nome = elPerfil.nome.value.trim();
  if (nome.length < 2) return mostrarErroPerfil("Por favor, digite o seu nome (mínimo de 2 letras).");
  if (nome.length > 50) return mostrarErroPerfil("O nome pode ter no máximo 50 letras.");

  const campos = { nome };
  if (avatarEditado !== undefined) campos.avatar = avatarEditado;

  const botao = elPerfil.form.querySelector("button[type=submit]");
  botaoOcupado(botao, true, "Salvar");
  const { error } = await atualizarMeuPerfil(perfilAtual.id, campos);
  botaoOcupado(botao, false, "Salvar");

  if (error) return mostrarErroPerfil(textoDeErro(error));

  perfilAtual.nome = nome;
  if (avatarEditado !== undefined) perfilAtual.avatar = avatarEditado;
  estado.nomeCurto = nome.split(" ")[0];
  // Guarda o nome também na conta (se falhar, não atrapalha)
  clienteSupabase.auth.updateUser({ data: { nome } }).catch(() => {});

  elPerfil.modal.close();
  await atualizarPainelFamilia();
  render();
  mostrarToast("✅ Perfil atualizado", "Suas alterações foram salvas.", false);
});

// ---------- ALTERAR SENHA ----------
function mostrarErroSenha(texto) {
  elPerfil.erroSenha.textContent = texto;
  elPerfil.erroSenha.hidden = !texto;
}

function abrirAlterarSenha() {
  elPerfil.formSenha.reset();
  mostrarErroSenha("");
  elPerfil.modalSenha.showModal();
}

elPerfil.btnCancelarSenha.addEventListener("click", () => elPerfil.modalSenha.close());

elPerfil.formSenha.addEventListener("submit", async (e) => {
  e.preventDefault();

  const atual = elPerfil.senhaAtual.value;
  const nova = elPerfil.senhaNova.value;
  const nova2 = elPerfil.senhaNova2.value;

  if (nova.length < 6) return mostrarErroSenha("A nova senha precisa ter pelo menos 6 caracteres.");
  if (nova !== nova2) return mostrarErroSenha("As senhas novas digitadas não são iguais. Confira e tente novamente.");
  if (nova === atual) return mostrarErroSenha("A nova senha precisa ser diferente da atual.");

  const botao = elPerfil.formSenha.querySelector("button[type=submit]");
  botaoOcupado(botao, true, "Salvar nova senha");

  // Confere a senha atual antes de trocar
  const confere = await entrar(perfilAtual.email, atual);
  if (confere.error) {
    botaoOcupado(botao, false, "Salvar nova senha");
    return mostrarErroSenha("A senha atual não confere. Tente novamente, por favor.");
  }

  const { error } = await salvarNovaSenha(nova);
  botaoOcupado(botao, false, "Salvar nova senha");
  if (error) return mostrarErroSenha(traduzirErro(error));

  elPerfil.modalSenha.close();
  mostrarToast("✅ Senha alterada", "Sua nova senha já está valendo.", false);
});

// ---------- PAPEL NA FAMÍLIA ----------
async function depoisDeMudarPapel() {
  await recarregarMinhaFuncao();
  await atualizarPainelFamilia();
  render();
}

document.addEventListener("click", async (e) => {
  const botao = e.target.closest("[data-perfil]");
  if (!botao) return;
  const acao = botao.dataset.perfil;

  if (acao === "usar-familiar") {
    const confirmado = await confirmar({
      titulo: "Usar uma agenda familiar?",
      mensagem: "Você vai criar uma família ou entrar em uma com um código de convite. Seus compromissos pessoais continuam guardados e privados.",
      textoOk: "Continuar",
    });
    if (!confirmado) return;
    const { error } = await definirModoAgenda("familiar");
    if (error) return mostrarErroApp(textoDeErro(error));
    window.location.href = "familia.html";
    return;
  }

  if (acao === "usar-pessoal") {
    const sozinho = familiaAtual.funcao === "admin" && familiaAtual.membros.length === 1;
    const confirmado = await confirmar({
      titulo: sozinho ? "Apagar a família e usar a agenda pessoal?" : "Sair da família e usar a agenda pessoal?",
      mensagem: sozinho
        ? "Você é a única pessoa aqui. Isso vai APAGAR a família e todas as tarefas dela. Depois você terá uma agenda pessoal, vazia e privada."
        : "Você deixará de ver a agenda da família e passará a ter uma agenda só sua, vazia e privada. A família continua existindo para os outros.",
      textoOk: "Sair e usar a agenda pessoal",
      perigo: true,
    });
    if (!confirmado) return;
    const saida = await sairDaFamilia();
    if (saida.error) return mostrarErroApp(textoDeErro(saida.error));
    const { error } = await definirModoAgenda("pessoal");
    if (error) {
      mostrarErroApp(textoDeErro(error));
      window.location.href = "familia.html"; // saiu da família, mas o modo não mudou: recomeça por lá
      return;
    }
    window.location.href = "agenda.html";
    return;
  }

  if (acao === "editar") return abrirEditarPerfil();
  if (acao === "senha") return abrirAlterarSenha();

  if (acao === "pedir-admin") {
    const confirmado = await confirmar({
      titulo: "Pedir para ser administrador?",
      mensagem: "Um administrador da família vai receber o seu pedido e decidir se aprova.",
      textoOk: "Enviar pedido",
    });
    if (!confirmado) return;
    const { error } = await pedirParaSerAdmin();
    if (error) mostrarErroApp(textoDeErro(error));
    else mostrarToast("✅ Pedido enviado", "Agora é só aguardar a resposta.", false);
    return depoisDeMudarPapel();
  }

  if (acao === "cancelar-pedido") {
    const { error } = await cancelarPedidoAdmin();
    if (error) mostrarErroApp(textoDeErro(error));
    else mostrarToast("Pedido cancelado", "Você continua como membro.", false);
    return depoisDeMudarPapel();
  }

  if (acao === "virar-membro") {
    const confirmado = await confirmar({
      titulo: "Tornar-me membro?",
      mensagem: "Você deixará de ser administrador e não poderá mais gerenciar membros nem o código de convite.",
      textoOk: "Tornar-me membro",
      perigo: true,
    });
    if (!confirmado) return;
    const { error } = await virarMembro();
    if (error) mostrarErroApp(textoDeErro(error));
    else mostrarToast("Papel alterado", "Agora você é membro da família.", false);
    return depoisDeMudarPapel();
  }
});

/* ==========================================================
   familia-painel.js — O cartão "Família" dentro da agenda
   (nome, código de convite, membros, ações de administrador)
   ========================================================== */

// Guarda o que sabemos da família REAL da pessoa logada
const familiaAtual = {
  id: null,
  nome: "",
  funcao: "membro",
  meuId: null,
  membros: [],
};

const elFam = {
  nome: document.getElementById("nome-familia"),
  blocoCodigo: document.getElementById("bloco-codigo"),
  codigo: document.getElementById("codigo-convite"),
  btnCopiar: document.getElementById("btn-copiar-codigo"),
  lista: document.getElementById("lista-membros"),
  acoesAdmin: document.getElementById("acoes-admin"),
  btnNovoCodigo: document.getElementById("btn-novo-codigo"),
  btnRenomear: document.getElementById("btn-renomear"),
  btnSair: document.getElementById("btn-sair-familia"),
};

// Carrega a família. Se a pessoa não tem família, manda para familia.html.
async function carregarPainelFamilia() {
  const { data: sessao } = await clienteSupabase.auth.getSession();
  familiaAtual.meuId = sessao.session.user.id;

  const minha = await buscarMinhaFamilia();

  // Não deu para saber (sem conexão, por exemplo): mostra a tela de "sem conexão"
  
  

  // Não tem família: vai para a tela de criar ou entrar em uma
  if (!minha) {
    window.location.href = "familia.html";
    return null;
  }

  familiaAtual.id = minha.familia.id;
  familiaAtual.nome = minha.familia.nome;
  familiaAtual.funcao = minha.funcao;

  await atualizarPainelFamilia();
  return familiaAtual;
}

// Desenha (ou redesenha) o cartão da família
async function atualizarPainelFamilia() {
  const souAdmin = familiaAtual.funcao === "admin";

  elFam.nome.textContent = "👨‍👩‍👧 " + familiaAtual.nome;
  familiaAtual.membros = await buscarMembros(familiaAtual.id);

  elFam.lista.innerHTML = familiaAtual.membros
    .map((m) => {
      const souEu = m.usuarioId === familiaAtual.meuId;
      const papel = m.funcao === "admin" ? "Admin" : "Membro";
      const botaoRemover =
        souAdmin && !souEu
          ? `<button class="btn-icone" data-remover="${m.usuarioId}" aria-label="Remover ${escaparHTML(m.nome)}">✖</button>`
          : "";
      return `<li class="membro">
        <div class="avatar avatar-mini">${escaparHTML(m.nome.charAt(0).toUpperCase())}</div>
        <span class="nome">${escaparHTML(m.nome)}${souEu ? " (você)" : ""}</span>
        <span class="papel">${papel}</span>
        ${botaoRemover}
      </li>`;
    })
    .join("");

  // O código e as ações de administração só aparecem para administradores
  elFam.blocoCodigo.hidden = !souAdmin;
  elFam.acoesAdmin.hidden = !souAdmin;

  if (souAdmin) {
    const { data } = await buscarCodigoConvite();
    elFam.codigo.textContent = data || "--------";
  }
}

// ---------- CLIQUES ----------

// Remover membro (botão ✖ de cada linha)
elFam.lista.addEventListener("click", async (e) => {
  const botao = e.target.closest("[data-remover]");
  if (!botao) return;

  const membro = familiaAtual.membros.find((m) => m.usuarioId === botao.dataset.remover);
  const nome = membro ? membro.nome : "este membro";

  const confirmado = await confirmar({
    titulo: "Remover da família?",
    mensagem: `${nome} deixará de ver a agenda da família.`,
    textoOk: "Remover",
    perigo: true,
  });
  if (!confirmado) return;

  const { error } = await removerMembro(botao.dataset.remover);
  if (error) mostrarErroApp(textoDeErro(error));
  else await atualizarPainelFamilia();
});

// Copiar código
elFam.btnCopiar.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(elFam.codigo.textContent);
    elFam.btnCopiar.textContent = "Copiado!";
  } catch (erro) {
    elFam.btnCopiar.textContent = "Copie à mão";
  }
  setTimeout(() => (elFam.btnCopiar.textContent = "Copiar"), 2000);
});

// Gerar novo código
elFam.btnNovoCodigo.addEventListener("click", async () => {
  const confirmado = await confirmar({
    titulo: "Gerar novo código?",
    mensagem: "O código antigo deixará de funcionar. Quem ainda não entrou precisará do novo.",
    textoOk: "Gerar novo código",
  });
  if (!confirmado) return;

  const { error } = await gerarNovoCodigo();
  if (error) mostrarErroApp(textoDeErro(error));
  else await atualizarPainelFamilia();
});

// Renomear família
elFam.btnRenomear.addEventListener("click", async () => {
  const novoNome = await perguntarTexto({
    titulo: "Renomear família",
    rotulo: "Novo nome da família",
    valorInicial: familiaAtual.nome,
    textoOk: "Salvar",
  });
  if (novoNome === null) return; // cancelou

  const { error } = await renomearFamilia(novoNome);
  if (error) {
    mostrarErroApp(textoDeErro(error));
  } else {
    familiaAtual.nome = novoNome;
    await atualizarPainelFamilia();
  }
});

// Sair da família
elFam.btnSair.addEventListener("click", async () => {
  const sozinho = familiaAtual.funcao === "admin" && familiaAtual.membros.length === 1;

  const confirmado = await confirmar({
    titulo: sozinho ? "Apagar a família?" : "Sair da família?",
    mensagem: sozinho
      ? "Você é o único membro. Sair vai APAGAR a família e todos os eventos dela."
      : "Você deixará de ver a agenda desta família.",
    textoOk: sozinho ? "Apagar tudo e sair" : "Sair",
    perigo: true,
  });
  if (!confirmado) return;

  const { error } = await sairDaFamilia();
  if (error) mostrarErroApp(textoDeErro(error));
  else window.location.href = "familia.html";
});
// Tela mostrada quando não foi possível carregar a agenda (sem conexão)
function mostrarTelaSemConexao() {
  const area = document.getElementById("visao-conteudo");
  const titulo = document.getElementById("titulo-periodo");
  if (titulo) titulo.textContent = "Sem conexão";
  if (!area) return;

  area.innerHTML = `<div class="vazio">
    <p style="font-size:40px">📡</p>
    <p><strong>Não foi possível carregar a agenda agora.</strong></p>
    <p>Verifique a internet e tente de novo.</p>
    <p><button class="btn btn-primario" id="btn-tentar-de-novo" type="button">Tentar de novo</button></p>
  </div>`;

  document.getElementById("btn-tentar-de-novo").addEventListener("click", () => location.reload());
  window.addEventListener("online", () => location.reload()); // voltou a internet: recarrega sozinho
}
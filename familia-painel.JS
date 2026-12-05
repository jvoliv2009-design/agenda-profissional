/* ==========================================================
   familia-painel.js — Dados da família e a tela "Família"
   (nome, código de convite, membros, pedidos de administrador)
   Também guarda as ferramentas de avatar (foto ou inicial).
   ========================================================== */

// Guarda o que sabemos da família REAL da pessoa logada
const familiaAtual = {
  id: null,
  nome: "",
  funcao: "membro",
  meuId: null,
  membros: [],
  codigo: "",
  pedidos: [],        // (só para administradores) membros que pediram para ser admin
  meuPedidoEm: null,  // quando EU pedi para ser admin (ou null)
};

// Modo da agenda desta conta: "familiar" (como sempre foi) ou "pessoal" (só a pessoa).
// Na agenda pessoal NÃO existe família: familiaAtual.id fica vazio e a pessoa é
// o único "membro". Assim o resto do app continua funcionando sem mudanças.
const agendaModo = { pessoal: false };
function modoPessoal() {
  return agendaModo.pessoal;
}

// Descobre qual é o modo desta conta. Devolve "pessoal", "familiar" ou null
// (null = já mandamos a pessoa para outra tela ou mostramos "sem conexão").
async function descobrirModoDaAgenda() {
  const r = await buscarModoAgenda();
  if (r.erro) {
    mostrarTelaSemConexao();
    return null;
  }
  if (r.modo === "pessoal" || r.modo === "familiar") return r.modo;

  // Ainda não escolheu. Quem JÁ tem família continua no modo familiar, sem perguntar nada.
  const minha = await buscarMinhaFamilia();
  if (minha && minha.erro) {
    mostrarTelaSemConexao();
    return null;
  }
  if (minha) {
    await definirModoAgenda("familiar"); // só registra a escolha; se falhar, tudo continua igual
    return "familiar";
  }

  window.location.href = "modo.html"; // conta nova: escolher entre agenda pessoal e familiar
  return null;
}

// Na agenda pessoal, a própria pessoa é a única "integrante"
function atualizarMembroPessoal() {
  const p = typeof perfilAtual !== "undefined" && perfilAtual ? perfilAtual : null;
  familiaAtual.membros = [
    { id: null, usuarioId: familiaAtual.meuId, funcao: "membro", pedidoAdminEm: null, nome: p ? p.nome : "Você", avatar: p ? p.avatar : null },
  ];
  familiaAtual.pedidos = [];
  familiaAtual.codigo = "";
  familiaAtual.meuPedidoEm = null;
  atualizarContadorFamilia();
}

// ---------- AVATAR (foto ou inicial do nome) ----------
// A foto é guardada como texto (data:image/...). Só aceitamos esse formato.
const AVATAR_VALIDO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function avatarSeguro(avatar) {
  if (typeof avatar !== "string" || avatar.length > 300000) return null;
  return AVATAR_VALIDO.test(avatar) ? avatar : null;
}

// O que vai DENTRO do círculo: a foto, ou a primeira letra do nome
function conteudoDoAvatar(nome, avatar) {
  const foto = avatarSeguro(avatar);
  if (foto) return `<img src="${foto}" alt="">`;
  return escaparHTML(String(nome || "?").trim().charAt(0).toUpperCase() || "?");
}

function avatarHTML(nome, avatar, classe) {
  return `<div class="avatar ${classe || ""}">${conteudoDoAvatar(nome, avatar)}</div>`;
}

// ---------- CARREGAR ----------

// Carrega a família. Se a pessoa não tem família, manda para familia.html.
async function carregarPainelFamilia() {
  const { data: sessao } = await clienteSupabase.auth.getSession();
  familiaAtual.meuId = sessao.session.user.id;

  const minha = await buscarMinhaFamilia();

  // Não deu para saber (sem conexão, por exemplo): mostra a tela de "sem conexão"
  if (minha && minha.erro) {
    mostrarTelaSemConexao();
    return null;
  }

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

// Atualiza os dados (membros, pedidos, código). Quem desenha a tela é o render().
async function atualizarPainelFamilia() {
  if (modoPessoal()) {
    atualizarMembroPessoal();
    return;
  }
  const membros = await buscarMembros(familiaAtual.id);
  if (membros !== null) familiaAtual.membros = membros; // se falhou, mantém o que já tinha

  const eu = familiaAtual.membros.find((m) => m.usuarioId === familiaAtual.meuId);
  familiaAtual.meuPedidoEm = eu ? eu.pedidoAdminEm : null;

  const souAdmin = familiaAtual.funcao === "admin";
  familiaAtual.pedidos = souAdmin
    ? familiaAtual.membros.filter((m) => m.funcao === "membro" && m.pedidoAdminEm)
    : [];

  if (souAdmin) {
    const { data } = await buscarCodigoConvite();
    familiaAtual.codigo = data || "";
  } else {
    familiaAtual.codigo = "";
  }

  atualizarContadorFamilia();
}

// Depois de mudar de papel, confere no banco qual é o meu papel agora
async function recarregarMinhaFuncao() {
  const minha = await buscarMinhaFamilia();
  if (minha && !minha.erro) {
    familiaAtual.funcao = minha.funcao;
    familiaAtual.nome = minha.familia.nome;
  }
}

// Bolinha de aviso no menu: quantos pedidos de administrador esperam resposta
function atualizarContadorFamilia() {
  const bolinha = document.getElementById("familia-contador");
  if (!bolinha) return;
  const n = familiaAtual.pedidos.length;
  bolinha.textContent = String(n);
  bolinha.hidden = n === 0;
}

// ---------- A TELA "FAMÍLIA" ----------
function desenharFamilia() {
  el.titulo.textContent = "Família";
  const souAdmin = familiaAtual.funcao === "admin";

  const codigo = souAdmin
    ? `<div class="codigo-convite">
         <div><small>Código de convite</small><br><strong>${escaparHTML(familiaAtual.codigo || "--------")}</strong></div>
         <button class="btn btn-secundario btn-pequeno" type="button" data-fam="copiar-codigo">Copiar</button>
       </div>`
    : "";

  const pedidos =
    souAdmin && familiaAtual.pedidos.length > 0
      ? `<h3 class="secao-titulo">🙋 Pedidos de administrador (${familiaAtual.pedidos.length})</h3>
         <ul class="membros">${familiaAtual.pedidos
           .map(
             (m) => `<li class="membro">
               ${avatarHTML(m.nome, m.avatar, "avatar-mini")}
               <span class="nome">${escaparHTML(m.nome)}</span>
               <button class="btn btn-primario btn-pequeno" type="button" data-fam="aprovar" data-id="${m.usuarioId}">Aprovar</button>
               <button class="btn btn-secundario btn-pequeno" type="button" data-fam="recusar" data-id="${m.usuarioId}">Recusar</button>
             </li>`
           )
           .join("")}</ul>`
      : "";

  const membros = familiaAtual.membros
    .map((m) => {
      const souEu = m.usuarioId === familiaAtual.meuId;
      const papel = m.funcao === "admin" ? "Admin" : "Membro";
      // O banco só remove quem é "membro" (administradores não são removidos por aqui)
      const botaoRemover =
        souAdmin && !souEu && m.funcao === "membro"
          ? `<button class="btn-icone" type="button" data-fam="remover" data-id="${m.usuarioId}" aria-label="Remover ${escaparHTML(m.nome)}">✖</button>`
          : "";
      return `<li class="membro">
        ${avatarHTML(m.nome, m.avatar, "avatar-mini")}
        <span class="nome">${escaparHTML(m.nome)}${souEu ? " (você)" : ""}</span>
        <span class="papel">${papel}</span>
        ${botaoRemover}
      </li>`;
    })
    .join("");

  const acoesAdmin = souAdmin
    ? `<div class="acoes-familia">
         <button class="btn btn-secundario btn-pequeno" type="button" data-fam="novo-codigo">Novo código</button>
         <button class="btn btn-secundario btn-pequeno" type="button" data-fam="renomear">Renomear</button>
       </div>`
    : "";

  el.conteudo.innerHTML = `
    <h3 class="secao-titulo">👨‍👩‍👧 ${escaparHTML(familiaAtual.nome)}</h3>
    ${codigo}
    ${pedidos}
    <h3 class="secao-titulo">Membros (${familiaAtual.membros.length})</h3>
    <ul class="membros">${membros}</ul>
    ${acoesAdmin}
    <p><button class="btn btn-perigo btn-pequeno" type="button" data-fam="sair">Sair da família</button></p>`;
}

// ---------- CLIQUES DA TELA "FAMÍLIA" ----------
document.addEventListener("click", async (e) => {
  const botao = e.target.closest("[data-fam]");
  if (!botao) return;
  const acao = botao.dataset.fam;
  const id = botao.dataset.id;

  // Copiar o código
  if (acao === "copiar-codigo") {
    try {
      await navigator.clipboard.writeText(familiaAtual.codigo);
      botao.textContent = "Copiado!";
    } catch (erro) {
      botao.textContent = "Copie à mão";
    }
    setTimeout(() => {
      if (botao.isConnected) botao.textContent = "Copiar";
    }, 2000);
    return;
  }

  // Gerar novo código
  if (acao === "novo-codigo") {
    const confirmado = await confirmar({
      titulo: "Gerar novo código?",
      mensagem: "O código antigo deixará de funcionar. Quem ainda não entrou precisará do novo.",
      textoOk: "Gerar novo código",
    });
    if (!confirmado) return;
    const { error } = await gerarNovoCodigo();
    if (error) mostrarErroApp(textoDeErro(error));
    await atualizarPainelFamilia();
    render();
    return;
  }

  // Renomear a família
  if (acao === "renomear") {
    const novoNome = await perguntarTexto({
      titulo: "Renomear família",
      rotulo: "Novo nome da família",
      valorInicial: familiaAtual.nome,
      textoOk: "Salvar",
    });
    if (novoNome === null) return; // cancelou
    const { error } = await renomearFamilia(novoNome);
    if (error) mostrarErroApp(textoDeErro(error));
    else familiaAtual.nome = novoNome;
    await atualizarPainelFamilia();
    render();
    return;
  }

  // Remover um membro
  if (acao === "remover") {
    const membro = familiaAtual.membros.find((m) => m.usuarioId === id);
    const nome = membro ? membro.nome : "este membro";
    const confirmado = await confirmar({
      titulo: "Remover da família?",
      mensagem: `${nome} deixará de ver a agenda da família.`,
      textoOk: "Remover",
      perigo: true,
    });
    if (!confirmado) return;
    const { error } = await removerMembro(id);
    if (error) mostrarErroApp(textoDeErro(error));
    await atualizarPainelFamilia();
    render();
    return;
  }

  // Aprovar ou recusar pedido de administrador
  if (acao === "aprovar" || acao === "recusar") {
    const aprovar = acao === "aprovar";
    const membro = familiaAtual.membros.find((m) => m.usuarioId === id);
    const nome = membro ? membro.nome : "esta pessoa";
    const confirmado = await confirmar({
      titulo: aprovar ? "Aprovar pedido?" : "Recusar pedido?",
      mensagem: aprovar
        ? `${nome} passará a ser administradora da família e poderá gerenciar membros e o código de convite.`
        : `${nome} continuará como membro.`,
      textoOk: aprovar ? "Aprovar" : "Recusar",
    });
    if (!confirmado) return;
    const { error } = await responderPedidoAdmin(id, aprovar);
    if (error) mostrarErroApp(textoDeErro(error));
    else mostrarToast(aprovar ? "✅ Pedido aprovado" : "Pedido recusado", nome, false);
    await atualizarPainelFamilia();
    render();
    return;
  }

  // Sair da família
  if (acao === "sair") {
    const sozinho = familiaAtual.funcao === "admin" && familiaAtual.membros.length === 1;
    const confirmado = await confirmar({
      titulo: sozinho ? "Apagar a família?" : "Sair da família?",
      mensagem: sozinho
        ? "Você é a única pessoa aqui. Sair vai APAGAR a família e todas as tarefas dela."
        : "Você deixará de ver a agenda desta família.",
      textoOk: sozinho ? "Apagar tudo e sair" : "Sair",
      perigo: true,
    });
    if (!confirmado) return;
    const { error } = await sairDaFamilia();
    if (error) mostrarErroApp(textoDeErro(error));
    else window.location.href = "familia.html";
  }
});

// ---------- TELA DE SEM CONEXÃO ----------
// Mostrada quando não foi possível carregar a agenda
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

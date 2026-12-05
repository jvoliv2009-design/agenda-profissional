/* ==========================================================
   agenda.js — A lógica da tela da agenda
   ========================================================== */

// ---------- 1. ESTADO ----------
const estado = {
  visao: "inicio",       // inicio, mes, semana, dia, proximos, avisos, ranking, familia, perfil, ajuda ou busca
  visaoAntes: "inicio",  // para onde voltar quando a busca for limpa
  dataRef: new Date(),   // a data que estamos olhando
  eventos: [],           // vem do banco
  ranking: [],           // vem do banco
  editandoId: null,      // se estamos editando, o id da tarefa
  busca: "",             // texto digitado na busca
  nomeCurto: "",         // primeiro nome de quem está usando
};

// ---------- 2. ELEMENTOS DA PÁGINA ----------
const el = {
  titulo: document.getElementById("titulo-periodo"),
  conteudo: document.getElementById("visao-conteudo"),
  setaAnterior: document.getElementById("btn-anterior"),
  setaProximo: document.getElementById("btn-proximo"),
  btnHoje: document.getElementById("btn-hoje"),
  avatar: document.getElementById("avatar"),
  nomeUsuario: document.getElementById("nome-usuario"),
  funcaoUsuario: document.getElementById("funcao-usuario"),
  campoBusca: document.getElementById("campo-busca"),
  filtroStatus: document.getElementById("filtro-status"),
  modal: document.getElementById("modal-evento"),
  form: document.getElementById("form-evento"),
  tituloModal: document.getElementById("titulo-modal"),
  erro: document.getElementById("erro-form"),
  campoTitulo: document.getElementById("titulo"),
  campoData: document.getElementById("data"),
  campoHora: document.getElementById("hora"),
  campoLocal: document.getElementById("local"),
  campoCategoria: document.getElementById("categoria"),
  campoPrioridade: document.getElementById("prioridade"),
  campoDescricao: document.getElementById("descricao"),
};

// ---------- 3. FUNÇÕES DE APOIO ----------
// "familiaAtual" vem do arquivo familia-painel.JS (família e membros reais)

function nomeDoMembro(id) {
  const membro = familiaAtual.membros.find((m) => m.usuarioId === id);
  return membro ? membro.nome : "Ex-membro";
}

function souAdmin() {
  return familiaAtual.funcao === "admin";
}

// Só controlam o que MOSTRAMOS. Quem decide de verdade é o banco.
// Editar: só quem criou, e só enquanto estiver pendente.
function podeEditar(ev) {
  return !ev.concluido && ev.criadoPor === familiaAtual.meuId;
}
// Excluir: quem criou, ou um administrador; só enquanto estiver pendente.
function podeExcluir(ev) {
  return !ev.concluido && (souAdmin() || ev.criadoPor === familiaAtual.meuId);
}

function dataDeHoje() {
  return paraISO(new Date());
}

function ordenar(lista) {
  return [...lista].sort((a, b) => {
    const chaveA = a.data + " " + (a.horario || "00:00");
    const chaveB = b.data + " " + (b.horario || "00:00");
    return chaveA.localeCompare(chaveB);
  });
}

function eventosDoDia(iso) {
  return ordenar(estado.eventos.filter((e) => e.data === iso));
}

// Tira acentos e põe em minúsculas: "Médico" -> "medico"
function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

// Busca tarefas e ranking no banco e guarda no estado.
// Se a busca falhar (sem internet), MANTÉM o que já estava na tela.
async function recarregarTudo() {
  // Agenda pessoal: só os compromissos da própria pessoa, e não existe ranking
  if (modoPessoal()) {
    const eventos = await buscarEventosPessoais();
    if (eventos !== null) estado.eventos = eventos;
    estado.ranking = [];
    atualizarAvisos();
    return;
  }

  const [eventos, ranking] = await Promise.all([
    buscarEventos(familiaAtual.id),
    buscarRanking(),
  ]);
  if (eventos !== null) estado.eventos = eventos;
  if (ranking !== null) estado.ranking = ranking;
  atualizarAvisos();
}

// Devolve o emoji da categoria (ou 📌 se não encontrar)
function emojiDaCategoria(id) {
  const categoria = CONFIG.categorias.find((c) => c.id === id);
  return categoria && categoria.emoji ? categoria.emoji : "📌";
}

function textoTarefasConcluidas(n) {
  return `${n} ${n === 1 ? "tarefa concluída" : "tarefas concluídas"}`;
}

// ---------- 4. O CARTÃO DE TAREFA ----------
function cartaoEvento(ev, mostrarData) {
  const categoria = CONFIG.categorias.find((c) => c.id === ev.categoria);
  const prioridade = CONFIG.prioridades.find((p) => p.id === ev.prioridade);
  const hora = ev.horario || "Dia todo";

  let textoData = "";
  if (mostrarData) {
    const d = deISO(ev.data);
    const ano = d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "";
    textoData = `<br><small>${d.getDate()} ${MESES_CURTOS[d.getMonth()]}${ano}</small>`;
  }

  const local = ev.local ? `<p>📍 ${escaparHTML(ev.local)}</p>` : "";
  const descricao = ev.descricao ? `<p>${escaparHTML(ev.descricao)}</p>` : "";
  const quemFez = ev.concluido
    ? `<small> • Concluída por ${escaparHTML(nomeDoMembro(ev.concluidoPor))}</small>`
    : "";
  // Na agenda pessoal tudo é da própria pessoa: não precisa dizer quem criou
  const rodape = modoPessoal()
    ? ""
    : `<small>Criada por ${escaparHTML(nomeDoMembro(ev.criadoPor))}</small>${quemFez}`;

  const botoes = [];
  if (podeEditar(ev)) {
    botoes.push(`<button class="btn-icone" type="button" data-acao="editar" data-id="${ev.id}" aria-label="Editar">✏️</button>`);
  }
  if (podeExcluir(ev)) {
    botoes.push(`<button class="btn-icone" type="button" data-acao="excluir" data-id="${ev.id}" aria-label="Excluir">🗑️</button>`);
  }
  const acoes = botoes.length ? `<div class="evento-acoes">${botoes.join("")}</div>` : "";

  // Depois de concluída, o botão fica travado (não dá para reabrir)
  const botaoCheck = ev.concluido
    ? `<button class="check" type="button" disabled aria-label="Tarefa concluída">✓</button>`
    : `<button class="check" type="button" data-acao="concluir" data-id="${ev.id}" aria-label="Concluir tarefa">✓</button>`;

  return `
    <article class="evento cat-${escaparHTML(ev.categoria)} ${ev.concluido ? "concluido" : ""}">
      <div class="evento-hora">${hora}${textoData}</div>
      <div class="evento-corpo">
        <h3>${escaparHTML(ev.titulo)}</h3>
        ${local}
        ${descricao}
        <div class="evento-meta">
          <span class="etiqueta">${emojiDaCategoria(ev.categoria)} ${categoria ? categoria.nome : "Outros"}</span>
          <span class="prioridade prioridade-${escaparHTML(ev.prioridade)}">${prioridade ? prioridade.nome : ""}</span>
        </div>
        ${rodape}
      </div>
      <div class="evento-lateral">
        ${botaoCheck}
        ${acoes}
      </div>
    </article>`;
}

function listaDeCartoes(lista, mostrarData, textoVazio) {
  if (lista.length === 0) return textoVazio ? `<p class="vazio">${textoVazio}</p>` : "";
  return lista.map((e) => cartaoEvento(e, mostrarData)).join("");
}

// ---------- 5. AS TELAS (VISÕES) ----------

// ----- INÍCIO: o resumo do dia -----
function saudacao() {
  const hora = new Date().getHours();
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

function desenharInicio() {
  el.titulo.textContent = "Início";

  const hoje = dataDeHoje();
  const amanha = paraISO(somarDias(new Date(), 1));

  const deHoje = eventosDoDia(hoje);
  const feitasHoje = deHoje.filter((e) => e.concluido).length;
  const percentual = deHoje.length ? Math.round((feitasHoje / deHoje.length) * 100) : 0;

  const atrasadas = ordenar(estado.eventos.filter((e) => !e.concluido && e.data < hoje));
  let minhasNoMes;
  if (modoPessoal()) {
    // Sem ranking: contamos aqui mesmo, no mês (fuso de Brasília) em que cada tarefa foi concluída
    const mesAgora = mesAtualDaFamilia();
    minhasNoMes = estado.eventos.filter((e) => e.concluido && e.concluidoEm && mesDoMomento(e.concluidoEm) === mesAgora).length;
  } else {
    const meu = estado.ranking.find((r) => r.usuarioId === familiaAtual.meuId);
    minhasNoMes = meu ? meu.tarefas : 0;
  }

  const dataTexto = capitalizar(
    new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })
  );

  let html = `
    <div class="boas-vindas">
      <h3>${saudacao()}, ${escaparHTML(estado.nomeCurto)}! 👋</h3>
      <p>${dataTexto}</p>
    </div>

    <div class="resumo">
      <div class="resumo-item">
        <small>Concluídas hoje</small>
        <strong>${feitasHoje}/${deHoje.length}</strong>
        <div class="barra"><div class="barra-preenchida" style="width:${percentual}%"></div></div>
      </div>
      <div class="resumo-item ${atrasadas.length ? "alerta" : ""}">
        <small>Atrasadas</small>
        <strong>${atrasadas.length}</strong>
      </div>
      <div class="resumo-item">
        <small>Suas tarefas concluídas no mês</small>
        <strong>✅ ${minhasNoMes}</strong>
      </div>
    </div>

    <h3 class="secao-titulo">Hoje</h3>
    ${listaDeCartoes(deHoje, false, "Nada marcado para hoje. 😌")}

    <h3 class="secao-titulo">Amanhã</h3>
    ${listaDeCartoes(eventosDoDia(amanha), false, "Nada marcado para amanhã.")}`;

  if (atrasadas.length > 0) {
    html += `<h3 class="secao-titulo">⚠️ Atrasadas</h3>
      ${listaDeCartoes(atrasadas.slice(0, 5), true, "")}`;
    if (atrasadas.length > 5) {
      html += `<p class="vazio">e mais ${atrasadas.length - 5}. Use a busca com o filtro "Pendentes" para ver todas.</p>`;
    }
  }

  el.conteudo.innerHTML = html;
}

// ----- MÊS -----
function desenharMes() {
  const ano = estado.dataRef.getFullYear();
  const mes = estado.dataRef.getMonth();
  el.titulo.textContent = `${capitalizar(MESES[mes])} ${ano}`;

  const primeiroDia = new Date(ano, mes, 1);
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const espacoInicial = primeiroDia.getDay();
  const totalCelulas = Math.ceil((espacoInicial + diasNoMes) / 7) * 7;
  const hojeISO = dataDeHoje();

  let html = `<div class="grade semana-nomes">
    <span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span>
  </div><div class="grade">`;

  for (let i = 0; i < totalCelulas; i++) {
    const data = new Date(ano, mes, 1 - espacoInicial + i);
    const iso = paraISO(data);
    const foraDoMes = data.getMonth() !== mes;

    // Até 3 categorias do dia, cada uma com seu emoji
    const categorias = [...new Set(eventosDoDia(iso).map((e) => e.categoria))].slice(0, 3);
    const icones = categorias.length
      ? `<span class="pontinhos">${categorias
          .map((c) => `<i class="cat-${escaparHTML(c)}">${emojiDaCategoria(c)}</i>`)
          .join("")}</span>`
      : "";

    html += `<button class="dia ${foraDoMes ? "fora" : ""} ${iso === hojeISO ? "hoje" : ""}" type="button" data-dia="${iso}">
               ${data.getDate()}${icones}</button>`;
  }
  html += "</div>";

  html += `<ul class="legenda">${CONFIG.categorias
    .map((c) => `<li class="cat-${c.id}">${c.emoji} ${c.nome}</li>`)
    .join("")}</ul>`;

  el.conteudo.innerHTML = html;
}

// ----- SEMANA -----
function desenharSemana() {
  const inicio = somarDias(estado.dataRef, -estado.dataRef.getDay());
  const fim = somarDias(inicio, 6);
  el.titulo.textContent =
    `${inicio.getDate()} ${MESES_CURTOS[inicio.getMonth()]} – ` +
    `${fim.getDate()} ${MESES_CURTOS[fim.getMonth()]} ${fim.getFullYear()}`;

  const hojeISO = dataDeHoje();
  let html = "";
  for (let i = 0; i < 7; i++) {
    const data = somarDias(inicio, i);
    const iso = paraISO(data);
    html += `<section class="dia-bloco">
      <h3 class="dia-titulo ${iso === hojeISO ? "hoje" : ""}">
        ${DIAS_SEMANA[data.getDay()]}, ${data.getDate()} ${MESES_CURTOS[data.getMonth()]}</h3>
      ${listaDeCartoes(eventosDoDia(iso), false, "Sem compromissos")}
    </section>`;
  }
  el.conteudo.innerHTML = html;
}

// ----- DIA -----
function desenharDia() {
  const data = estado.dataRef;
  el.titulo.textContent =
    `${DIAS_SEMANA[data.getDay()]}, ${data.getDate()} de ${MESES[data.getMonth()]}`;
  el.conteudo.innerHTML = listaDeCartoes(
    eventosDoDia(paraISO(data)), false, "Nenhuma tarefa neste dia. Toque no + para criar uma."
  );
}

// ----- PRÓXIMOS -----
function desenharProximos() {
  el.titulo.textContent = "Próximos compromissos";
  const hoje = dataDeHoje();
  const lista = ordenar(estado.eventos.filter((e) => e.data >= hoje && !e.concluido)).slice(0, 20);
  el.conteudo.innerHTML = listaDeCartoes(lista, true, "Nenhum compromisso pela frente. 🎉");
}

// ----- RANKING: quem concluiu mais tarefas neste mês -----
function desenharRanking() {
  const mes = mesAtualDaFamilia();
  el.titulo.textContent = "Ranking do mês";

  const dias = diasParaFecharMes();
  const aviso =
    dias === 0
      ? "Último dia do mês! O ranking recomeça amanhã e o campeão será anunciado."
      : dias === 1
      ? "O mês fecha amanhã."
      : `Faltam ${dias} dias para o fim do mês.`;

  const lista = [...estado.ranking].sort((a, b) => b.tarefas - a.tarefas || a.nome.localeCompare(b.nome));
  const maximo = Math.max(1, ...lista.map((r) => r.tarefas));
  const total = lista.reduce((soma, r) => soma + r.tarefas, 0);
  const medalhas = ["🥇", "🥈", "🥉"];

  const linhas = lista
    .map((r) => {
      // posição: quem tem o mesmo número de tarefas fica na mesma colocação
      const posicao = lista.filter((o) => o.tarefas > r.tarefas).length;
      const medalha = r.tarefas > 0 ? medalhas[posicao] || "🏅" : "▫️";
      const largura = Math.round((r.tarefas / maximo) * 100);
      return `<div class="rank-linha">
        <span class="rank-pos">${medalha}</span>
        <div class="rank-info">
          <div class="rank-topo">
            <strong>${escaparHTML(r.nome)}${r.usuarioId === familiaAtual.meuId ? " (você)" : ""}</strong>
            <span class="contagem">✅ ${r.tarefas}</span>
          </div>
          <div class="barra"><div class="barra-preenchida" style="width:${largura}%"></div></div>
          <small>${textoTarefasConcluidas(r.tarefas)} neste mês</small>
        </div>
      </div>`;
    })
    .join("");

  // Histórico: o campeão de cada mês já fechado
  const mesesFechados = [...new Set(fechamentos.map((f) => f.mes))].sort().reverse().slice(0, 12);
  const historico = mesesFechados
    .map((m) => {
      const vencedores = fechamentos.filter((f) => f.mes === m && f.posicao === 1);
      if (vencedores.length === 0) return "";
      const nomes = vencedores.map((v) => escaparHTML(v.nome)).join(" e ");
      return `<div class="historico-linha">
        <span>🏆</span>
        <div>
          <strong>${nomeDoMes(m)}</strong><br>
          <small>${nomes}${vencedores.length > 1 ? " (empate)" : ""} — ${textoTarefasConcluidas(vencedores[0].tarefas)}</small>
        </div>
      </div>`;
    })
    .join("");

  el.conteudo.innerHTML = `
    <p class="aviso-mes">📅 ${nomeDoMes(mes)} • ${aviso}</p>

    <div class="resumo">
      <div class="resumo-item"><small>Tarefas concluídas no mês</small><strong>✅ ${total}</strong></div>
    </div>

    <h3 class="secao-titulo">Quem mais concluiu</h3>
    ${linhas || '<p class="vazio">Ainda não há tarefas concluídas neste mês.</p>'}

    <h3 class="secao-titulo">🏆 Campeões dos meses anteriores</h3>
    ${historico || '<p class="vazio">Quando o primeiro mês terminar, o campeão aparece aqui.</p>'}

    <p class="vazio">O ranking conta apenas quantas tarefas cada pessoa concluiu no mês. No fim do mês, o campeão é anunciado e o ranking recomeça do zero.</p>`;
}

// ----- BUSCA -----
function resultadosDaBusca() {
  const termos = normalizar(estado.busca).split(/\s+/).filter(Boolean);
  const situacao = el.filtroStatus.value;

  return estado.eventos.filter((ev) => {
    if (situacao === "pendentes" && ev.concluido) return false;
    if (situacao === "concluidas" && !ev.concluido) return false;
    if (termos.length === 0) return true;

    const categoria = CONFIG.categorias.find((c) => c.id === ev.categoria);
    const prioridade = CONFIG.prioridades.find((p) => p.id === ev.prioridade);
    const texto = normalizar(
      [
        ev.titulo,
        ev.descricao,
        ev.local,
        categoria ? categoria.nome : "",
        prioridade ? prioridade.nome : "",
        nomeDoMembro(ev.criadoPor),
        ev.concluidoPor ? nomeDoMembro(ev.concluidoPor) : "",
      ].join(" ")
    );
    // TODAS as palavras digitadas precisam aparecer
    return termos.every((t) => texto.includes(t));
  });
}

function desenharBusca() {
  const lista = resultadosDaBusca();
  el.titulo.textContent = `Resultados: ${lista.length}`;

  if (lista.length === 0) {
    const termo = estado.busca.trim();
    el.conteudo.innerHTML = `<p class="vazio">Nenhum resultado${
      termo ? ` para "${escaparHTML(termo)}"` : ""
    }.</p>`;
    return;
  }

  const hoje = dataDeHoje();
  const futuros = ordenar(lista.filter((e) => e.data >= hoje));
  const passados = ordenar(lista.filter((e) => e.data < hoje)).reverse();

  let html = "";
  if (futuros.length) {
    html += `<h3 class="secao-titulo">De hoje em diante (${futuros.length})</h3>${listaDeCartoes(futuros, true, "")}`;
  }
  if (passados.length) {
    html += `<h3 class="secao-titulo">Anteriores (${passados.length})</h3>${listaDeCartoes(passados, true, "")}`;
  }
  el.conteudo.innerHTML = html;
}

// ---------- 6. DESENHAR TUDO ----------

// Tabela de telas: "nome da tela" -> função que a desenha.
// As funções desenharAvisos, desenharFamilia, desenharPerfil e desenharAjuda
// ficam em outros arquivos (notificaçoes.js, familia-painel.JS, perfil.js, ajuda.js).
const VISOES = {
  inicio: desenharInicio,
  mes: desenharMes,
  semana: desenharSemana,
  dia: desenharDia,
  proximos: desenharProximos,
  avisos: desenharAvisos,
  ranking: desenharRanking,
  familia: desenharFamilia,
  perfil: desenharPerfil,
  ajuda: desenharAjuda,
  busca: desenharBusca,
};

// Estas telas só existem na agenda familiar (na pessoal ficam escondidas)
const VISOES_SO_FAMILIAR = ["ranking", "familia"];

// Só estas telas usam as setas ‹ › e o botão "Hoje"
const VISOES_COM_NAVEGACAO = ["mes", "semana", "dia"];

// Atualiza o nome, a foto e o papel no alto da tela
function atualizarCabecalho() {
  if (!perfilAtual) return;
  el.avatar.innerHTML = conteudoDoAvatar(perfilAtual.nome, perfilAtual.avatar);
  el.nomeUsuario.textContent = perfilAtual.nome;
  el.funcaoUsuario.textContent = modoPessoal() ? "Agenda pessoal" : souAdmin() ? "Administrador" : "Membro";
}

function render() {
  // Na agenda pessoal não existem Ranking nem Família
  if (modoPessoal() && VISOES_SO_FAMILIAR.includes(estado.visao)) estado.visao = "inicio";

  document.querySelectorAll("[data-visao]").forEach((botao) => {
    if (botao.closest(".toast")) return;
    const ativa = botao.dataset.visao === estado.visao;
    botao.classList.toggle("ativa", ativa);
    if (botao.classList.contains("gaveta-item")) {
      if (ativa) botao.setAttribute("aria-current", "page");
      else botao.removeAttribute("aria-current");
    }
  });

  const comNavegacao = VISOES_COM_NAVEGACAO.includes(estado.visao);
  el.setaAnterior.hidden = !comNavegacao;
  el.setaProximo.hidden = !comNavegacao;
  el.btnHoje.hidden = !comNavegacao;

  atualizarCabecalho();
  VISOES[estado.visao]();
}

function navegar(sentido) {
  const d = estado.dataRef;
  if (estado.visao === "mes") estado.dataRef = new Date(d.getFullYear(), d.getMonth() + sentido, 1);
  if (estado.visao === "semana") estado.dataRef = somarDias(d, 7 * sentido);
  if (estado.visao === "dia") estado.dataRef = somarDias(d, sentido);
  render();
}

// ---------- 7. BUSCA: controle ----------
let temporizadorBusca = null;

function buscaAtiva() {
  return estado.busca.trim() !== "" || el.filtroStatus.value !== "todas";
}

function atualizarBusca() {
  estado.busca = el.campoBusca.value;

  if (buscaAtiva()) {
    if (estado.visao !== "busca") estado.visaoAntes = estado.visao;
    estado.visao = "busca";
  } else if (estado.visao === "busca") {
    estado.visao = estado.visaoAntes;
  }
  render();
}

function limparBusca() {
  el.campoBusca.value = "";
  el.filtroStatus.value = "todas";
  estado.busca = "";
}

el.campoBusca.addEventListener("input", () => {
  clearTimeout(temporizadorBusca);
  temporizadorBusca = setTimeout(atualizarBusca, 200); // espera a pessoa parar de digitar
});
el.filtroStatus.addEventListener("change", atualizarBusca);

// ---------- 8. AÇÕES NAS TAREFAS ----------

// Concluir: pede confirmação, porque NÃO dá para reabrir depois.
async function concluirTarefa(id) {
  const ev = estado.eventos.find((e) => e.id === id);
  if (!ev || ev.concluido) return;

  const confirmado = await confirmar({
    titulo: "Concluir tarefa?",
    mensagem: `"${ev.titulo}" será marcada como concluída. Atenção: depois de concluída, ela não pode ser reaberta.`,
    textoOk: "Concluir",
  });
  if (!confirmado) return;

  const { error } = modoPessoal() ? await concluirTarefaPessoal(id) : await concluirTarefaNoBanco(id);
  if (error) mostrarErroApp(textoDeErro(error));
  else mostrarToast("✅ Tarefa concluída!", fraseMotivadora(), false);

  await recarregarTudo();
  render();
}

async function excluirEvento(id) {
  const ev = estado.eventos.find((e) => e.id === id);
  if (!ev) return;

  const confirmado = await confirmar({
    titulo: "Excluir tarefa?",
    mensagem: modoPessoal()
      ? `"${ev.titulo}" será apagada da sua agenda.`
      : `"${ev.titulo}" será apagada para toda a família.`,
    textoOk: "Excluir",
    perigo: true,
  });
  if (!confirmado) return;

  const { error } = modoPessoal() ? await excluirEventoPessoal(id) : await excluirEventoNoBanco(id);
  if (error) mostrarErroApp(textoDeErro(error));
  await recarregarTudo();
  render();
}

function abrirFormulario(evento) {
  estado.editandoId = evento ? evento.id : null;
  el.tituloModal.textContent = evento ? "Editar tarefa" : "Nova tarefa";
  el.erro.hidden = true;

  el.campoTitulo.value = evento ? evento.titulo : "";
  el.campoData.value = evento ? evento.data : paraISO(estado.dataRef);
  el.campoHora.value = evento ? evento.horario : "";
  el.campoLocal.value = evento ? evento.local || "" : "";
  el.campoCategoria.value = evento ? evento.categoria : CONFIG.categorias[0].id;
  el.campoPrioridade.value = evento ? evento.prioridade : "media";
  el.campoDescricao.value = evento ? evento.descricao || "" : "";

  el.modal.showModal();
}

// ---------- 9. FORMULÁRIO ----------
function lerFormulario() {
  return {
    titulo: el.campoTitulo.value.trim(),
    data: el.campoData.value,
    horario: el.campoHora.value,
    local: el.campoLocal.value.trim(),
    categoria: el.campoCategoria.value,
    prioridade: el.campoPrioridade.value,
    descricao: el.campoDescricao.value.trim(),
  };
}

// Devolve um texto de erro, ou "" se estiver tudo certo.
function validar(d) {
  if (d.titulo.length === 0) return "Por favor, digite um título para a tarefa.";
  if (d.titulo.length > 100) return "O título pode ter no máximo 100 letras.";
  if (!d.data) return "Por favor, escolha uma data.";
  if (!CONFIG.categorias.some((c) => c.id === d.categoria)) return "Categoria inválida.";
  if (!CONFIG.prioridades.some((p) => p.id === d.prioridade)) return "Prioridade inválida.";
  return "";
}

el.form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const dados = lerFormulario();
  const erroValidacao = validar(dados);
  if (erroValidacao) {
    el.erro.textContent = erroValidacao;
    el.erro.hidden = false;
    return;
  }

  const botao = el.form.querySelector("button[type=submit]");
  botaoOcupado(botao, true, "Salvar");

  let resposta;
  if (modoPessoal()) {
    resposta = estado.editandoId
      ? await atualizarEventoPessoal(estado.editandoId, dados)
      : await criarEventoPessoal(dados);
  } else {
    resposta = estado.editandoId
      ? await atualizarEvento(estado.editandoId, dados)
      : await criarEvento(familiaAtual.id, dados);
  }

  botaoOcupado(botao, false, "Salvar");

  if (resposta.error) {
    el.erro.textContent = textoDeErro(resposta.error);
    el.erro.hidden = false;
    return;
  }

  estado.dataRef = deISO(dados.data); // leva a agenda até o dia da tarefa
  el.modal.close();
  await recarregarTudo();
  render();
});

// ---------- 10. CLIQUES ----------
document.getElementById("btn-novo").addEventListener("click", () => abrirFormulario(null));
document.getElementById("btn-cancelar").addEventListener("click", () => el.modal.close());
el.setaAnterior.addEventListener("click", () => navegar(-1));
el.setaProximo.addEventListener("click", () => navegar(1));
el.btnHoje.addEventListener("click", () => {
  estado.dataRef = new Date();
  render();
});

document.addEventListener("click", (e) => {
  const alvo = e.target.closest("[data-acao], [data-dia], [data-visao]");
  if (!alvo) return;

  if (alvo.dataset.visao) {
    if (!VISOES[alvo.dataset.visao]) return;
    if (modoPessoal() && VISOES_SO_FAMILIAR.includes(alvo.dataset.visao)) return;
    limparBusca(); // trocar de tela encerra a busca
    estado.visao = alvo.dataset.visao;
    window.scrollTo({ top: 0, behavior: "smooth" });
    render();
  } else if (alvo.dataset.dia) {
    estado.dataRef = deISO(alvo.dataset.dia);
    estado.visao = "dia";
    render();
  } else if (alvo.dataset.acao === "concluir") {
    concluirTarefa(alvo.dataset.id);
  } else if (alvo.dataset.acao === "editar") {
    const ev = estado.eventos.find((x) => x.id === alvo.dataset.id);
    if (ev && podeEditar(ev)) abrirFormulario(ev);
  } else if (alvo.dataset.acao === "excluir") {
    excluirEvento(alvo.dataset.id);
  }
});

// ---------- 11. INÍCIO DO PROGRAMA ----------
async function iniciar() {
  // 1) Precisa estar logado
  const usuario = await exigirLogin();
  if (!usuario) return;

  // 2) Qual é o modo desta conta? (conta nova vai para a tela de escolha: modo.html)
  const modo = await descobrirModoDaAgenda();
  if (!modo) return;
  agendaModo.pessoal = modo === "pessoal";
  aplicarModoNaTela();

  if (modoPessoal()) {
    // Agenda pessoal: não existe família, a pessoa é o único "integrante"
    familiaAtual.id = null;
    familiaAtual.funcao = "membro";
    familiaAtual.meuId = usuario.id;
  } else {
    // Agenda familiar: precisa ter uma família (senão vai para familia.html), como sempre foi
    const familia = await carregarPainelFamilia();
    if (!familia) return;
  }

  // 3) Preenche as listas do formulário usando o config.JS
  el.campoCategoria.innerHTML = CONFIG.categorias
    .map((c) => `<option value="${c.id}">${c.emoji} ${c.nome}</option>`)
    .join("");
  el.campoPrioridade.innerHTML = CONFIG.prioridades
    .map((p) => `<option value="${p.id}">${p.nome}</option>`)
    .join("");

  // 4) Mostra quem está conectado
  const perfil = await buscarMeuPerfil();
  perfilAtual = {
    id: usuario.id,
    nome: perfil ? perfil.nome : nomeDoUsuario(usuario),
    email: perfil && perfil.email ? perfil.email : usuario.email,
    avatar: perfil ? perfil.avatar : null,
  };
  estado.nomeCurto = perfilAtual.nome.split(" ")[0];
  if (modoPessoal()) atualizarMembroPessoal();
  atualizarCabecalho();

  // 5) Busca os dados REAIS no banco e desenha
  el.conteudo.innerHTML = '<p class="vazio">Carregando...</p>';
  await recarregarTudo();
  render();

  // 6) Liga a atualização automática (tempo real)
  iniciarTempoReal();

  // 7) Liga os avisos de tarefas
  iniciarNotificacoes();

  // 8) Liga o fechamento mensal do ranking (só existe na agenda familiar)
  if (!modoPessoal()) iniciarFechamento();

  // 9) Notificações no celular (push): confere se este aparelho continua inscrito
  atualizarEstadoPush().then(revalidarPush).then(atualizarEstadoPush);
}

// Esconde o que é só da família (ou só da agenda pessoal) e ajusta os textos
function aplicarModoNaTela() {
  const pessoal = modoPessoal();
  document.body.classList.toggle("modo-pessoal", pessoal);
  document.querySelectorAll(".so-familiar").forEach((b) => (b.hidden = pessoal));
  document.querySelectorAll(".so-pessoal").forEach((b) => (b.hidden = !pessoal));
  if (pessoal) el.campoBusca.placeholder = "Buscar tarefas...";
}

iniciar();

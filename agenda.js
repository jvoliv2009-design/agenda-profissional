/* ==========================================================
   agenda.js — A lógica da tela da agenda
   ========================================================== */

// ---------- 1. ESTADO ----------
const estado = {
  visao: "inicio",       // inicio, mes, semana, dia, proximos, pontos ou busca
  visaoAntes: "inicio",  // para onde voltar quando a busca for limpa
  dataRef: new Date(),   // a data que estamos olhando
  eventos: [],           // vem do banco
  ranking: [],           // vem do banco
  editandoId: null,      // se estamos editando, o id do evento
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
  listaProximos: document.getElementById("lista-proximos"),
  ranking: document.getElementById("ranking"),
  pontosTotal: document.getElementById("pontos-total"),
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
  campoPontos: document.getElementById("pontos"),
  campoDescricao: document.getElementById("descricao"),
  atalhosPontos: document.getElementById("atalhos-pontos"),
  dicaPontos: document.getElementById("dica-pontos"),
};

// ---------- 3. FUNÇÕES DE APOIO ----------
// "familiaAtual" vem do arquivo familia-painel.js (família e membros reais)

function nomeDoMembro(id) {
  const membro = familiaAtual.membros.find((m) => m.usuarioId === id);
  return membro ? membro.nome : "Ex-membro";
}

function souAdmin() {
  return familiaAtual.funcao === "admin";
}

// Só controla o que MOSTRAMOS. Quem decide de verdade é o banco.
function podeMexer(evento) {
  return souAdmin() || evento.criadoPor === familiaAtual.meuId;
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
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// Busca eventos e ranking no banco e guarda no estado.
// Se a busca falhar (sem internet), MANTÉM o que já estava na tela.
async function recarregarTudo() {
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
  const pontos = ev.pontos > 0 ? `<span class="pontos">⭐ ${ev.pontos} pts</span>` : "";
  const quemFez = ev.concluido
    ? `<small> • Concluído por ${escaparHTML(nomeDoMembro(ev.concluidoPor))}</small>`
    : "";

  const botoesEditar = podeMexer(ev)
    ? `<div class="evento-acoes">
         <button class="btn-icone" data-acao="editar" data-id="${ev.id}" aria-label="Editar">✏️</button>
         <button class="btn-icone" data-acao="excluir" data-id="${ev.id}" aria-label="Excluir">🗑️</button>
       </div>`
    : "";

  return `
    <article class="evento cat-${ev.categoria} ${ev.concluido ? "concluido" : ""}">
      <div class="evento-hora">${hora}${textoData}</div>
      <div class="evento-corpo">
        <h3>${escaparHTML(ev.titulo)}</h3>
        ${local}
        ${descricao}
        <div class="evento-meta">
          <span class="etiqueta">${emojiDaCategoria(ev.categoria)} ${categoria ? categoria.nome : "Outros"}</span>
          <span class="prioridade prioridade-${ev.prioridade}">${prioridade ? prioridade.nome : ""}</span>
          ${pontos}
        </div>
        <small>Criado por ${escaparHTML(nomeDoMembro(ev.criadoPor))}</small>${quemFez}
      </div>
      <div class="evento-lateral">
        <button class="check" data-acao="alternar" data-id="${ev.id}" aria-label="Marcar como concluído">✓</button>
        ${botoesEditar}
      </div>
    </article>`;

}

function listaDeCartoes(lista, mostrarData, textoVazio) {
  if (lista.length === 0) return `<p class="vazio">${textoVazio}</p>`;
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
  const fimDaSemana = paraISO(somarDias(new Date(), 7));

  const deHoje = eventosDoDia(hoje);
  const feitasHoje = deHoje.filter((e) => e.concluido).length;
  const percentual = deHoje.length ? Math.round((feitasHoje / deHoje.length) * 100) : 0;

  const atrasadas = ordenar(estado.eventos.filter((e) => !e.concluido && e.data < hoje));
  const pontosEmJogo = estado.eventos
    .filter((e) => !e.concluido && e.data >= hoje && e.data <= fimDaSemana)
    .reduce((soma, e) => soma + e.pontos, 0);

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
        <small>Pontos em jogo (7 dias)</small>
        <strong>⭐ ${pontosEmJogo}</strong>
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
          .map((c) => `<i class="cat-${c}">${emojiDaCategoria(c)}</i>`)
          .join("")}</span>`
      : "";

    html += `<button class="dia ${foraDoMes ? "fora" : ""} ${iso === hojeISO ? "hoje" : ""}" data-dia="${iso}">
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
    eventosDoDia(paraISO(data)), false, "Nenhum compromisso neste dia. Toque no + para criar um."
  );
}

// ----- PRÓXIMOS -----
function desenharProximos() {
  el.titulo.textContent = "Próximos compromissos";
  const hoje = dataDeHoje();
  const lista = ordenar(estado.eventos.filter((e) => e.data >= hoje && !e.concluido)).slice(0, 20);
  el.conteudo.innerHTML = listaDeCartoes(lista, true, "Nenhum compromisso pela frente. 🎉");
}

// ----- PONTOS: o ranking completo -----
// ----- PONTOS: o ranking do mês e o histórico -----
function desenharPontos() {
  const mes = mesAtualDaFamilia();
  el.titulo.textContent = "Pontos do mês";

  const dias = diasParaFecharMes();
  const aviso =
    dias === 0
      ? "Último dia do mês! Os pontos zeram à meia-noite."
      : dias === 1
      ? "O mês fecha amanhã."
      : `Faltam ${dias} dias para o fim do mês.`;

  const maximo = Math.max(1, ...estado.ranking.map((r) => r.pontos));
  const conquistados = estado.ranking.reduce((soma, r) => soma + r.pontos, 0);
  const emAberto = estado.eventos.filter((e) => !e.concluido && e.pontos > 0);
  const totalEmAberto = emAberto.reduce((soma, e) => soma + e.pontos, 0);
  const medalhas = ["🥇", "🥈", "🥉"];

  const linhas = estado.ranking
    .map((r, i) => {
      // tarefas que a pessoa concluiu NESTE mês
      const tarefas = estado.eventos.filter(
        (e) => e.concluidoPor === r.usuarioId && e.concluidoEm && mesDoMomento(e.concluidoEm) === mes
      ).length;
      const largura = Math.round((r.pontos / maximo) * 100);
      return `<div class="rank-linha">
        <span class="rank-pos">${medalhas[i] || "🏅"}</span>
        <div class="rank-info">
          <div class="rank-topo">
            <strong>${escaparHTML(r.nome)}${r.usuarioId === familiaAtual.meuId ? " (você)" : ""}</strong>
            <span class="pontos">⭐ ${r.pontos}</span>
          </div>
          <div class="barra"><div class="barra-preenchida" style="width:${largura}%"></div></div>
          <small>${tarefas} ${tarefas === 1 ? "tarefa concluída" : "tarefas concluídas"} neste mês</small>
        </div>
      </div>`;
    })
    .join("");

  const maisPontos = [...emAberto].sort((a, b) => b.pontos - a.pontos).slice(0, 10);

  // Histórico: o campeão de cada mês já fechado
  const mesesFechados = [...new Set(fechamentos.map((f) => f.mes))].sort().reverse().slice(0, 12);
  const historico = mesesFechados
    .map((m) => {
      const vencedores = fechamentos.filter((f) => f.mes === m && f.posicao === 1);
      const nomes = vencedores.map((v) => escaparHTML(v.nome)).join(" e ");
      return `<div class="historico-linha">
        <span>🏆</span>
        <div>
          <strong>${nomeDoMes(m)}</strong><br>
          <small>${nomes}${vencedores.length > 1 ? " (empate)" : ""} — ⭐ ${vencedores[0].pontos}</small>
        </div>
      </div>`;
    })
    .join("");

  el.conteudo.innerHTML = `
    <p class="aviso-mes">📅 ${nomeDoMes(mes)} • ${aviso}</p>

    <div class="resumo">
      <div class="resumo-item"><small>Pontos conquistados no mês</small><strong>⭐ ${conquistados}</strong></div>
      <div class="resumo-item"><small>Pontos em aberto</small><strong>⭐ ${totalEmAberto}</strong></div>
    </div>

    <h3 class="secao-titulo">Ranking do mês</h3>
    ${linhas || '<p class="vazio">Ainda não há pontos.</p>'}

    <h3 class="secao-titulo">Tarefas com pontos esperando por você</h3>
    ${listaDeCartoes(maisPontos, true, "Nenhuma tarefa com pontos em aberto.")}

    <h3 class="secao-titulo">🏆 Campeões dos meses anteriores</h3>
    ${historico || '<p class="vazio">Quando o primeiro mês terminar, o campeão aparece aqui.</p>'}

    <p class="vazio">Quem conclui a tarefa ganha os pontos no mês da conclusão. Só administradores definem quanto cada tarefa vale. No fim do mês, os pontos zeram e o campeão é registrado.</p>`;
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

// ---------- 6. PAINEL LATERAL ----------
function desenharLateral() {
  const hoje = dataDeHoje();
  const proximos = ordenar(estado.eventos.filter((e) => e.data >= hoje && !e.concluido)).slice(0, 5);
  el.listaProximos.innerHTML = listaDeCartoes(proximos, true, "Nenhum compromisso pela frente. 🎉");

  const medalhas = ["🥇", "🥈", "🥉"];
  el.ranking.innerHTML = estado.ranking
    .map((r, i) => `<li><span>${medalhas[i] || "🏅"}</span>
        <span class="nome">${escaparHTML(r.nome)}${r.usuarioId === familiaAtual.meuId ? " (você)" : ""}</span>
        <span class="pontos">⭐ ${r.pontos}</span></li>`)
    .join("");

  const meus = estado.ranking.find((r) => r.usuarioId === familiaAtual.meuId);
  el.pontosTotal.textContent = `⭐ ${meus ? meus.pontos : 0}`;
}

// ---------- 7. DESENHAR TUDO ----------

// Tabela de telas: "nome da tela" -> função que a desenha.
// Para criar uma tela nova, basta escrever a função e acrescentar uma linha aqui.
const VISOES = {
  inicio: desenharInicio,
  mes: desenharMes,
  semana: desenharSemana,
  dia: desenharDia,
  proximos: desenharProximos,
  pontos: desenharPontos,
  avisos: desenharAvisos,   // <-- NOVA LINHA
  busca: desenharBusca,
};

// Só estas telas usam as setas ‹ › e o botão "Hoje"
const VISOES_COM_NAVEGACAO = ["mes", "semana", "dia"];

function render() {
  document.querySelectorAll("[data-visao]").forEach((botao) => {
    botao.classList.toggle("ativa", botao.dataset.visao === estado.visao);
  });

  const comNavegacao = VISOES_COM_NAVEGACAO.includes(estado.visao);
  el.setaAnterior.hidden = !comNavegacao;
  el.setaProximo.hidden = !comNavegacao;
  el.btnHoje.hidden = !comNavegacao;

  VISOES[estado.visao]();
  desenharLateral();
}

function navegar(sentido) {
  const d = estado.dataRef;
  if (estado.visao === "mes") estado.dataRef = new Date(d.getFullYear(), d.getMonth() + sentido, 1);
  if (estado.visao === "semana") estado.dataRef = somarDias(d, 7 * sentido);
  if (estado.visao === "dia") estado.dataRef = somarDias(d, sentido);
  render();
}

// ---------- 8. BUSCA: controle ----------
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

async function alternarConcluido(id) {
  const ev = estado.eventos.find((e) => e.id === id);
  const vaiConcluir = ev && !ev.concluido;
  // Guardamos o botão ✓ clicado, para a comemoração sair de lá
  const botao = document.querySelector(`[data-acao="alternar"][data-id="${id}"]`);

  const { error } = await alternarConclusao(id);
  if (error) {
    mostrarErroApp(textoDeErro(error));
  } else if (vaiConcluir && ev.pontos > 0) {
    celebrarPontos(ev.pontos, botao); // só comemora ao CONCLUIR (não ao desfazer)
  }

  await recarregarTudo();
  render();
}

async function excluirEvento(id) {
  const ev = estado.eventos.find((e) => e.id === id);
  if (!ev) return;

  const confirmado = await confirmar({
    titulo: "Excluir evento?",
    mensagem: `"${ev.titulo}" será apagado para toda a família.`,
    textoOk: "Excluir",
    perigo: true,
  });
  if (!confirmado) return;

  const { error } = await excluirEventoNoBanco(id);
  if (error) mostrarErroApp(textoDeErro(error));
  await recarregarTudo();
  render();
}
function abrirFormulario(evento) {
  estado.editandoId = evento ? evento.id : null;
  el.tituloModal.textContent = evento ? "Editar evento" : "Novo evento";
  el.erro.hidden = true;

  el.campoTitulo.value = evento ? evento.titulo : "";
  el.campoData.value = evento ? evento.data : paraISO(estado.dataRef);
  el.campoHora.value = evento ? evento.horario : "";
  el.campoLocal.value = evento ? evento.local : "";
  el.campoCategoria.value = evento ? evento.categoria : CONFIG.categorias[0].id;
  el.campoPrioridade.value = evento ? evento.prioridade : "media";
  el.campoPontos.value = evento ? evento.pontos : 0;
  el.campoDescricao.value = evento ? evento.descricao : "";

  // Só administradores definem pontos (o banco também exige isso)
  el.campoPontos.disabled = !souAdmin();
  el.atalhosPontos.hidden = !souAdmin();
  el.dicaPontos.hidden = souAdmin();

  el.modal.showModal();
}

// ---------- 10. FORMULÁRIO ----------
function lerFormulario() {
  return {
    titulo: el.campoTitulo.value.trim(),
    data: el.campoData.value,
    horario: el.campoHora.value,
    local: el.campoLocal.value.trim(),
    categoria: el.campoCategoria.value,
    prioridade: el.campoPrioridade.value,
    pontos: Number(el.campoPontos.value),
    descricao: el.campoDescricao.value.trim(),
  };
}

// Devolve um texto de erro, ou "" se estiver tudo certo.
function validar(d) {
  if (d.titulo.length === 0) return "Digite um título para o evento.";
  if (d.titulo.length > 100) return "O título pode ter no máximo 100 letras.";
  if (!d.data) return "Escolha uma data.";
  if (!Number.isInteger(d.pontos) || d.pontos < 0 || d.pontos > CONFIG.pontosMaximo) {
    return `Os pontos devem ser um número inteiro de 0 a ${CONFIG.pontosMaximo}.`;
  }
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

  const resposta = estado.editandoId
    ? await atualizarEvento(estado.editandoId, dados)
    : await criarEvento(familiaAtual.id, dados);

  botaoOcupado(botao, false, "Salvar");

  if (resposta.error) {
    el.erro.textContent = textoDeErro(resposta.error);
    el.erro.hidden = false;
    return;
  }

  estado.dataRef = deISO(dados.data); // leva a agenda até o dia do evento
  el.modal.close();
  await recarregarTudo();
  render();
});

// ---------- 11. CLIQUES ----------
document.getElementById("btn-novo").addEventListener("click", () => abrirFormulario(null));
document.getElementById("btn-cancelar").addEventListener("click", () => el.modal.close());
el.setaAnterior.addEventListener("click", () => navegar(-1));
el.setaProximo.addEventListener("click", () => navegar(1));
el.btnHoje.addEventListener("click", () => {
  estado.dataRef = new Date();
  render();
});

document.addEventListener("click", (e) => {
  const alvo = e.target.closest("[data-acao], [data-dia], [data-visao], [data-rolar], [data-pontos]");
  if (!alvo) return;

  if (alvo.dataset.visao) {
    limparBusca(); // trocar de aba encerra a busca
    estado.visao = alvo.dataset.visao;
    window.scrollTo({ top: 0, behavior: "smooth" });
    render();
  } else if (alvo.dataset.dia) {
    estado.dataRef = deISO(alvo.dataset.dia);
    estado.visao = "dia";
    render();
  } else if (alvo.dataset.rolar) {
    document.getElementById(alvo.dataset.rolar).scrollIntoView({ behavior: "smooth" });
  } else if (alvo.dataset.pontos !== undefined) {
    el.campoPontos.value = alvo.dataset.pontos;
  } else if (alvo.dataset.acao === "alternar") {
    alternarConcluido(alvo.dataset.id);
  } else if (alvo.dataset.acao === "editar") {
    const ev = estado.eventos.find((x) => x.id === alvo.dataset.id);
    if (ev && podeMexer(ev)) abrirFormulario(ev);
  } else if (alvo.dataset.acao === "excluir") {
    excluirEvento(alvo.dataset.id);
  }
});

// ---------- 12. INÍCIO DO PROGRAMA ----------
async function iniciar() {
  // 1) Precisa estar logado
  const usuario = await exigirLogin();
  if (!usuario) return;

  // 2) Precisa ter uma família (senão vai para familia.html)
  const familia = await carregarPainelFamilia();
  if (!familia) return;

  // 3) Preenche as listas do formulário usando o config.js
   el.campoCategoria.innerHTML = CONFIG.categorias
    .map((c) => `<option value="${c.id}">${c.emoji} ${c.nome}</option>`).join("");
  el.campoPrioridade.innerHTML = CONFIG.prioridades
    .map((p) => `<option value="${p.id}">${p.nome}</option>`).join("");
  el.atalhosPontos.innerHTML = CONFIG.atalhosPontos
    .map((n) => `<button type="button" data-pontos="${n}">${n}</button>`).join("");

  // 4) Mostra quem está conectado
  const perfil = await buscarMeuPerfil();
  const nome = perfil ? perfil.nome : nomeDoUsuario(usuario);
  estado.nomeCurto = nome.split(" ")[0];
  el.avatar.textContent = nome.charAt(0).toUpperCase();
  el.nomeUsuario.textContent = nome;
  el.funcaoUsuario.textContent = souAdmin() ? "Administrador" : "Membro";

  // 5) Busca os dados REAIS no banco e desenha
  el.conteudo.innerHTML = '<p class="vazio">Carregando...</p>';
  await recarregarTudo();
  render();
  // 7) Liga os avisos de tarefas
  iniciarNotificacoes();

  // 8) Liga o fechamento mensal dos pontos
  iniciarFechamento();
}

iniciar();
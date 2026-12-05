/* ==========================================================
   notificaçoes.js — Avisos de tarefas chegando e atrasadas
   (toast, contador no ☰, aba Avisos e notificações do aparelho)
   ========================================================== */

const CHAVE_CONFIG_AVISOS = "agenda-avisos-config";
const CHAVE_AVISOS_VISTOS = "agenda-avisos-vistos";
const ANTECEDENCIAS = [
  { minutos: 15, nome: "15 minutos" },
  { minutos: 30, nome: "30 minutos" },
  { minutos: 60, nome: "1 hora" },
  { minutos: 120, nome: "2 horas" },
  { minutos: 1440, nome: "1 dia" },
];
const CONFIG_AVISOS_PADRAO = { ativos: true, antecedencia: 30, escopo: "todos", ocultarTitulo: false };

let aviseiComAbaEscondida = false;

// ---------- 1. CONFIGURAÇÕES (guardadas neste aparelho) ----------
function lerConfigAvisos() {
  let salva = {};
  try {
    salva = JSON.parse(localStorage.getItem(CHAVE_CONFIG_AVISOS) || "{}");
  } catch (erro) {}

  const cfg = { ...CONFIG_AVISOS_PADRAO, ...salva };
  // Garante valores válidos, mesmo se alguém mexer no armazenamento
  if (!ANTECEDENCIAS.some((a) => a.minutos === cfg.antecedencia)) cfg.antecedencia = 30;
  if (cfg.escopo !== "todos" && cfg.escopo !== "meus") cfg.escopo = "todos";
  cfg.ativos = Boolean(cfg.ativos);
  cfg.ocultarTitulo = Boolean(cfg.ocultarTitulo);
  return cfg;
}

function salvarConfigAvisos(cfg) {
  try {
    localStorage.setItem(CHAVE_CONFIG_AVISOS, JSON.stringify(cfg));
  } catch (erro) {}
}

// ---------- 2. AVISOS JÁ ANUNCIADOS ----------
function lerVistos() {
  try {
    return new Set(JSON.parse(localStorage.getItem(CHAVE_AVISOS_VISTOS) || "[]"));
  } catch (erro) {
    return new Set();
  }
}

function salvarVistos(conjunto) {
  try {
    const lista = [...conjunto].slice(-300); // guarda só os 300 mais recentes
    localStorage.setItem(CHAVE_AVISOS_VISTOS, JSON.stringify(lista));
  } catch (erro) {}
}

// Identificador do aviso. Se o evento mudar de data/hora, vira um aviso novo.
function chaveDoAviso(aviso) {
  return `${aviso.ev.id}|${aviso.tipo}|${aviso.ev.data}|${aviso.ev.horario}`;
}

// ---------- 3. DECIDIR QUAIS AVISOS EXISTEM AGORA ----------
function momentoDoEvento(ev) {
  const [hora, minuto] = ev.horario.split(":").map(Number);
  const data = deISO(ev.data);
  data.setHours(hora, minuto, 0, 0);
  return data;
}

function calcularAvisos() {
  const cfg = lerConfigAvisos();
  const agora = new Date();
  const hoje = dataDeHoje();
  const limiteAtraso = paraISO(somarDias(agora, -7));
  const lista = [];

  for (const ev of estado.eventos) {
    if (ev.concluido) continue;
    if (cfg.escopo === "meus" && ev.criadoPor !== familiaAtual.meuId) continue;
    if (ev.data < limiteAtraso) continue; // atrasos muito antigos não geram aviso

    if (ev.horario) {
      // Evento COM horário
      const minutos = (momentoDoEvento(ev) - agora) / 60000;
      if (minutos < 0) lista.push({ tipo: "atrasada", ev, minutos });
      else if (minutos <= cfg.antecedencia) lista.push({ tipo: "breve", ev, minutos });
    } else {
      // Evento de DIA TODO
      if (ev.data < hoje) lista.push({ tipo: "atrasada", ev, minutos: null });
      else if (ev.data === hoje && agora.getHours() >= 8) lista.push({ tipo: "hoje", ev, minutos: null });
    }
  }

  const ordem = (a) => a.ev.data + " " + (a.ev.horario || "00:00");
  return lista.sort((a, b) => ordem(a).localeCompare(ordem(b)));
}

// ---------- 4. TEXTOS ----------

// Uma frase de incentivo (as frases ficam no config.JS)
function fraseMotivadora() {
  const frases = CONFIG.frases;
  return frases[Math.floor(Math.random() * frases.length)];
}

function formatarDuracao(minutos) {
  const total = Math.max(0, Math.round(minutos));
  if (total < 1) return "menos de 1 min";
  if (total < 60) return `${total} min`;
  if (total < 1440) {
    const horas = Math.floor(total / 60);
    const resto = total % 60;
    return resto ? `${horas} h ${resto} min` : `${horas} h`;
  }
  const dias = Math.floor(total / 1440);
  return `${dias} ${dias === 1 ? "dia" : "dias"}`;
}

// Texto curto, usado no toast e na notificação do navegador
function textoDoAviso(aviso) {
  const ev = aviso.ev;

  if (aviso.tipo === "breve") {
    const local = ev.local ? ` • ${ev.local}` : "";
    return { titulo: `⏰ ${ev.titulo}`, corpo: `Começa em ${formatarDuracao(aviso.minutos)}${local}` };
  }
  if (aviso.tipo === "hoje") {
    return { titulo: `📅 ${ev.titulo}`, corpo: `É hoje (dia todo)` };
  }
  return { titulo: `⚠️ ${ev.titulo}`, corpo: `Está atrasada` };
}

// Texto da lista, na aba Avisos
function textoQuando(aviso) {
  const ev = aviso.ev;
  if (aviso.tipo === "breve") return `Em ${formatarDuracao(aviso.minutos)} (às ${ev.horario})`;
  if (aviso.tipo === "hoje") return "Hoje, o dia todo";
  if (ev.horario) return `Atrasada há ${formatarDuracao(-aviso.minutos)}`;
  const d = deISO(ev.data);
  return `Atrasada (era para ${d.getDate()} ${MESES_CURTOS[d.getMonth()]})`;
}

// ---------- 5. TOAST (cartãozinho dentro do app) ----------
function mostrarToast(titulo, corpo, comBotaoVer = true) {
  const area = document.getElementById("toasts");
  if (!area) return;

  while (area.children.length >= 3) area.firstElementChild.remove(); // no máximo 3 ao mesmo tempo

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.innerHTML = `
    <div class="toast-texto">
      <strong>${escaparHTML(titulo)}</strong>
      <span>${escaparHTML(corpo)}</span>
    </div>
    ${comBotaoVer ? '<button class="btn btn-secundario btn-pequeno" data-visao="avisos">Ver</button>' : ""}
    <button class="btn-icone" data-fechar-toast aria-label="Fechar">✕</button>`;
  area.appendChild(toast);

  setTimeout(() => toast.remove(), 8000);
}

// Fechar o toast (✕) ou depois de clicar em "Ver"
document.addEventListener("click", (e) => {
  const fechar = e.target.closest("[data-fechar-toast]");
  const ver = e.target.closest(".toast [data-visao]");
  const botao = fechar || ver;
  if (botao) botao.closest(".toast").remove();
});

// ---------- 6. NOTIFICAÇÃO DO NAVEGADOR ----------
function notificacoesDisponiveis() {
  return "Notification" in window;
}

async function mostrarNotificacaoSistema(titulo, corpo, etiqueta) {
  if (!notificacoesDisponiveis() || Notification.permission !== "granted") return;

   const opcoes = { body: corpo, tag: etiqueta, icon: "assets/icons/icon-192.png" };

  // Caminho 1: pelo service worker (necessário no celular; ele chega na Etapa 10)
  try {
    if ("serviceWorker" in navigator) {
      const registro = await navigator.serviceWorker.getRegistration();
      if (registro) {
        await registro.showNotification(titulo, opcoes);
        return;
      }
    }
  } catch (erro) {}

  // Caminho 2: direto pelo navegador (funciona no computador)
  try {
    const n = new Notification(titulo, opcoes);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (erro) {
    // Alguns celulares não aceitam este caminho: ficamos só com os avisos dentro do app
  }
}

async function pedirPermissaoNotificacao() {
  if (!notificacoesDisponiveis()) {
    mostrarToast("Notificações", "Este navegador não oferece notificações do sistema.", false);
    return;
  }
  const resposta = await Notification.requestPermission();
  if (resposta === "granted") {
    mostrarToast("Notificações ativadas ✅", "Você será avisado mesmo em outra aba.", false);
  } else if (resposta === "denied") {
    mostrarToast("Notificações bloqueadas", "Libere nas configurações do site, no navegador.", false);
  }
}

function textoDaPermissao() {
  if (!notificacoesDisponiveis()) return "indisponíveis neste navegador";
  if (Notification.permission === "granted") return "ativadas ✅";
  if (Notification.permission === "denied") return "bloqueadas (libere nas configurações do navegador)";
  return "desativadas";
}

// ---------- 7. SININHO ----------
function atualizarSino(quantidade) {
  const contador = document.getElementById("sino-contador");
  if (contador) {
    contador.textContent = quantidade > 9 ? "9+" : String(quantidade);
    contador.hidden = quantidade === 0;
  }
  const dentroDoMenu = document.getElementById("avisos-contador");
  if (dentroDoMenu) {
    dentroDoMenu.textContent = quantidade > 9 ? "9+" : String(quantidade);
    dentroDoMenu.hidden = quantidade === 0;
  }
  document.title = (quantidade > 0 ? `(${quantidade}) ` : "") + "Agenda Profissional";
}

// ---------- 8. O CORAÇÃO: conferir e anunciar ----------
function atualizarAvisos() {
  const avisos = calcularAvisos();
  atualizarSino(avisos.length);

  const cfg = lerConfigAvisos();
  if (!cfg.ativos) return;

  const vistos = lerVistos();
  const novos = avisos.filter((a) => !vistos.has(chaveDoAviso(a)));
  if (novos.length === 0) return;

  novos.forEach((a) => vistos.add(chaveDoAviso(a)));
  salvarVistos(vistos);
  anunciar(novos);
}

function anunciar(novos) {
  // Se chegaram muitos de uma vez, mostramos um resumo (evita enchente)
  const mensagens =
    novos.length > 3
      ? [{ titulo: "🔔 Agenda Profissional", corpo: `Você tem ${novos.length} avisos novos.`, chave: "resumo-" + Date.now() }]
      : novos.map((a) => ({ ...textoDoAviso(a), chave: chaveDoAviso(a) }));

  mensagens.forEach((m) => {
    if (document.hidden) {
      aviseiComAbaEscondida = true;
      // Com push ativo, quem avisa é o servidor (senão a notificação chegaria duas vezes)
      if (!pushAtivoNesteAparelho()) {
        // No celular, a notificação ganha uma frase de incentivo
        mostrarNotificacaoSistema(m.titulo, `${m.corpo}\n${fraseMotivadora()}`, m.chave);
      }
    } else {
      mostrarToast(m.titulo, m.corpo);
    }
  });
}

// ---------- 9. A ABA "AVISOS" ----------
function desenharAvisos() {
  el.titulo.textContent = "Avisos";
  const cfg = lerConfigAvisos();
  const avisos = calcularAvisos();

  const atrasadas = avisos.filter((a) => a.tipo === "atrasada");
  const chegando = avisos.filter((a) => a.tipo !== "atrasada");

  const comQuando = (a) =>
    `<p class="aviso-quando ${a.tipo}">${textoQuando(a)}</p>${cartaoEvento(a.ev, true)}`;

  let html = "";

  if (avisos.length === 0) {
    html += '<p class="vazio">Tudo em dia! Nenhum aviso agora. 🎉</p><p class="frase-motivadora">' + escaparHTML(fraseMotivadora()) + '</p>';
  }
  if (chegando.length > 0) {
    html += `<h3 class="secao-titulo">⏰ Chegando (${chegando.length})</h3>${chegando.map(comQuando).join("")}`;
  }
  if (atrasadas.length > 0) {
    html += `<h3 class="secao-titulo">⚠️ Atrasadas (${atrasadas.length})</h3>${atrasadas.map(comQuando).join("")}`;
  }

  // ----- Configurações -----
  const opcoesAntecedencia = ANTECEDENCIAS.map(
    (a) => `<option value="${a.minutos}" ${a.minutos === cfg.antecedencia ? "selected" : ""}>${a.nome}</option>`
  ).join("");

  // Push (celular) disponível? Se não, mostramos o aviso local de antes, só com o app aberto.
  const pushUsavel = pushEstado.carregado && pushEstado.configurado && (pushEstado.suportado || pushEstado.precisaInstalar);
  const permissao = notificacoesDisponiveis() ? Notification.permission : "indisponivel";
  let blocoLocal = "";
  if (!pushUsavel && notificacoesDisponiveis()) {
    const botaoAtivar =
      permissao === "default"
        ? '<button class="btn btn-secundario btn-pequeno" data-acao="ativar-notificacoes">Ativar</button>'
        : "";
    const botaoTestar =
      permissao === "granted"
        ? '<button class="btn btn-secundario btn-pequeno" data-acao="testar-notificacao">Testar</button>'
        : "";
    blocoLocal = `
      <div class="linha-config">
        <span>Avisos do navegador (só com o app aberto): <strong>${textoDaPermissao()}</strong></span>
        <span>${botaoAtivar}${botaoTestar}</span>
      </div>`;
  }

  const linhaEscopo = modoPessoal()
    ? ""
    : `<label class="linha-config">
        <span>Avisar sobre</span>
        <select id="cfg-escopo">
          <option value="todos" ${cfg.escopo === "todos" ? "selected" : ""}>Todos os eventos da família</option>
          <option value="meus" ${cfg.escopo === "meus" ? "selected" : ""}>Só os que eu criei</option>
        </select>
      </label>`;

  html += `
    <h3 class="secao-titulo">📲 Notificações no celular</h3>
    <div class="config-avisos">${htmlNotificacoesPush()}</div>

    <h3 class="secao-titulo">⚙️ Configurar avisos</h3>
    <div class="config-avisos">
      <label class="linha-config">
        <span>Receber avisos dos compromissos</span>
        <input type="checkbox" id="cfg-ativos" ${cfg.ativos ? "checked" : ""}>
      </label>
      <label class="linha-config">
        <span>Avisar com antecedência de</span>
        <select id="cfg-antecedencia">${opcoesAntecedencia}</select>
      </label>
      ${linhaEscopo}
      ${blocoLocal}
      <p class="dica">Estas opções valem só para este aparelho. Os avisos mostram o título do compromisso,
      que pode aparecer na tela bloqueada${pushEstado.inscrito ? " (você pode esconder o título acima)" : ""}.</p>
    </div>`;

  el.conteudo.innerHTML = html;
}

// Mudou uma configuração
document.addEventListener("change", (e) => {
  const id = e.target.id;
  if (!["cfg-ativos", "cfg-antecedencia", "cfg-escopo", "cfg-ocultar-titulo"].includes(id)) return;

  const cfg = lerConfigAvisos();
  if (id === "cfg-ativos") cfg.ativos = e.target.checked;
  if (id === "cfg-antecedencia") cfg.antecedencia = Number(e.target.value);
  if (id === "cfg-escopo") cfg.escopo = e.target.value;
  if (id === "cfg-ocultar-titulo") cfg.ocultarTitulo = e.target.checked;
  salvarConfigAvisos(cfg);
  sincronizarPushConfig(); // o servidor também precisa saber (ele é quem avisa com o app fechado)

  atualizarAvisos();
  render();
});

// Botões "Ativar" e "Testar"
document.addEventListener("click", async (e) => {
  const alvo = e.target.closest("[data-acao]");
  if (!alvo) return;

  if (alvo.dataset.acao === "ativar-notificacoes") {
    await pedirPermissaoNotificacao();
    render();
  } else if (alvo.dataset.acao === "testar-notificacao") {
    await mostrarNotificacaoSistema("🔔 Agenda Profissional", "Tudo certo! As notificações estão funcionando. " + fraseMotivadora(), "teste");
  }
});

// ---------- 10. LIGAR TUDO ----------
function iniciarNotificacoes() {
  atualizarAvisos();

  // A cada minuto, confere de novo (o tempo passa e os avisos mudam)
  setInterval(() => {
    atualizarAvisos();
    // Se você está olhando a aba Avisos (sem mexer em nada nela), atualiza a lista
    if (estado.visao === "avisos" && !el.conteudo.contains(document.activeElement)) render();
  }, 60000);

  // Voltou para a aba: mostra um resumo se houve avisos enquanto estava fora
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    const quantidade = calcularAvisos().length;
    if (aviseiComAbaEscondida && quantidade > 0) {
      mostrarToast("🔔 Agenda Profissional", `Você tem ${quantidade} ${quantidade === 1 ? "aviso pendente" : "avisos pendentes"}.`);
    }
    aviseiComAbaEscondida = false;
    atualizarAvisos();
  });
}
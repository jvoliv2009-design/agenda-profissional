/* ==========================================================
   fechamento.js — Pontos do mês: aviso do último dia,
   mensagem do campeão e virada de mês
   ========================================================== */

const FUSO_DA_FAMILIA = "America/Sao_Paulo"; // o mesmo usado nas funções do banco

let mesVigente = null; // o mês que o app "acha" que é agora, ex.: "2026-10"
let fechamentos = [];  // histórico: { mes, usuarioId, nome, pontos, posicao }

// ---------- DATAS NO FUSO DA FAMÍLIA ----------

// "2026-10-10", no horário de Brasília, não importa onde o celular esteja
function dataNoFuso(data) {
  return data.toLocaleDateString("en-CA", { timeZone: FUSO_DA_FAMILIA });
}

function mesAtualDaFamilia() {
  return dataNoFuso(new Date()).slice(0, 7); // "2026-10"
}

// Em que mês (no fuso da família) caiu este instante? Ex.: o "concluidoEm" de um evento
function mesDoMomento(instante) {
  return dataNoFuso(new Date(instante)).slice(0, 7);
}

function nomeDoMes(mes) {
  const [ano, numero] = mes.split("-").map(Number);
  return `${capitalizar(MESES[numero - 1])} de ${ano}`;
}

// Quantos dias faltam para o último dia do mês (0 = hoje é o último dia)
function diasParaFecharMes() {
  const [ano, mes, dia] = dataNoFuso(new Date()).split("-").map(Number);
  return new Date(ano, mes, 0).getDate() - dia;
}

// ---------- CARREGAR ----------
async function carregarFechamentos() {
  await fecharMesesPendentes(); // se há mês terminado sem "foto", o banco tira agora
  fechamentos = await buscarFechamentos(familiaAtual.id);
}

// ---------- MENSAGEM DO CAMPEÃO ----------
function textoDoFechamento(mes) {
  const linhas = fechamentos
    .filter((f) => f.mes === mes)
    .sort((a, b) => a.posicao - b.posicao || a.nome.localeCompare(b.nome));
  const vencedores = linhas.filter((l) => l.posicao === 1);

  let texto;
  if (vencedores.length === 1) {
    texto = `🏆 ${vencedores[0].nome} foi a pessoa com mais pontos, com ${vencedores[0].pontos} pontos!`;
  } else {
    texto = `🏆 Empate! ${vencedores.map((v) => v.nome).join(" e ")} fizeram ${vencedores[0].pontos} pontos cada.`;
  }

  const outros = linhas
    .filter((l) => l.posicao > 1)
    .slice(0, 4)
    .map((l) => `${l.posicao}º ${l.nome}: ${l.pontos} pts`);
  if (outros.length > 0) texto += "\n\n" + outros.join("\n");

  texto += "\n\nOs pontos foram zerados. Começa um novo mês!";
  return texto;
}

// Mostra a mensagem do último mês fechado, uma vez por pessoa (neste aparelho)
async function mostrarFechamentoSePreciso() {
  const atual = mesAtualDaFamilia();
  const mesesFechados = [...new Set(fechamentos.map((f) => f.mes))]
    .filter((m) => m < atual)
    .sort()
    .reverse();
  if (mesesFechados.length === 0) return;

  const ultimo = mesesFechados[0];
  const chave = "agenda-fechamento-visto-" + familiaAtual.id;

  let visto = null;
  try {
    visto = localStorage.getItem(chave);
  } catch (erro) {}
  if (visto === ultimo) return;

  try {
    localStorage.setItem(chave, ultimo);
  } catch (erro) {}

  await abrirDialogo({
    titulo: `🏆 Fechamento de ${nomeDoMes(ultimo)}`,
    mensagem: textoDoFechamento(ultimo),
    textoOk: "Começar o novo mês",
    semCancelar: true,
  });
}

// ---------- AVISO DO ÚLTIMO DIA ----------
function avisarUltimoDia() {
  if (diasParaFecharMes() !== 0) return;

  const hoje = dataNoFuso(new Date());
  const chave = "agenda-ultimo-dia-visto-" + familiaAtual.id;
  let visto = null;
  try {
    visto = localStorage.getItem(chave);
  } catch (erro) {}
  if (visto === hoje) return;
  try {
    localStorage.setItem(chave, hoje);
  } catch (erro) {}

  const primeiro = estado.ranking[0];
  const segundo = estado.ranking[1];
  let corpo = "Amanhã os pontos zeram e começa um novo mês.";

  if (primeiro && primeiro.pontos > 0) {
    if (segundo && segundo.pontos === primeiro.pontos) {
      corpo = `Empate na liderança: ${primeiro.nome} e ${segundo.nome}, com ${primeiro.pontos} pontos. Amanhã os pontos zeram.`;
    } else {
      corpo = `Quem lidera: ${primeiro.nome}, com ${primeiro.pontos} pontos. Amanhã os pontos zeram.`;
    }
  }
  mostrarToast("⏳ Último dia do mês!", corpo, false);
}

// ---------- VIRADA DE MÊS COM O APP ABERTO ----------
async function checarViradaDeMes() {
  const agora = mesAtualDaFamilia();
  if (agora === mesVigente) return;
  mesVigente = agora;

  await carregarFechamentos();
  await recarregarTudo(); // o ranking já vem zerado do banco
  render();
  await mostrarFechamentoSePreciso();
}

// ---------- LIGAR ----------
async function iniciarFechamento() {
  mesVigente = mesAtualDaFamilia();

  const chipPontos = document.getElementById("pontos-total");
  if (chipPontos) chipPontos.title = "Seus pontos neste mês";

  await carregarFechamentos();
  render(); // a aba Pontos usa o histórico
  avisarUltimoDia();
  await mostrarFechamentoSePreciso();

  // A cada minuto confere se o mês virou (e também ao voltar para a aba)
  setInterval(checarViradaDeMes, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checarViradaDeMes();
  });
}
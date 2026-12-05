// Testes da lógica de lembretes push (não precisa de internet nem de banco).
// Rodar:  node --experimental-strip-types ferramentas/testes-lembretes.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  agoraEmSaoPaulo, decidirAviso, selecionarAvisos, montarMensagem, montarMensagens, formatarDuracao,
} from "../supabase/functions/enviar-lembretes/lembretes.ts";
import { rodarLembretes, enviarTeste } from "../supabase/functions/enviar-lembretes/motor.ts";

// Instante UTC a partir de um horário de Brasília (UTC-3): "2026-12-10 14:00"
const sp = (txt) => new Date(txt.replace(" ", "T") + ":00-03:00");
const FRASE = "frase";

test("relógio de São Paulo (e virada de dia)", () => {
  const a = agoraEmSaoPaulo(new Date("2026-12-05T03:30:00Z"));
  assert.equal(a.hojeISO, "2026-12-05"); assert.equal(a.hora, 0);
  const b = agoraEmSaoPaulo(new Date("2026-12-05T02:59:00Z"));
  assert.equal(b.hojeISO, "2026-12-04"); assert.equal(b.hora, 23);
  assert.equal(b.amanhaISO, "2026-12-05"); assert.equal(b.ontemISO, "2026-12-03");
});

test("evento com horário: breve / fora da janela / atrasada / antiga demais", () => {
  const ev = { id: "e1", titulo: "Reunião", data: "2026-12-10", horario: "14:30:00" };
  const ag = (h) => agoraEmSaoPaulo(sp(`2026-12-10 ${h}`));
  assert.equal(decidirAviso(ev, 30, ag("14:00")).tipo, "breve");
  assert.equal(decidirAviso(ev, 30, ag("14:00")).minutos, 30);
  assert.equal(decidirAviso(ev, 30, ag("13:59")), null);       // 31 min: ainda cedo
  assert.equal(decidirAviso(ev, 30, ag("14:30")).tipo, "breve"); // na hora exata
  assert.equal(decidirAviso(ev, 30, ag("14:31")).tipo, "atrasada");
  assert.equal(decidirAviso(ev, 30, ag("17:30")).tipo, "atrasada"); // 180 min
  assert.equal(decidirAviso(ev, 30, ag("17:31")), null);        // passou de 3 h
  assert.equal(decidirAviso(ev, 1440, agoraEmSaoPaulo(sp("2026-12-09 14:30"))).tipo, "breve"); // 1 dia antes
});

test("evento de dia todo: só depois das 8h; atrasado só no dia seguinte", () => {
  const ev = { id: "e2", titulo: "Pagar conta", data: "2026-12-10", horario: null };
  assert.equal(decidirAviso(ev, 30, agoraEmSaoPaulo(sp("2026-12-10 07:59"))), null);
  assert.equal(decidirAviso(ev, 30, agoraEmSaoPaulo(sp("2026-12-10 08:00"))).tipo, "hoje");
  assert.equal(decidirAviso(ev, 30, agoraEmSaoPaulo(sp("2026-12-11 08:00"))).tipo, "atrasada");
  assert.equal(decidirAviso(ev, 30, agoraEmSaoPaulo(sp("2026-12-11 07:00"))), null);
  assert.equal(decidirAviso(ev, 30, agoraEmSaoPaulo(sp("2026-12-12 09:00"))), null); // 2 dias depois
  assert.equal(decidirAviso(ev, 30, agoraEmSaoPaulo(sp("2026-12-09 09:00"))), null); // véspera
});

test("a chave muda se a data ou o horário mudarem (vira aviso novo)", () => {
  const ag = agoraEmSaoPaulo(sp("2026-12-10 14:10"));
  const a = decidirAviso({ id: "x", titulo: "t", data: "2026-12-10", horario: "14:30" }, 30, ag);
  const b = decidirAviso({ id: "x", titulo: "t", data: "2026-12-10", horario: "14:40" }, 30, ag);
  assert.notEqual(a.chave, b.chave);
});

test("escopo 'meus' ignora o dos outros, mas mantém o pessoal", () => {
  const ag = agoraEmSaoPaulo(sp("2026-12-10 09:40"));
  const evs = [
    { id: "a", titulo: "Meu", data: "2026-12-10", horario: "10:00", criado_por: "U1" },
    { id: "b", titulo: "Do outro", data: "2026-12-10", horario: "10:00", criado_por: "U2" },
    { id: "c", titulo: "Pessoal", data: "2026-12-10", horario: "10:00", pessoal: true },
  ];
  const meus = selecionarAvisos({ usuario_id: "U1", antecedencia_min: 30, escopo: "meus", ocultar_titulo: false }, evs, ag);
  assert.deepEqual(meus.map((x) => x.ev.id).sort(), ["a", "c"]);
  const todos = selecionarAvisos({ usuario_id: "U1", antecedencia_min: 30, escopo: "todos", ocultar_titulo: false }, evs, ag);
  assert.equal(todos.length, 3);
});

test("textos: normal, título oculto (privacidade) e resumo", () => {
  const ag = agoraEmSaoPaulo(sp("2026-12-10 09:40"));
  const av = decidirAviso({ id: "a", titulo: "Consulta", local: "Clínica", data: "2026-12-10", horario: "10:00" }, 30, ag);
  const m = montarMensagem(av, false, FRASE);
  assert.equal(m.titulo, "⏰ Consulta");
  assert.match(m.corpo, /Começa em 20 min • Clínica/);
  const oculto = montarMensagem(av, true, FRASE);
  assert.ok(!JSON.stringify(oculto).includes("Consulta") && !JSON.stringify(oculto).includes("Clínica"));
  const varios = Array.from({ length: 4 }, (_, i) => ({ ...av, chave: "k" + i }));
  const r = montarMensagens(varios, false, FRASE);
  assert.equal(r.length, 1); assert.match(r[0].corpo, /4 avisos novos/);
  assert.equal(montarMensagens(varios.slice(0, 3), false, FRASE).length, 3);
  assert.equal(formatarDuracao(90), "1 h 30 min"); assert.equal(formatarDuracao(1440), "1 dia");
});

// ---------- O MOTOR, com banco e entrega de mentira ----------
function criarBancoFalso() {
  const reservas = new Set();
  const banco = {
    removidas: [],
    assinaturas: [
      { id: "S-ana", usuario_id: "ana", endpoint: "https://e/ana", p256dh: "p", auth: "a", avisar: true, antecedencia_min: 30, escopo: "todos", ocultar_titulo: false },
      { id: "S-caio", usuario_id: "caio", endpoint: "https://e/caio", p256dh: "p", auth: "a", avisar: true, antecedencia_min: 30, escopo: "meus", ocultar_titulo: false },
      { id: "S-bia", usuario_id: "bia", endpoint: "https://e/bia", p256dh: "p", auth: "a", avisar: true, antecedencia_min: 30, escopo: "todos", ocultar_titulo: true },
    ],
    familias: [{ usuario_id: "ana", familia_id: "F1" }, { usuario_id: "caio", familia_id: "F1" }],
    eventosF: [{ id: "ef1", familia_id: "F1", titulo: "Jantar da família", data: "2026-12-10", horario: "10:00", criado_por: "ana" },
               { id: "ef2", familia_id: "F2", titulo: "De outra família", data: "2026-12-10", horario: "10:00", criado_por: "zed" }],
    eventosP: [{ id: "ep1", usuario_id: "bia", titulo: "Terapia secreta da Bia", data: "2026-12-10", horario: "10:00" },
               { id: "ep2", usuario_id: "ana", titulo: "Aniversário surpresa", data: "2026-12-10", horario: "10:00" }],
  };
  const repo = {
    assinaturasAtivas: async () => banco.assinaturas.filter((s) => s.avisar),
    membros: async (ids) => banco.familias.filter((m) => ids.includes(m.usuario_id)),
    eventosFamilia: async (fams) => banco.eventosF.filter((e) => fams.includes(e.familia_id)),
    eventosPessoais: async (ids) => banco.eventosP.filter((e) => ids.includes(e.usuario_id)),
    reservar: async (id, chaves) => { const novas = []; for (const c of chaves) { const k = id + "#" + c; if (!reservas.has(k)) { reservas.add(k); novas.push(c); } } return novas; },
    liberar: async (id, chaves) => chaves.forEach((c) => reservas.delete(id + "#" + c)),
    removerAssinatura: async (id) => { banco.removidas.push(id); banco.assinaturas = banco.assinaturas.filter((s) => s.id !== id); },
    limparAntigos: async () => {},
  };
  return { banco, repo };
}

test("motor: cada pessoa recebe SÓ o que pode ver (privacidade) e ninguém recebe duas vezes", async () => {
  const { repo } = criarBancoFalso();
  const enviados = [];
  const entregar = async (s, m) => { enviados.push({ para: s.usuario_id, ...m }); return { ok: true }; };
  const agora = sp("2026-12-10 09:40");

  const r1 = await rodarLembretes(repo, entregar, agora, () => FRASE);
  const de = (u) => enviados.filter((e) => e.para === u);
  assert.equal(de("ana").length, 2);                                   // jantar da família + aniversário pessoal dela
  assert.ok(de("ana").some((e) => e.titulo.includes("Jantar da família")));
  assert.ok(de("ana").some((e) => e.titulo.includes("Aniversário surpresa")));
  assert.equal(de("caio").length, 0);                                  // escopo "meus": o jantar é da Ana
  assert.equal(de("bia").length, 1);                                   // só o pessoal dela
  assert.ok(!JSON.stringify(de("bia")).includes("Terapia"));           // título oculto na notificação
  assert.ok(!enviados.some((e) => e.para !== "bia" && /Terapia/.test(JSON.stringify(e)))); // ninguém vê o pessoal da Bia
  assert.ok(!enviados.some((e) => /outra família/i.test(JSON.stringify(e))));              // nem de outra família
  assert.equal(r1.avisosEnviados, 3);

  const antes = enviados.length;
  await rodarLembretes(repo, entregar, sp("2026-12-10 09:41"), () => FRASE);   // 1 min depois
  assert.equal(enviados.length, antes, "não pode repetir o mesmo aviso");
});

test("motor: duas execuções ao mesmo tempo não duplicam", async () => {
  const { repo } = criarBancoFalso();
  let n = 0;
  const entregar = async () => { n++; return { ok: true }; };
  await Promise.all([rodarLembretes(repo, entregar, sp("2026-12-10 09:40"), () => FRASE), rodarLembretes(repo, entregar, sp("2026-12-10 09:40"), () => FRASE)]);
  assert.equal(n, 3);
});

test("motor: falha temporária tenta de novo; aparelho expirado (410) é removido", async () => {
  const { banco, repo } = criarBancoFalso();
  let falhar = true; const enviados = [];
  const entregar = async (s, m) => {
    if (s.id === "S-bia") return { ok: false, removerAparelho: true, erro: "410" };
    if (falhar) return { ok: false, erro: "503 indisponível" };
    enviados.push(s.usuario_id); return { ok: true };
  };
  const r1 = await rodarLembretes(repo, entregar, sp("2026-12-10 09:40"), () => FRASE);
  assert.equal(r1.avisosEnviados, 0); assert.equal(r1.falhas, 1); assert.equal(r1.aparelhosRemovidos, 1);
  assert.deepEqual(banco.removidas, ["S-bia"]);
  falhar = false;
  const r2 = await rodarLembretes(repo, entregar, sp("2026-12-10 09:41"), () => FRASE);
  assert.equal(r2.avisosEnviados, 2);                                  // a Ana recebeu na nova tentativa
  assert.deepEqual(enviados, ["ana", "ana"]);
});

test("motor: quem desligou os avisos não recebe; sem inscrições não quebra", async () => {
  const { banco, repo } = criarBancoFalso();
  banco.assinaturas.forEach((s) => (s.avisar = false));
  let n = 0;
  const r = await rodarLembretes(repo, async () => { n++; return { ok: true }; }, sp("2026-12-10 09:40"));
  assert.equal(n, 0); assert.equal(r.assinaturas, 0);
});

test("teste real: manda só para os aparelhos da própria pessoa", async () => {
  const { banco, repo } = criarBancoFalso();
  const para = [];
  const r = await enviarTeste(banco.assinaturas.filter((s) => s.usuario_id === "ana"), async (s) => { para.push(s.usuario_id); return { ok: true }; }, repo, FRASE);
  assert.deepEqual(para, ["ana"]); assert.equal(r.enviadas, 1);
  const r2 = await enviarTeste([], async () => ({ ok: true }), repo, FRASE);
  assert.equal(r2.aparelhos, 0);
});

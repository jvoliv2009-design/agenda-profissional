// ==========================================================
// lembretes.ts — As REGRAS de "quando avisar" e "o que escrever".
// Só lógica: não acessa internet nem banco. Por isso dá para testar.
// Espelha o que o app já fazia na tela (notificaçoes.js).
// ==========================================================

export const FUSO = "America/Sao_Paulo"; // o mesmo fuso usado no resto do app
export const HORA_AVISO_DIA_TODO = 8;    // tarefas "dia todo" avisam às 8h
export const LIMITE_ATRASO_MIN = 180;    // só avisa "atrasada" até 3 h depois do horário
export const MAX_AVISOS_SEPARADOS = 3;   // acima disso, manda um resumo só

export interface Agora {
  hojeISO: string;
  ontemISO: string;
  amanhaISO: string;
  hora: number;
  minutosAbsolutos: number; // "relógio de parede" de São Paulo em minutos (serve só para subtrair)
}

export interface EventoAviso {
  id: string;
  titulo: string;
  local?: string | null;
  data: string;            // "2026-12-10"
  horario?: string | null; // "14:30" ou "14:30:00" ou vazio (dia todo)
  criado_por?: string | null;
  pessoal?: boolean;       // true = compromisso da agenda pessoal
}

export type TipoAviso = "breve" | "hoje" | "atrasada";

export interface Aviso {
  tipo: TipoAviso;
  ev: EventoAviso;
  minutos: number | null;
  chave: string;
}

export interface ConfigAviso {
  usuario_id: string;
  antecedencia_min: number;
  escopo: string; // "todos" | "meus"
  ocultar_titulo: boolean;
}

export function somarDiasISO(iso: string, dias: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

function minutosDeParede(iso: string, hhmm: string): number {
  const [a, m, d] = iso.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  return Date.UTC(a, m - 1, d, h, mi) / 60000;
}

export function agoraEmSaoPaulo(instante: Date = new Date()): Agora {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(instante);
  const p: Record<string, string> = {};
  for (const x of partes) p[x.type] = x.value;
  const hojeISO = `${p.year}-${p.month}-${p.day}`;
  return {
    hojeISO,
    ontemISO: somarDiasISO(hojeISO, -1),
    amanhaISO: somarDiasISO(hojeISO, 1),
    hora: Number(p.hour),
    minutosAbsolutos: minutosDeParede(hojeISO, `${p.hour}:${p.minute}`),
  };
}

function horaCurta(h?: string | null): string {
  return h ? h.slice(0, 5) : "";
}

// Mesma "identidade" usada no app: se a data/hora muda, vira um aviso novo.
export function chaveDoAviso(ev: EventoAviso, tipo: TipoAviso): string {
  return `${ev.id}|${tipo}|${ev.data}|${horaCurta(ev.horario)}`;
}

export function decidirAviso(ev: EventoAviso, antecedenciaMin: number, agora: Agora): Aviso | null {
  const hhmm = horaCurta(ev.horario);

  if (hhmm) {
    const minutos = minutosDeParede(ev.data, hhmm) - agora.minutosAbsolutos;
    if (minutos < 0) {
      if (-minutos > LIMITE_ATRASO_MIN) return null;
      return { tipo: "atrasada", ev, minutos, chave: chaveDoAviso(ev, "atrasada") };
    }
    if (minutos <= antecedenciaMin) {
      return { tipo: "breve", ev, minutos, chave: chaveDoAviso(ev, "breve") };
    }
    return null;
  }

  // Evento de dia todo: só depois das 8h
  if (agora.hora < HORA_AVISO_DIA_TODO) return null;
  if (ev.data === agora.hojeISO) return { tipo: "hoje", ev, minutos: null, chave: chaveDoAviso(ev, "hoje") };
  if (ev.data === agora.ontemISO) return { tipo: "atrasada", ev, minutos: null, chave: chaveDoAviso(ev, "atrasada") };
  return null;
}

export function selecionarAvisos(config: ConfigAviso, eventos: EventoAviso[], agora: Agora): Aviso[] {
  const lista: Aviso[] = [];
  for (const ev of eventos) {
    if (config.escopo === "meus" && !ev.pessoal && ev.criado_por !== config.usuario_id) continue;
    const aviso = decidirAviso(ev, config.antecedencia_min, agora);
    if (aviso) lista.push(aviso);
  }
  const ordem = (a: Aviso) => a.ev.data + " " + (horaCurta(a.ev.horario) || "00:00");
  return lista.sort((a, b) => ordem(a).localeCompare(ordem(b)));
}

// ---------- TEXTOS ----------

// Mantenha estas frases iguais às do config.JS (CONFIG.frases)
export const FRASES = [
  "Você está no caminho certo. Continue assim! 💪",
  "Um passo de cada vez, e você chega lá. 🚀",
  "Bom trabalho! Cada tarefa feita conta. ✅",
  "Foco e constância levam longe. 🌟",
  "Você consegue! Falta pouco. 🙌",
  "A organização de hoje traz a tranquilidade de amanhã. 🌿",
  "Que orgulho do seu esforço! 👏",
  "Respire fundo e faça o seu melhor. 💙",
];

export function formatarDuracao(minutos: number): string {
  const total = Math.max(0, Math.round(minutos));
  if (total < 1) return "menos de 1 min";
  if (total < 60) return `${total} min`;
  if (total < 1440) {
    const h = Math.floor(total / 60);
    const r = total % 60;
    return r ? `${h} h ${r} min` : `${h} h`;
  }
  const dias = Math.floor(total / 1440);
  return `${dias} ${dias === 1 ? "dia" : "dias"}`;
}

export interface Mensagem {
  titulo: string;
  corpo: string;
  tag: string;
}

const TITULO_GENERICO = "🔔 Agenda Profissional";

// frase: texto motivacional já escolhido (recebido de fora, para o teste ser previsível)
export function montarMensagem(aviso: Aviso, ocultarTitulo: boolean, frase: string): Mensagem {
  const ev = aviso.ev;
  let titulo: string;
  let corpo: string;

  if (aviso.tipo === "breve") {
    const local = ev.local ? ` • ${ev.local}` : "";
    titulo = `⏰ ${ev.titulo}`;
    corpo = `Começa em ${formatarDuracao(aviso.minutos ?? 0)}${local}`;
  } else if (aviso.tipo === "hoje") {
    titulo = `📅 ${ev.titulo}`;
    corpo = "É hoje (dia todo)";
  } else {
    titulo = `⚠️ ${ev.titulo}`;
    corpo = "Está atrasada";
  }

  if (ocultarTitulo) {
    titulo = TITULO_GENERICO;
    corpo = aviso.tipo === "atrasada" ? "Você tem um compromisso atrasado." : "Você tem um compromisso chegando.";
  }
  return { titulo, corpo: `${corpo}\n${frase}`, tag: aviso.chave };
}

export function montarMensagens(avisos: Aviso[], ocultarTitulo: boolean, frase: string): Mensagem[] {
  if (avisos.length === 0) return [];
  if (avisos.length > MAX_AVISOS_SEPARADOS) {
    return [{
      titulo: TITULO_GENERICO,
      corpo: `Você tem ${avisos.length} avisos novos.\n${frase}`,
      tag: "resumo-" + avisos[0].chave,
    }];
  }
  return avisos.map((a) => montarMensagem(a, ocultarTitulo, frase));
}

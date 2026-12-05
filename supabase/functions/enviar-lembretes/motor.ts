// ==========================================================
// motor.ts — Faz o trabalho de ponta a ponta, mas SEM saber de onde
// vêm os dados nem como a mensagem é entregue (isso entra por "Repositorio"
// e "Entregador"). Assim dá para testar tudo sem internet.
// ==========================================================

import {
  agoraEmSaoPaulo, selecionarAvisos, montarMensagens, FRASES,
  type Agora, type EventoAviso, type Mensagem,
} from "./lembretes.ts";

export interface Assinatura {
  id: string;
  usuario_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  avisar: boolean;
  antecedencia_min: number;
  escopo: string;
  ocultar_titulo: boolean;
}

export interface EventoFamilia extends EventoAviso {
  familia_id: string;
}

export interface Repositorio {
  assinaturasAtivas(): Promise<Assinatura[]>;
  membros(usuarioIds: string[]): Promise<{ usuario_id: string; familia_id: string }[]>;
  eventosFamilia(familiaIds: string[], de: string, ate: string): Promise<EventoFamilia[]>;
  eventosPessoais(usuarioIds: string[], de: string, ate: string): Promise<(EventoAviso & { usuario_id: string })[]>;
  // Tenta "reservar" os avisos. Devolve só os que NÃO tinham sido enviados antes.
  reservar(assinaturaId: string, chaves: string[]): Promise<string[]>;
  liberar(assinaturaId: string, chaves: string[]): Promise<void>;
  removerAssinatura(assinaturaId: string): Promise<void>;
  limparAntigos(): Promise<void>;
}

export interface ResultadoEnvio {
  ok: boolean;
  removerAparelho?: boolean; // o aparelho não existe mais (404/410)
  erro?: string;
}

export type Entregador = (a: Assinatura, m: Mensagem) => Promise<ResultadoEnvio>;

export interface Resumo {
  assinaturas: number;
  avisosEnviados: number;
  falhas: number;
  aparelhosRemovidos: number;
}

export async function rodarLembretes(
  repo: Repositorio,
  entregar: Entregador,
  instante: Date = new Date(),
  sortearFrase: () => string = () => FRASES[Math.floor(Math.random() * FRASES.length)],
): Promise<Resumo> {
  const resumo: Resumo = { assinaturas: 0, avisosEnviados: 0, falhas: 0, aparelhosRemovidos: 0 };
  const agora: Agora = agoraEmSaoPaulo(instante);

  const assinaturas = await repo.assinaturasAtivas();
  resumo.assinaturas = assinaturas.length;
  if (assinaturas.length === 0) return resumo;

  const usuarios = [...new Set(assinaturas.map((a) => a.usuario_id))];
  const membros = await repo.membros(usuarios);
  const familias = [...new Set(membros.map((m) => m.familia_id))];

  // Ontem, hoje e amanhã bastam (a antecedência máxima é de 1 dia)
  const de = agora.ontemISO;
  const ate = agora.amanhaISO;
  const [deFamilia, pessoais] = await Promise.all([
    familias.length ? repo.eventosFamilia(familias, de, ate) : Promise.resolve([] as EventoFamilia[]),
    repo.eventosPessoais(usuarios, de, ate),
  ]);

  for (const sub of assinaturas) {
    const minhasFamilias = new Set(membros.filter((m) => m.usuario_id === sub.usuario_id).map((m) => m.familia_id));
    const visiveis: EventoAviso[] = [
      ...deFamilia.filter((e) => minhasFamilias.has(e.familia_id)),
      ...pessoais.filter((e) => e.usuario_id === sub.usuario_id).map((e) => ({ ...e, pessoal: true })),
    ];

    const avisos = selecionarAvisos(sub, visiveis, agora);
    if (avisos.length === 0) continue;

    // Reserva ANTES de enviar: se duas execuções se sobrepuserem, só uma avisa
    const novas = await repo.reservar(sub.id, avisos.map((a) => a.chave));
    const novos = avisos.filter((a) => novas.includes(a.chave));
    if (novos.length === 0) continue;

    let removido = false;
    for (const msg of montarMensagens(novos, sub.ocultar_titulo, sortearFrase())) {
      const r = await entregar(sub, msg);
      if (r.ok) {
        resumo.avisosEnviados++;
      } else if (r.removerAparelho) {
        await repo.removerAssinatura(sub.id);
        resumo.aparelhosRemovidos++;
        removido = true;
        break;
      } else {
        resumo.falhas++;
        console.error("Falha ao enviar:", sub.id, r.erro);
        // Falha temporária: libera a reserva para tentar de novo no próximo minuto
        await repo.liberar(sub.id, novos.map((a) => a.chave));
        break;
      }
    }
    if (removido) continue;
  }

  await repo.limparAntigos();
  return resumo;
}

// Teste real: manda uma notificação para os aparelhos da própria pessoa
export async function enviarTeste(
  assinaturasDaPessoa: Assinatura[],
  entregar: Entregador,
  repo: Pick<Repositorio, "removerAssinatura">,
  frase: string,
): Promise<{ aparelhos: number; enviadas: number; falhas: number; erros: string[] }> {
  const saida = { aparelhos: assinaturasDaPessoa.length, enviadas: 0, falhas: 0, erros: [] as string[] };
  for (const sub of assinaturasDaPessoa) {
    const r = await entregar(sub, {
      titulo: "🔔 Agenda Profissional",
      corpo: `Tudo certo! As notificações estão chegando neste aparelho.\n${frase}`,
      tag: "teste",
    });
    if (r.ok) saida.enviadas++;
    else {
      saida.falhas++;
      if (r.erro) saida.erros.push(r.erro);
      if (r.removerAparelho) await repo.removerAssinatura(sub.id);
    }
  }
  return saida;
}

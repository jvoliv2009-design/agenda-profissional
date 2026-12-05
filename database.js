/* ==========================================================
   database.js — Conversa com as tabelas e funções do Supabase

   Regra deste arquivo:
   - funções de LEITURA devolvem os dados (ou null se falhou);
   - funções de AÇÃO devolvem { data, error } para a tela decidir o que mostrar.
   ========================================================== */

// Traduz o erro para uma mensagem em português.
// Os erros que nós mesmos criamos no banco (raise exception) têm código P0001:
// esses já estão em português e são mostrados como estão.
function textoDeErro(error) {
  if (error && error.code === "P0001") return error.message;
  return traduzirErro(error);
}

// ---------- PERFIL ----------
async function buscarMeuPerfil() {
  const { data: sessao } = await clienteSupabase.auth.getSession();
  if (!sessao.session) return null;

  const { data, error } = await clienteSupabase
    .from("profiles")
    .select("id, nome, email, avatar, criado_em")
    .eq("id", sessao.session.user.id)
    .single();

  if (error) {
    console.error("Erro ao buscar perfil:", error.message);
    return null;
  }
  return data;
}

// campos: { nome } e/ou { avatar } (avatar = texto da imagem, ou null para remover)
async function atualizarMeuPerfil(usuarioId, campos) {
  const resposta = await clienteSupabase
    .from("profiles")
    .update(campos)
    .eq("id", usuarioId)
    .select("id, nome, avatar");

  if (!resposta.error && (!resposta.data || resposta.data.length === 0)) {
    return { data: null, error: { code: "P0001", message: "Não foi possível salvar o seu perfil." } };
  }
  return resposta;
}

// ---------- MODO DA AGENDA (pessoal ou familiar) ----------

// Devolve { modo: "pessoal" | "familiar" | null }  (null = a pessoa ainda não escolheu)
// ou { erro: true } se não deu para saber (sem conexão, por exemplo).
async function buscarModoAgenda() {
  const { data: sessao } = await clienteSupabase.auth.getSession();
  if (!sessao.session) return { modo: null };

  const { data, error } = await clienteSupabase
    .from("agenda_preferencias")
    .select("modo")
    .eq("usuario_id", sessao.session.user.id)
    .maybeSingle();

  if (error) {
    // Se a atualização do banco (bloco-14.sql) ainda não foi aplicada, a tabela não existe.
    // Nesse caso o app continua funcionando como sempre funcionou (agenda familiar).
    const semTabela =
      error.code === "PGRST205" || error.code === "42P01" ||
      /could not find the table|does not exist|schema cache/i.test(error.message || "");
    if (semTabela) return { modo: "familiar", semBanco: true };
    console.error("Erro ao buscar o modo da agenda:", error.message);
    return { erro: true };
  }
  return { modo: data ? data.modo : null };
}

async function definirModoAgenda(modo) {
  return await clienteSupabase.rpc("definir_modo_agenda", { p_modo: modo });
}

// ---------- COMPROMISSOS PESSOAIS (agenda pessoal: só o dono vê) ----------

function paraEventoPessoal(linha) {
  return {
    id: linha.id,
    titulo: linha.titulo,
    descricao: linha.descricao,
    data: linha.data,
    horario: linha.horario ? linha.horario.slice(0, 5) : "",
    local: linha.local,
    categoria: linha.categoria,
    prioridade: linha.prioridade,
    concluido: linha.concluido,
    concluidoPor: linha.concluido ? linha.usuario_id : null,
    concluidoEm: linha.concluido_em,
    criadoPor: linha.usuario_id,
  };
}

async function buscarEventosPessoais() {
  const { data, error } = await clienteSupabase
    .from("personal_events")
    .select("id, usuario_id, titulo, descricao, data, horario, local, categoria, prioridade, concluido, concluido_em")
    .order("data", { ascending: true });

  if (error) {
    console.error("Erro ao buscar compromissos pessoais:", error.message);
    return null;
  }
  return data.map(paraEventoPessoal);
}

// Não enviamos usuario_id: o banco usa o da pessoa logada (ninguém cria em nome de outro).
async function criarEventoPessoal(dados) {
  return await clienteSupabase
    .from("personal_events")
    .insert(paraLinhaDoBanco(dados))
    .select("id")
    .single();
}

async function atualizarEventoPessoal(id, dados) {
  const resposta = await clienteSupabase
    .from("personal_events")
    .update(paraLinhaDoBanco(dados))
    .eq("id", id)
    .select("id");

  if (!resposta.error && resposta.data.length === 0) {
    return { data: null, error: { code: "P0001", message: "Este compromisso não pode ser alterado: tarefas concluídas ficam travadas." } };
  }
  return resposta;
}

async function excluirEventoPessoal(id) {
  const resposta = await clienteSupabase.from("personal_events").delete().eq("id", id).select("id");
  if (!resposta.error && resposta.data.length === 0) {
    return { data: null, error: { code: "P0001", message: "Este compromisso não pode ser excluído. Tarefas concluídas ficam travadas." } };
  }
  return resposta;
}

async function concluirTarefaPessoal(id) {
  return await clienteSupabase.rpc("concluir_tarefa_pessoal", { p_evento: id });
}

// ---------- FAMÍLIA: LEITURA ----------

// Devolve { funcao, familia }, ou null se a pessoa NÃO tem família,
// ou { erro: true } se não deu para saber (sem conexão, por exemplo)
async function buscarMinhaFamilia() {
  const { data: sessao } = await clienteSupabase.auth.getSession();
  if (!sessao.session) return null;

  const { data, error } = await clienteSupabase
    .from("family_members")
    .select("funcao, families ( id, nome, criado_em )")
    .eq("usuario_id", sessao.session.user.id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao buscar família:", error.message);
    return { erro: true }; // não sabemos se tem família: NÃO é o mesmo que "não tem"
  }
  if (!data) return null;
  return { funcao: data.funcao, familia: data.families };
}

// Devolve a lista de membros (com nome, foto e pedido de administrador), ou null se falhar
async function buscarMembros(familiaId) {
  const { data, error } = await clienteSupabase
    .from("family_members")
    .select("id, usuario_id, funcao, criado_em, pedido_admin_em, profiles ( nome, avatar )")
    .eq("familia_id", familiaId)
    .order("criado_em", { ascending: true });

  if (error) {
    console.error("Erro ao buscar membros:", error.message);
    return null;
  }
  return data.map((m) => ({
    id: m.id,
    usuarioId: m.usuario_id,
    funcao: m.funcao,
    pedidoAdminEm: m.pedido_admin_em,
    nome: m.profiles ? m.profiles.nome : "Alguém",
    avatar: m.profiles ? m.profiles.avatar : null,
  }));
}

// ---------- FAMÍLIA: AÇÕES (chamam as funções do banco) ----------
async function criarFamilia(nome) {
  return await clienteSupabase.rpc("criar_familia", { p_nome: nome });
}

async function entrarNaFamilia(codigo) {
  return await clienteSupabase.rpc("entrar_na_familia", { p_codigo: codigo });
}

async function buscarCodigoConvite() {
  return await clienteSupabase.rpc("meu_codigo_de_convite");
}

async function gerarNovoCodigo() {
  return await clienteSupabase.rpc("gerar_novo_codigo");
}

async function renomearFamilia(nome) {
  return await clienteSupabase.rpc("renomear_familia", { p_nome: nome });
}

async function removerMembro(usuarioId) {
  return await clienteSupabase.rpc("remover_membro", { p_usuario: usuarioId });
}

async function sairDaFamilia() {
  return await clienteSupabase.rpc("sair_da_familia");
}

async function pedirParaSerAdmin() {
  return await clienteSupabase.rpc("pedir_para_ser_admin");
}

async function cancelarPedidoAdmin() {
  return await clienteSupabase.rpc("cancelar_pedido_admin");
}

async function responderPedidoAdmin(usuarioId, aprovar) {
  return await clienteSupabase.rpc("responder_pedido_admin", { p_usuario: usuarioId, p_aprovar: aprovar });
}

async function virarMembro() {
  return await clienteSupabase.rpc("virar_membro");
}

// ---------- EVENTOS (TAREFAS) ----------

// Converte uma linha do banco (nomes_com_underline) para o formato que a tela usa
function paraEventoDoApp(linha) {
  return {
    id: linha.id,
    titulo: linha.titulo,
    descricao: linha.descricao,
    data: linha.data,
    horario: linha.horario ? linha.horario.slice(0, 5) : "", // "14:30:00" -> "14:30"
    local: linha.local,
    categoria: linha.categoria,
    prioridade: linha.prioridade,
    concluido: linha.concluido,
    concluidoPor: linha.concluido_por,
    concluidoEm: linha.concluido_em,
    criadoPor: linha.criado_por,
  };
}

// Converte os dados do formulário para o formato do banco.
// Repare: NÃO enviamos criado_por nem concluido — o banco cuida disso.
function paraLinhaDoBanco(dados) {
  return {
    titulo: dados.titulo,
    descricao: dados.descricao,
    data: dados.data,
    horario: dados.horario || null, // vazio vira "sem horário"
    local: dados.local,
    categoria: dados.categoria,
    prioridade: dados.prioridade,
  };
}

async function buscarEventos(familiaId) {
  const { data, error } = await clienteSupabase
    .from("events")
    .select("id, titulo, descricao, data, horario, local, categoria, prioridade, concluido, concluido_por, concluido_em, criado_por")
    .eq("familia_id", familiaId)
    .order("data", { ascending: true });

  if (error) {
    console.error("Erro ao buscar eventos:", error.message);
    return null; // null = "falhou" (diferente de uma lista vazia, que significa "sem eventos")
  }
  return data.map(paraEventoDoApp);
}

async function criarEvento(familiaId, dados) {
  return await clienteSupabase
    .from("events")
    .insert({ familia_id: familiaId, ...paraLinhaDoBanco(dados) })
    .select("id")
    .single();
}

// ATENÇÃO: quando uma regra de segurança (RLS) impede uma alteração,
// o banco NÃO dá erro: ele simplesmente não altera nenhuma linha.
// Por isso pedimos de volta as linhas alteradas (.select) e conferimos.
async function atualizarEvento(id, dados) {
  const resposta = await clienteSupabase
    .from("events")
    .update(paraLinhaDoBanco(dados))
    .eq("id", id)
    .select("id");

  if (!resposta.error && resposta.data.length === 0) {
    return {
      data: null,
      error: { code: "P0001", message: "Esta tarefa não pode ser alterada: só quem a criou pode editá-la, e apenas enquanto não estiver concluída." },
    };
  }
  return resposta;
}

async function excluirEventoNoBanco(id) {
  const resposta = await clienteSupabase
    .from("events")
    .delete()
    .eq("id", id)
    .select("id");

  if (!resposta.error && resposta.data.length === 0) {
    return {
      data: null,
      error: { code: "P0001", message: "Esta tarefa não pode ser excluída. Tarefas concluídas ficam travadas." },
    };
  }
  return resposta;
}

// Marca como concluída. Não existe "desfazer": o banco recusa reabrir.
async function concluirTarefaNoBanco(id) {
  return await clienteSupabase.rpc("concluir_tarefa", { p_evento: id });
}

// Ranking do mês: quem concluiu mais tarefas
async function buscarRanking() {
  const { data, error } = await clienteSupabase.rpc("ranking_da_familia");
  if (error) {
    console.error("Erro ao buscar ranking:", error.message);
    return null;
  }
  return data.map((r) => ({ usuarioId: r.usuario_id, nome: r.nome, tarefas: Number(r.tarefas) }));
}

// ---------- FECHAMENTO MENSAL ----------

// Pede ao banco para "tirar a foto" dos meses que já terminaram
async function fecharMesesPendentes() {
  return await clienteSupabase.rpc("fechar_meses_pendentes");
}

// Lê o histórico de resultados mensais da família
async function buscarFechamentos(familiaId) {
  const { data, error } = await clienteSupabase
    .from("fechamentos")
    .select("mes, usuario_id, nome, tarefas, posicao")
    .eq("familia_id", familiaId)
    .order("mes", { ascending: false })
    .order("posicao", { ascending: true })
    .limit(240);

  if (error) {
    console.error("Erro ao buscar fechamentos:", error.message);
    return [];
  }
  return data.map((f) => ({
    mes: f.mes.slice(0, 7), // "2026-09-01" -> "2026-09"
    usuarioId: f.usuario_id,
    nome: f.nome,
    tarefas: f.tarefas,
    posicao: f.posicao,
  }));
}

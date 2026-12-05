/* ==========================================================
   ajuda.js — Aba "Ajuda": tutorial passo a passo de cada recurso
   Para mudar um texto, basta editar a lista abaixo.
   ========================================================== */

const AJUDA = [
  {
    id: "conta",
    titulo: "👤 Como criar minha conta",
    intro: "Você só precisa fazer isso uma vez.",
    passos: [
      "Abra o endereço do aplicativo e toque em “Ainda não tenho conta — Criar conta”.",
      "Escreva o seu nome, o seu e-mail e uma senha de pelo menos 6 caracteres. Repita a senha.",
      "Toque em “Criar conta”.",
      "Abra o seu e-mail, procure a mensagem “Confirme seu e-mail” e toque no botão ou no link dela. Se não a encontrar, olhe também a caixa de spam.",
      "Volte ao aplicativo, toque em “Entrar” e use o seu e-mail e a sua senha.",
    ],
  },
  {
    id: "modo",
    titulo: "🧭 Agenda pessoal ou agenda familiar",
    intro: "Na primeira vez, você escolhe como quer usar a agenda. Dá para mudar depois, em “Meu perfil”.",
    passos: [
      "AGENDA PESSOAL: só você usa. Seus compromissos são privados e ninguém mais consegue vê-los. Não precisa criar nem entrar em família.",
      "AGENDA FAMILIAR: você usa junto com outras pessoas, compartilhando compromissos e participando do ranking do mês.",
      "Para ir da pessoal para a familiar: “Meu perfil” > “Quero usar uma agenda familiar”. Seus compromissos pessoais ficam guardados.",
      "Para ir da familiar para a pessoal: “Meu perfil” > “Usar somente a agenda pessoal”. Você sai da família e passa a ter uma agenda só sua.",
    ],
  },
  {
    id: "familia-criar",
    titulo: "👨‍👩‍👧 Criar ou entrar em uma família",
    soFamilia: true,
    intro: "Só para quem escolheu a agenda familiar.",
    passos: [
      "Para CRIAR: na tela “Sua família”, escreva um nome e toque em “Criar família”. Você passa a ser o administrador.",
      "Para ENTRAR em uma família que já existe: peça o código de convite a um administrador, digite-o em “Entrar com um código de convite” e toque em “Entrar na família”.",
      "Se aparecer “Código inválido”, confira se digitou o código exatamente como recebido (são 8 letras e números).",
    ],
  },
  {
    id: "convidar",
    soFamilia: true,
    titulo: "✉️ Como convidar outras pessoas (administradores)",
    passos: [
      "Toque no menu ☰ (as três linhas, no canto esquerdo) e escolha “Família”.",
      "Toque em “Copiar” ao lado do código de convite e envie o código à pessoa (por exemplo, pelo WhatsApp).",
      "A pessoa cria a conta dela e digita o código na tela “Sua família”.",
      "Se o código cair em mãos erradas, toque em “Novo código”. O código antigo deixa de funcionar.",
    ],
  },
  {
    id: "criar-tarefa",
    titulo: "➕ Criar uma tarefa",
    passos: [
      "Toque no botão redondo “+” no canto inferior direito.",
      "Escreva o título e escolha a data. O horário é opcional: sem horário, a tarefa vale para o dia todo.",
      "Se quiser, informe o local, a categoria, a prioridade e uma descrição.",
      "Toque em “Salvar”. A tarefa aparece para todos os membros da família.",
    ],
  },
  {
    id: "editar",
    titulo: "✏️ Editar ou excluir uma tarefa",
    intro: "Cada pessoa cuida das suas próprias tarefas.",
    passos: [
      "Procure a tarefa na lista. Os botões ✏️ (editar) e 🗑️ (excluir) só aparecem nas tarefas que VOCÊ criou e que ainda não foram concluídas.",
      "Toque em ✏️, mude o que precisar e toque em “Salvar”.",
      "Para apagar, toque em 🗑️ e confirme. Administradores também podem excluir tarefas pendentes de outras pessoas.",
      "Depois de concluída, uma tarefa não pode mais ser editada nem excluída.",
    ],
  },
  {
    id: "concluir",
    titulo: "✅ Concluir uma tarefa",
    passos: [
      "Quando a tarefa for realizada, toque no botão redondo ✓ do cartão dela.",
      "Confirme em “Concluir”. Atenção: depois de concluída, a tarefa NÃO pode ser reaberta.",
      "O cartão fica marcado como concluído e mostra o nome de quem a concluiu.",
      "Cada tarefa concluída conta no seu ranking do mês.",
    ],
  },
  {
    id: "ranking",
    soFamilia: true,
    titulo: "🏆 Ranking do mês",
    passos: [
      "Abra o menu ☰ e escolha “Ranking”.",
      "O ranking mostra quantas tarefas cada pessoa concluiu NESTE mês. Quem concluiu mais fica no topo.",
      "No último dia do mês, o aplicativo avisa quem está na frente.",
      "Quando o mês termina, o campeão é anunciado e o ranking recomeça do zero. Os campeões dos meses anteriores ficam guardados na própria tela do ranking.",
    ],
  },
  {
    id: "navegar",
    titulo: "🧭 Como navegar e procurar",
    passos: [
      "Toque no menu ☰ para abrir a lista de telas: Início, Mês, Semana, Dia, Próximos, Avisos, Ranking, Família, Meu perfil e Ajuda. (Ranking e Família aparecem só na agenda familiar.)",
      "No Mês, na Semana e no Dia, use as setas ‹ › para mudar o período e o botão “Hoje” para voltar à data de hoje.",
      "No Mês, toque em um dia para ver as tarefas dele.",
      "Para procurar, escreva na barra “Buscar tarefas, locais, pessoas...”. Use o filtro ao lado para ver só as pendentes ou só as concluídas.",
      "Para sair da busca, apague o texto ou escolha outra tela no menu.",
    ],
  },
  {
    id: "avisos",
    titulo: "🔔 Avisos e notificações",
    passos: [
      "Quando uma tarefa está chegando, ou atrasada, aparece um aviso na tela e um número no botão ☰.",
      "Abra o menu ☰ e escolha “Avisos” para ver a lista e ajustar com quanto tempo de antecedência quer ser avisado.",
      "Para receber os avisos NO CELULAR, mesmo com o app fechado, abra “Avisos”, toque em “Ativar notificações neste aparelho” e escolha “Permitir”.",
      "Depois toque em “Enviar notificação de teste”: ela deve aparecer em poucos segundos.",
      "IPHONE: as notificações só funcionam com o app instalado na tela inicial (iOS 16.4 ou mais novo). Instale, abra pelo ícone e ative.",
      "Cada aparelho tem a sua própria configuração. Ao sair da conta, o aparelho deixa de receber os avisos dela.",
      "Os avisos mostram o título do compromisso; se preferir, ative “Esconder o título na tela bloqueada”.",
    ],
  },
  {
    id: "notificacao-nao-chega",
    titulo: "🛎️ A notificação não chega no celular",
    passos: [
      "Confirme em “Avisos” que aparece “Notificações ativadas neste aparelho” e toque em “Enviar notificação de teste”.",
      "ANDROID/SAMSUNG: abra Configurações > Aplicativos > (Chrome, Samsung Internet ou Agenda) > Notificações e deixe tudo permitido.",
      "SAMSUNG: em Configurações > Bateria, tire o app/navegador de “Apps em suspensão” e de “Apps em suspensão profunda”, e deixe o uso de bateria como “Sem restrições”.",
      "Modo “Não perturbe”, “Economia de energia” e o modo foco silenciam as notificações.",
      "IPHONE: o app precisa estar instalado na tela inicial. Em Ajustes > Notificações > Agenda, deixe “Permitir notificações” ligado.",
      "Se você trocou de aparelho ou limpou os dados do navegador, ative as notificações de novo.",
    ],
  },
  {
    id: "familia-gerir",
    soFamilia: true,
    titulo: "🛠️ Família: administradores e membros",
    passos: [
      "Administrador: pode gerar um novo código, renomear a família, remover membros (✖) e responder aos pedidos de administrador.",
      "Membro: pode criar tarefas, editar as suas e concluir tarefas.",
      "Para sair da família, abra “Família” e toque em “Sair da família”. Depois você pode entrar em outra com um código.",
      "O último administrador só pode sair depois de aprovar outro administrador ou de remover os demais membros.",
    ],
  },
  {
    id: "perfil",
    titulo: "🖼️ Meu perfil: foto, nome e senha",
    passos: [
      "Abra o menu ☰ e escolha “Meu perfil” (ou toque no seu círculo, no alto da tela).",
      "Toque em “Editar perfil”. Nessa janela você pode escolher uma foto, remover a foto e mudar o seu nome. A foto é opcional.",
      "Para mudar a senha, toque em “Alterar senha”.",
      "Para pedir para ser administrador, toque em “Pedir para ser administrador” e aguarde a resposta. Se você já é administrador, pode virar membro em “Tornar-me membro”.",
    ],
  },
  {
    id: "instalar",
    titulo: "📲 Instalar no celular",
    passos: [
      "ANDROID: abra o endereço no Chrome, toque nos três pontinhos (⋮) e escolha “Instalar app” ou “Adicionar à tela inicial”. Ou toque no seu círculo e em “Instalar aplicativo”.",
      "IPHONE: abra o endereço no Safari, toque no botão Compartilhar (o quadrado com uma seta para cima), role a lista e toque em “Adicionar à Tela de Início”.",
      "No iPhone, o aplicativo instalado pode pedir o login de novo na primeira vez.",
      "Depois de instalado, ele abre em tela cheia, como qualquer aplicativo.",
    ],
  },
  {
    id: "senha",
    titulo: "🔑 Esqueci minha senha",
    passos: [
      "Na tela de entrada, toque em “Esqueci minha senha”.",
      "Escreva o seu e-mail e toque em “Enviar link”.",
      "Abra o e-mail que você recebeu e toque no link. Olhe também a caixa de spam.",
      "Escolha uma senha nova e toque em “Salvar nova senha”.",
    ],
  },
  {
    id: "problemas",
    titulo: "🆘 Se algo não funcionar",
    passos: [
      "A tela ficou em branco ou parada: feche o aplicativo e abra de novo, ou recarregue a página.",
      "Apareceu “Sem conexão”: verifique a internet do aparelho e tente de novo.",
      "Não chegou o e-mail de confirmação: espere alguns minutos e olhe a caixa de spam.",
      "Saí da família sem querer: abra o aplicativo, digite o código de convite na tela “Sua família” e entre novamente.",
      "Não consigo editar uma tarefa: só quem criou a tarefa pode editá-la, e tarefas concluídas ficam travadas.",
      "Ainda precisa de ajuda? Fale com o administrador da sua família.",
    ],
  },
];

// Guarda quais itens estão abertos (a tela se redesenha às vezes; assim ela não "fecha" sozinha)
const ajudaAbertas = new Set(["conta"]);

function desenharAjuda() {
  el.titulo.textContent = "Ajuda";

  const lista = AJUDA.filter((item) => !(item.soFamilia && modoPessoal()));
  const itens = lista.map((item) => {
    const passos = item.passos.map((p) => `<li>${escaparHTML(p)}</li>`).join("");
    const intro = item.intro ? `<p class="ajuda-intro">${escaparHTML(item.intro)}</p>` : "";
    return `<details class="ajuda-item" data-ajuda="${item.id}" ${ajudaAbertas.has(item.id) ? "open" : ""}>
      <summary>${escaparHTML(item.titulo)}</summary>
      ${intro}
      <ol>${passos}</ol>
    </details>`;
  }).join("");

  el.conteudo.innerHTML = `
    <p class="ajuda-topo">Toque em um assunto para ver o passo a passo.</p>
    ${itens}`;
}

// Lembra o que a pessoa abriu ou fechou
document.addEventListener(
  "toggle",
  (e) => {
    const detalhe = e.target;
    if (!detalhe.dataset || !detalhe.dataset.ajuda) return;
    if (detalhe.open) ajudaAbertas.add(detalhe.dataset.ajuda);
    else ajudaAbertas.delete(detalhe.dataset.ajuda);
  },
  true
);

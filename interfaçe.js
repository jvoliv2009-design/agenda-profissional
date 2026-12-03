/* ==========================================================
   interface.js — Menu da conta, janelas de confirmação e comemoração
   ========================================================== */

// ---------- 1. MENU DA CONTA (abre ao tocar no avatar) ----------
function iniciarMenuUsuario() {
  const botao = document.getElementById("btn-menu-usuario");
  const painel = document.getElementById("menu-usuario");
  if (!botao || !painel) return;

  function abrir(abrirMenu) {
    painel.hidden = !abrirMenu;
    botao.setAttribute("aria-expanded", String(abrirMenu));
  }

  botao.addEventListener("click", (e) => {
    e.stopPropagation(); // evita que o clique "vaze" e feche o menu na hora
    abrir(painel.hidden);
  });

  // Clicar fora fecha
  document.addEventListener("click", (e) => {
    if (!painel.hidden && !painel.contains(e.target)) abrir(false);
  });

  // Esc fecha
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !painel.hidden) {
      abrir(false);
      botao.focus();
    }
  });
}

// ---------- 2. JANELAS (no lugar de confirm, prompt e alert) ----------
const dlg = {
  caixa: document.getElementById("dialogo"),
  form: document.getElementById("form-dialogo"),
  titulo: document.getElementById("dialogo-titulo"),
  mensagem: document.getElementById("dialogo-mensagem"),
  blocoCampo: document.getElementById("dialogo-bloco-campo"),
  rotulo: document.getElementById("dialogo-rotulo"),
  campo: document.getElementById("dialogo-campo"),
  ok: document.getElementById("dialogo-ok"),
  cancelar: document.getElementById("dialogo-cancelar"),
};

let resolverDialogo = null; // a "promessa" que está esperando a resposta
let valorDoDialogo = "";

// Abre a janela e devolve uma promessa: { ok: true/false, valor: "texto" }
function abrirDialogo(opcoes) {
  return new Promise((resolve) => {
    resolverDialogo = resolve;

    dlg.titulo.textContent = opcoes.titulo || "";
    dlg.mensagem.textContent = opcoes.mensagem || ""; // textContent = texto puro, seguro
    dlg.mensagem.hidden = !opcoes.mensagem;

    dlg.blocoCampo.hidden = !opcoes.comCampo;
    dlg.campo.required = Boolean(opcoes.comCampo);
    dlg.campo.value = opcoes.valorInicial || "";
    dlg.rotulo.textContent = opcoes.rotulo || "";

    dlg.ok.textContent = opcoes.textoOk || "OK";
    dlg.ok.className = "btn " + (opcoes.perigo ? "btn-perigo-cheio" : "btn-primario");
     dlg.cancelar.hidden = Boolean(opcoes.semCancelar);   // <-- NOVA LINHA

    dlg.caixa.returnValue = ""; // zera a resposta anterior
    dlg.caixa.showModal();

    setTimeout(() => {
      if (opcoes.comCampo) {
        dlg.campo.focus();
        dlg.campo.select();
      } else if (opcoes.perigo) {
        dlg.cancelar.focus(); // em ações perigosas, o foco começa no "Cancelar"
      } else {
        dlg.ok.focus();
      }
    }, 0);
  });
}

// Pergunta "Tem certeza?". Devolve true (confirmou) ou false.
async function confirmar(opcoes) {
  const resposta = await abrirDialogo(opcoes);
  return resposta.ok;
}

// Pede um texto. Devolve o texto digitado, ou null se cancelou.
async function perguntarTexto(opcoes) {
  const resposta = await abrirDialogo({ ...opcoes, comCampo: true });
  return resposta.ok ? resposta.valor.trim() : null;
}

// Mostra um erro em forma de aviso no topo
function mostrarErroApp(texto) {
  mostrarToast("⚠️ Não foi possível concluir", texto, false);
}

// Ligações da janela (feitas uma vez só)
dlg.form.addEventListener("submit", (e) => {
  e.preventDefault();
  valorDoDialogo = dlg.campo.value;
  dlg.caixa.close("ok");
});

dlg.cancelar.addEventListener("click", () => dlg.caixa.close("cancelar"));

// Quando a janela fecha (por OK, Cancelar ou tecla Esc), entrega a resposta
dlg.caixa.addEventListener("close", () => {
  if (!resolverDialogo) return;
  const resolver = resolverDialogo;
  resolverDialogo = null;
  resolver({ ok: dlg.caixa.returnValue === "ok", valor: valorDoDialogo });
});

// ---------- 3. COMEMORAÇÃO DOS PONTOS ----------
function celebrarPontos(pontos, origem) {
  const valor = Number(pontos);
  if (!valor || valor <= 0) return;

  // De onde sai a comemoração: do botão ✓ clicado (ou do centro da tela)
  const caixa = origem
    ? origem.getBoundingClientRect()
    : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
  const x = caixa.left + caixa.width / 2;
  const y = caixa.top + caixa.height / 2;

  // 8 faíscas voando para os lados
  let faiscas = "";
  for (let i = 0; i < 8; i++) {
    const angulo = (Math.PI * 2 * i) / 8;
    const dx = Math.round(Math.cos(angulo) * 60);
    const dy = Math.round(Math.sin(angulo) * 60);
    faiscas += `<i class="faisca" style="--dx:${dx}px;--dy:${dy}px">✨</i>`;
  }

  const elemento = document.createElement("div");
  elemento.className = "celebracao";
  elemento.style.left = x + "px";
  elemento.style.top = y + "px";
  elemento.innerHTML = `<span class="celebracao-texto">+${valor} ⭐</span>${faiscas}`;
  document.body.appendChild(elemento);
  setTimeout(() => elemento.remove(), 1300);

  // Vibração leve no celular (se o aparelho permitir)
  if (navigator.vibrate) navigator.vibrate(40);

  // O contador de pontos do cabeçalho "pulsa"
  const contador = document.getElementById("pontos-total");
  if (contador) {
    setTimeout(() => {
      contador.classList.add("pulsar");
      setTimeout(() => contador.classList.remove("pulsar"), 700);
    }, 400);
  }
}

// ---------- LIGAR ----------
iniciarMenuUsuario();
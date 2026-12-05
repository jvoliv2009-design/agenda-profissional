# Agenda Profissional — atualização: notificações no celular, responsividade e agenda pessoal

Este guia diz **o que fazer, em que ordem**. Se você só copiar os arquivos e fazer o deploy, o app **continua funcionando como sempre** (quem usa família não perde nada). As novidades vão "acendendo" conforme você faz cada passo abaixo.

---

## O que mudou (resumo)

| Melhoria | O que era | O que é agora |
|---|---|---|
| **Notificações** | O app só avisava com a tela aberta (um relógio dentro da página). Não existia push de verdade. | Push real (Web Push): um servidor confere os compromissos a cada minuto e manda o aviso ao celular, **mesmo com o app fechado**. |
| **Zoom/Samsung** | A página ficava com **461 px de largura** em qualquer celular (360–412 px): o campo de busca empurrava o filtro "Todas" para fora da tela. O Chrome/Samsung reagem alargando a página e diminuindo tudo. O iPhone (WebKit) calcula isso diferente, por isso lá parecia ótimo. | Corrigido na raiz. Página com exatamente a largura do aparelho. |
| **Agenda pessoal** | Todo usuário era obrigado a ter família. | Na primeira vez a pessoa escolhe: **Agenda pessoal** ou **Agenda familiar**. A escolha fica salva na conta. |

---

## PASSO A PASSO (nesta ordem)

### 1. Copiar os arquivos
Copie **todo o conteúdo** da pasta deste projeto por cima do seu, mantendo os nomes exatos (`config.JS`, `familia-painel.JS`, `notificaçoes.js`, `interfaçe.js`...).

- **Apague** o arquivo `index (1).html`, se existir (era uma cópia duplicada). O `index.html` desta pasta já é o correto ("Agenda Profissional").
- **Apague** `redefinir senha.html` (com espaço no nome), se existir.
- `redefinir-senha.html` (com hífen) **faltava no zip que você mandou**. Se o seu repositório já tem um, mantenha o seu; se não tem, use o desta pasta. A falta dele é uma causa provável do **404 no "Esqueci minha senha"**.
- Não foram alterados (pode manter os seus): `app.JS`, `config.JS`, `fechamento.js`, `interfaçe.js`, `navegacao.js`, `pwa.js`, `supabase-client.js`, `tema.js`, `manifest.json` e a pasta `assets/`.

### 2. Atualizar o banco (Supabase) — rode UMA vez
Supabase → **SQL Editor** → New query → cole o conteúdo de `sql/bloco-14.sql` → **Run**.

- Só **cria coisas novas**. Não altera nem apaga nada que já existe (`events`, `families`, `family_members`, `profiles`, funções e políticas ficam intactos).
- Quem já está em uma família é marcado automaticamente como "familiar".
- Pode rodar de novo sem estragar nada. O `bloco-13.sql` continua sendo "nunca rodar de novo".
- Se aparecer erro, copie a mensagem e me mande (o script só cria coisas novas, então não há risco para os dados atuais).

### 3. Gerar as chaves das notificações (VAPID)
No terminal, dentro da pasta do projeto:

```
node ferramentas/gerar-vapid.mjs
```

Ele mostra 3 valores:
- **CHAVE PÚBLICA** → vai em dois lugares: no arquivo `push-config.js` (linha `const VAPID_PUBLICA = "..."`) **e** no Secret `VAPID_PUBLIC_KEY`.
- **CHAVE PRIVADA** → **só** no Secret `VAPID_PRIVATE_KEY` do Supabase. **Nunca** no GitHub, no site ou numa conversa.
- **CRON_SECRET** → uma senha entre o relógio e a função (Secret `CRON_SECRET`).

### 4. Publicar a função que envia as notificações
Ela fica em `supabase/functions/enviar-lembretes/` (3 arquivos: `index.ts`, `motor.ts`, `lembretes.ts`).

**Pelo terminal (recomendado):**
```
npm i -g supabase            # (ou: npx supabase ...)
supabase login
supabase link --project-ref <REF_DO_PROJETO>
supabase secrets set VAPID_PUBLIC_KEY="..." VAPID_PRIVATE_KEY="..." VAPID_SUBJECT="mailto:seu@email.com" CRON_SECRET="..."
supabase functions deploy enviar-lembretes --no-verify-jwt
```
`<REF_DO_PROJETO>` é a parte antes de `.supabase.co` no seu `supabase-client.js`.

**Pelo painel:** Edge Functions → *Create a function* (nome `enviar-lembretes`) → adicione os 3 arquivos → em *Secrets* cadastre `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (um `mailto:` seu; o iPhone exige) e `CRON_SECRET` → nas configurações da função, **desligue "Verify JWT"**.

### 5. Ligar o relógio (a cada minuto)
Abra `sql/bloco-15-agendar-lembretes.sql`, troque `<REF_DO_PROJETO>` e `<CRON_SECRET>` pelos seus valores, cole no SQL Editor e rode. (Só **depois** do passo 4.)

### 6. Publicar o site
Commit e push no GitHub Desktop → espere o Vercel ficar "Ready". Abra em aba anônima. Se aparecer a versão antiga, limpe os dados do site (o service worker novo é a versão "4").

### 7. Testar no celular
- **Android/Samsung:** abra no Chrome (ou Samsung Internet) → ☰ → **Avisos** → *Ativar notificações neste aparelho* → *Permitir* → *Enviar notificação de teste*. O teste é **real**: o servidor manda e o aparelho recebe.
- **iPhone:** **só funciona com o app instalado** na tela inicial (Safari → Compartilhar → Adicionar à Tela de Início) e iOS 16.4 ou mais novo. Abra pelo ícone e ative em *Avisos*.

Conferir se o relógio roda: `select * from cron.job_run_details order by start_time desc limit 5;` e `select * from net._http_response order by created desc limit 5;` (deve mostrar status 200).

### 8. Pendências suas no Supabase (já estavam na sua lista)
- Authentication → URL Configuration: **Site URL** e **Redirect URLs** com `/**` (outra causa possível do 404 no "Esqueci minha senha").
- Templates de e-mail em português e Sender name "Agenda Profissional".

---

## RELATÓRIO FINAL

### 1. Problemas encontrados
1. **Notificações:** não havia push. Só um `setInterval` dentro da página (`notificaçoes.js`) e `showNotification` com a página em segundo plano. Sem VAPID, sem tabela de inscrições, sem evento `push` no service worker, sem servidor enviando. Com o app fechado ou o celular bloqueado, nada podia chegar.
2. **Zoom/Samsung:** a página media **461 px** em celulares de 360, 390 e 412 px (reproduzido no código original). Causa: `.busca-campo` sem `min-width: 0` (o `<input>` impõe ~300 px) empurrava o `<select>` do filtro para fora. O Chrome/Samsung alargam a página e diminuem tudo. Causas secundárias: breakpoint de 800 px que "virava computador" com zoom reduzido (sumia o menu de baixo), calendário com células quadradas gigantes em tela larga, `100vh` (não considera a barra do navegador), cabeçalho a 1100 px e conteúdo a 800 px (espaços sobrando), e campos de data/hora sem `min-width: 0`.
3. **Agenda:** exigia família em todo o fluxo (`agenda.js`, `tempo-real.js`, `familia.js`).
4. **No zip enviado:** faltava `redefinir-senha.html`; havia `index.html` antigo ("Agenda Familiar") e uma cópia `index (1).html`.

### 2. Arquivos modificados
`agenda.css`, `agenda.html`, `agenda.js`, `ajuda.js`, `auth.js`, `cadrastro.html`, `database.js`, `familia-painel.JS`, `familia.Js`, `familia.html`, `index.html`, `login.css`, `login.html`, `notificaçoes.js`, `perfil.js`, `recuperar.html`, `service-worker.js`, `style.css`, `tempo-real.js`.

**Novos:** `modo.html`, `modo.js`, `push.js`, `push-config.js`, `redefinir-senha.html`, `sql/bloco-14.sql`, `sql/bloco-15-agendar-lembretes.sql`, `supabase/config.toml`, `supabase/functions/enviar-lembretes/{index.ts, motor.ts, lembretes.ts}`, `ferramentas/gerar-vapid.mjs`, `ferramentas/testes-lembretes.mjs`, este guia.

### 3. O que foi implementado
**Notificações (Web Push):** permissão só quando a pessoa toca em *Ativar* (exigência do iPhone) · inscrição guardada no Supabase (só dados públicos) · service worker com evento `push` e `notificationclick` · Edge Function que roda a cada minuto, aplica as mesmas regras do app (antecedência, "só os meus", dia todo às 8h, atrasadas), **não repete aviso** (reserva antes de enviar) e remove aparelhos expirados · teste de envio real pelo botão *Enviar notificação de teste* · preferências sincronizadas com o servidor · opção *Esconder o título na tela bloqueada* · ao **sair da conta** o aparelho é removido · a notificação local antiga não duplica quando o push está ativo · se a chave não estiver configurada ou o navegador não suportar, a tela **diz isso com clareza** (nada é simulado). Chave privada só nos Secrets.

**Responsividade:** causa raiz corrigida · `viewport-fit=cover` + áreas seguras (`env(safe-area-inset-*)`) · `dvh` com fallback · largura única do app · calendário com altura proporcional (40–72 px) · breakpoint de computador exige mouse (`hover: hover` e `pointer: fine`) · `text-size-adjust: 100%` · campos sem estouro · telas ≤ 360 px e celular deitado · menu de baixo e botão **+** nunca se sobrepõem. **Zoom do usuário NÃO foi bloqueado.** Visual e cores preservados.

**Agenda pessoal ou familiar:** tela `modo.html` com dois cartões (ícone, título, descrição) para conta nova · escolha **gravada na conta** (vale em qualquer aparelho) · pessoal: sem Ranking/Família/código, interface individual, compromissos **privados** · familiar: tudo como antes · trocar de modo em *Meu perfil* (pessoal→familiar mantém os compromissos guardados; familiar→pessoal exige sair da família, com a mesma confirmação de "apagar família" se for o único) · `familia.html` ganhou "Usar só a minha agenda pessoal" · a Ajuda se adapta ao modo.

### 4. Banco de dados (`sql/bloco-14.sql`, somente adições)
Tabelas novas: `agenda_preferencias`, `personal_events`, `push_subscriptions`, `push_enviados` · funções: `definir_modo_agenda`, `concluir_tarefa_pessoal`, `registrar_push` · RLS em todas as tabelas novas · `personal_events` entra no tempo real. **Nada existente foi alterado.** Os compromissos pessoais ficam em tabela própria (separada de `events`) justamente para não interferir nas regras da família.

### 5. Configurações externas pendentes
Rodar `bloco-14.sql` e `bloco-15` · gerar VAPID e colar a pública em `push-config.js` · 4 Secrets · publicar a Edge Function (sem "Verify JWT") · habilitar `pg_cron`/`pg_net` (o bloco-15 faz isso) · iPhone: instalar o app (iOS ≥ 16.4) · URL Configuration e e-mails do Supabase.

### 6. Testes realizados (e o que NÃO foi possível testar)
- **Postgres 16 real:** `bloco-14.sql` rodou 2× sem erro; **41 verificações de privacidade/regras** passaram (ninguém vê, edita, apaga ou conclui compromisso de outro; concluída não reabre; anônimo bloqueado; quem está em família não vira "pessoal" sem sair; push de uma conta não vaza para outra; dados antigos intactos).
- **Lógica de lembretes:** 11 testes automáticos (fuso de São Paulo, antecedência, dia todo, "só os meus", título oculto, sem duplicar mesmo com 2 execuções ao mesmo tempo, falha temporária, aparelho expirado).
- **Navegador (Chromium) com um Supabase simulado:** cadastro/login, escolha de modo, agenda pessoal completa (criar/editar/concluir/excluir/recarregar), família (criar, entrar com código inválido, ranking, tela Família), troca de modo nos dois sentidos, **usuário antigo mantém família e tarefas sem ser perguntado**, app novo funcionando mesmo com o banco **ainda sem** o `bloco-14`, privacidade entre contas, zero erros de JavaScript.
- **Push com service worker real:** ativação, gravação da inscrição, preferências, teste, notificação **exibida** ao receber um push com o app fechado, sem duplicar, push malformado, remoção ao sair, e o caso do iPhone sem app instalado.
- **Responsividade:** 38 telas × 11 aparelhos (Samsung 360/384/412, 320, iPhone SE/390/430, celular deitado, zoom reduzido, tablet, computador) = **418 conferências, zero estouros de largura**.
- **NÃO testado (impossível aqui):** a Edge Function em Deno/Supabase de verdade e o envio por Google/Apple (sem internet e sem seus Secrets) · o seu Supabase real · um Samsung ou iPhone físico. O "Enviar notificação de teste" é justamente o teste definitivo na sua conta.

### 7. Limitações conhecidas
- O push depende do celular/navegador: economia de bateria do Samsung ("Apps em suspensão"), modo Não Perturbe e permissão bloqueada impedem a entrega (a Ajuda do app explica).
- iPhone: só com o app instalado na tela inicial (iOS ≥ 16.4).
- Se o navegador renovar a inscrição com o app fechado, ela é refeita na próxima vez que o app abrir.
- O título do compromisso aparece na tela bloqueada (há a opção de esconder).
- Plano gratuito do Supabase pausa projetos parados: com o projeto pausado, não há avisos.
- A leitura de eventos pela função é limitada a ~1.000 por rodada (muito acima do uso de uma família).
- Compromissos pessoais **não entram** no ranking (a agenda pessoal não tem ranking, por desenho).
- O ajuste foi validado por medição em Chromium; confirme no seu Samsung e, se algo ainda destoar, me diga o modelo, a versão do Android e o navegador.

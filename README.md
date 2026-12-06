# 📅 Agenda Profissional

🔗 **Acesse online:** [agenda-profissional-ten.vercel.app](https://Agenda-profissional-ten.vercel.app)

Agenda online para organizar compromissos e tarefas, **pessoal** ou **compartilhada com a família**. Feita com HTML, CSS e JavaScript puros, banco de dados no Supabase e hospedagem na Vercel. Funciona como PWA (dá para instalar no celular) e envia lembretes por notificação push, mesmo com o app fechado.

---

## 📸 Telas

> As imagens abaixo usam dados de exemplo.

### Celular

| Login | Escolha do tipo de agenda | Agenda pessoal |
|:---:|:---:|:---:|
| <img src="prints/login.png" width="220" alt="Tela de login"> | <img src="prints/escolha-modo.png" width="220" alt="Escolha entre agenda pessoal e familiar"> | <img src="prints/pessoal-inicio.png" width="220" alt="Início da agenda pessoal"> |

| Calendário (tema escuro) | Ranking da família | Membros da família |
|:---:|:---:|:---:|
| <img src="prints/tema-escuro.png" width="220" alt="Calendário no tema escuro"> | <img src="prints/familia-ranking.png" width="220" alt="Ranking do mês"> | <img src="prints/familia-membros.png" width="220" alt="Painel da família"> |

### Computador

<img src="prints/desktop.png" width="720" alt="Calendário no computador">

---

## ✨ Funcionalidades

- **Escolha do tipo de agenda** no primeiro acesso: *Agenda pessoal* (só sua) ou *Agenda familiar* (compartilhada)
- Cadastro, login e recuperação de senha por e-mail
- Calendário mensal com eventos e tarefas
- Criar, editar, excluir e concluir tarefas
- Famílias: criar, entrar por código de convite e ver os membros
- Ranking de tarefas concluídas entre os membros
- Atualização em tempo real entre os aparelhos
- **Notificações push** de lembretes (Android, desktop e iPhone com o app instalado)
- Opção de ocultar o título do compromisso na notificação (privacidade)
- Busca de eventos, tema claro/escuro e central de ajuda
- Trocar entre agenda pessoal e familiar pelo perfil
- PWA instalável, com tela offline
- Layout responsivo (celular, tablet e desktop), com suporte a safe areas e zoom

## 🔒 Privacidade e segurança

- Segurança feita no banco com **RLS (Row Level Security)** do Supabase: cada pessoa só enxerga os próprios dados
- Eventos pessoais ficam em tabela separada, visíveis somente ao dono
- Nenhuma chave privada no front-end: a chave VAPID privada e o segredo do cron ficam só nos *Secrets* da Edge Function
- Inscrições de push ficam vinculadas ao usuário e são removidas ao sair da conta

## 🧱 Tecnologias

| Parte | Tecnologia |
|---|---|
| Front-end | HTML, CSS e JavaScript puros |
| Banco e autenticação | Supabase (Postgres, Auth, Realtime, RLS) |
| Lembretes push | Supabase Edge Function (Deno) + `web-push` + `pg_cron` / `pg_net` |
| Hospedagem | Vercel |
| App instalável | PWA (manifest + service worker) |

## 📁 Estrutura do projeto

```
├── index.html, login.html, cadrastro.html, recuperar.html, redefinir-senha.html
├── modo.html / modo.js          # escolha entre agenda pessoal e familiar
├── agenda.html / agenda.js      # agenda principal
├── familia.html, familia.Js, familia-painel.JS
├── perfil.js, ajuda.js, tema.js, navegacao.js
├── notificaçoes.js, push.js, push-config.js
├── service-worker.js, manifest.json, pwa.js
├── database.js, supabase-client.js, config.JS, tempo-real.js
├── style.css, agenda.css, login.css
├── sql/
│   ├── bloco-14.sql                    # modo da agenda, eventos pessoais, push
│   └── bloco-15-agendar-lembretes.sql  # agendamento do cron (a cada minuto)
├── supabase/
│   ├── config.toml
│   └── functions/enviar-lembretes/     # index.ts, motor.ts, lembretes.ts
├── ferramentas/
│   ├── gerar-vapid.mjs                 # gera o par de chaves VAPID
│   └── testes-lembretes.mjs            # testes da lógica de lembretes
└── assets/
```

## 🚀 Como rodar e configurar

### 1. Supabase
1. Crie um projeto no [Supabase](https://supabase.com).
2. No **SQL Editor**, execute os blocos de SQL do projeto em ordem. O `sql/bloco-14.sql` pode ser executado mais de uma vez sem problema.
3. Em **Authentication → URL Configuration**, defina o *Site URL* com o endereço do seu site e adicione-o em *Redirect URLs* com `/**` no final.
4. Preencha a URL e a chave **anon/public** do projeto em `config.JS`. Essa é a única chave que pode ficar no front-end. **Nunca** coloque a `service_role` aqui.

### 2. Notificações push
1. Gere as chaves VAPID:
   ```bash
   node ferramentas/gerar-vapid.mjs
   ```
2. Coloque a **chave pública** em `push-config.js` (`VAPID_PUBLICA`) e a URL da função em `URL_FUNCAO_PUSH`.
3. No Supabase, cadastre os *Secrets* da função: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:seu@email.com`) e `CRON_SECRET`.
4. Publique a função:
   ```bash
   supabase functions deploy enviar-lembretes --no-verify-jwt
   ```
5. Edite o `sql/bloco-15-agendar-lembretes.sql` trocando `<REF_DO_PROJETO>` e `<CRON_SECRET>` pelos seus valores e execute no SQL Editor.

> A chave privada VAPID e o `CRON_SECRET` **não** devem ser commitados no GitHub.

### 3. Deploy
1. Envie o código para o GitHub.
2. Importe o repositório na [Vercel](https://vercel.com) (projeto estático, sem build).
3. Após cada atualização, se algo não mudar no celular, feche e reabra o app para o service worker atualizar.

### Testes locais
```bash
node ferramentas/testes-lembretes.mjs
```

## 📱 Notificações em cada plataforma

- **Android / Samsung:** funciona no Chrome e no app instalado. Permita as notificações quando o app pedir.
- **iPhone:** só funciona com o app **instalado na Tela de Início** (Compartilhar → Adicionar à Tela de Início) e iOS 16.4 ou superior.
- **Desktop:** funciona nos navegadores com suporte a Web Push.

## ⚠️ Limitações

- A entrega real das notificações depende dos serviços do Google e da Apple e das configurações de economia de bateria do aparelho.
- No iPhone, as notificações não funcionam fora do app instalado.
- Quem já pertence a uma família precisa sair dela antes de mudar para a agenda pessoal.

## 👤 Autor

**João Vitor Oliveira**, desenvolvedor web freelancer.

---

Projeto pessoal de estudo e portfólio.

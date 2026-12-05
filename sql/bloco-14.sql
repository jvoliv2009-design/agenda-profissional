-- ==========================================================
-- bloco-14.sql — AGENDA PESSOAL + NOTIFICAÇÕES PUSH
--
-- COMO USAR: Supabase > SQL Editor > New query > cole TUDO > Run.
--
-- É SEGURO: só CRIA coisas novas. Não altera nem apaga nada que já
-- existe (events, families, family_members, profiles, funções,
-- políticas). Pode rodar de novo sem estragar nada.
-- (O bloco-13.sql continua sendo "nunca rodar de novo".)
-- ==========================================================

-- ----------------------------------------------------------
-- 1. MODO DA AGENDA (pessoal ou familiar), guardado na conta
-- ----------------------------------------------------------
create table if not exists public.agenda_preferencias (
  usuario_id    uuid primary key references auth.users(id) on delete cascade,
  modo          text not null check (modo in ('pessoal', 'familiar')),
  atualizado_em timestamptz not null default now()
);

alter table public.agenda_preferencias enable row level security;

-- Cada pessoa só LÊ a própria linha. Para ALTERAR, só pela função abaixo.
drop policy if exists "preferencias: ler a propria" on public.agenda_preferencias;
create policy "preferencias: ler a propria"
  on public.agenda_preferencias for select to authenticated
  using (usuario_id = (select auth.uid()));

revoke all on public.agenda_preferencias from anon, authenticated;
grant select on public.agenda_preferencias to authenticated;
grant all on public.agenda_preferencias to service_role;

-- Quem JÁ está em uma família continua no modo familiar (nada muda para essas pessoas)
insert into public.agenda_preferencias (usuario_id, modo)
select distinct fm.usuario_id, 'familiar'
from public.family_members fm
where exists (select 1 from auth.users u where u.id = fm.usuario_id)
on conflict (usuario_id) do nothing;

-- Escolher o modo. Quem está em uma família não pode virar "pessoal"
-- sem antes sair dela (assim ninguém perde acesso à família sem querer).
create or replace function public.definir_modo_agenda(p_modo text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Você precisa estar logado.' using errcode = 'P0001';
  end if;
  if p_modo is null or p_modo not in ('pessoal', 'familiar') then
    raise exception 'Modo de agenda inválido.' using errcode = 'P0001';
  end if;
  if p_modo = 'pessoal' and exists (select 1 from public.family_members where usuario_id = v_uid) then
    raise exception 'Você ainda faz parte de uma família. Saia dela primeiro para usar somente a agenda pessoal.'
      using errcode = 'P0001';
  end if;

  insert into public.agenda_preferencias (usuario_id, modo)
  values (v_uid, p_modo)
  on conflict (usuario_id) do update set modo = excluded.modo, atualizado_em = now();

  return p_modo;
end;
$$;

revoke all on function public.definir_modo_agenda(text) from public, anon;
grant execute on function public.definir_modo_agenda(text) to authenticated;

-- ----------------------------------------------------------
-- 2. COMPROMISSOS PESSOAIS (tabela separada e privada)
--    Ficam longe dos dados da família: nenhuma regra da família
--    se aplica a eles, e ninguém além do dono consegue ver.
-- ----------------------------------------------------------
create table if not exists public.personal_events (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo        text not null check (char_length(titulo) between 1 and 100),
  descricao     text check (descricao is null or char_length(descricao) <= 500),
  data          date not null,
  horario       time,
  local         text check (local is null or char_length(local) <= 150),
  categoria     text not null default 'outros' check (char_length(categoria) <= 30),
  prioridade    text not null default 'media' check (prioridade in ('baixa', 'media', 'alta')),
  concluido     boolean not null default false,
  concluido_em  timestamptz,
  criado_em     timestamptz not null default now()
);

create index if not exists personal_events_usuario_data_idx
  on public.personal_events (usuario_id, data);

alter table public.personal_events enable row level security;

-- Só o DONO enxerga e mexe. Tarefa concluída fica travada (igual à agenda da família).
drop policy if exists "pessoal: ler as proprias" on public.personal_events;
create policy "pessoal: ler as proprias"
  on public.personal_events for select to authenticated
  using (usuario_id = (select auth.uid()));

drop policy if exists "pessoal: criar as proprias" on public.personal_events;
create policy "pessoal: criar as proprias"
  on public.personal_events for insert to authenticated
  with check (usuario_id = (select auth.uid()) and concluido = false and concluido_em is null);

drop policy if exists "pessoal: editar as proprias pendentes" on public.personal_events;
create policy "pessoal: editar as proprias pendentes"
  on public.personal_events for update to authenticated
  using (usuario_id = (select auth.uid()) and concluido = false)
  with check (usuario_id = (select auth.uid()) and concluido = false);

drop policy if exists "pessoal: excluir as proprias pendentes" on public.personal_events;
create policy "pessoal: excluir as proprias pendentes"
  on public.personal_events for delete to authenticated
  using (usuario_id = (select auth.uid()) and concluido = false);

revoke all on public.personal_events from anon, authenticated;
grant select, insert, update, delete on public.personal_events to authenticated;
grant all on public.personal_events to service_role;

-- Concluir (não dá para reabrir). A política acima impede marcar como
-- concluída "na mão"; só esta função faz isso, e só no que é seu.
create or replace function public.concluir_tarefa_pessoal(p_evento uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_linhas int;
begin
  if v_uid is null then
    raise exception 'Você precisa estar logado.' using errcode = 'P0001';
  end if;

  update public.personal_events
     set concluido = true, concluido_em = now()
   where id = p_evento and usuario_id = v_uid and concluido = false;

  get diagnostics v_linhas = row_count;
  if v_linhas = 0 then
    raise exception 'Esta tarefa não foi encontrada ou já está concluída.' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.concluir_tarefa_pessoal(uuid) from public, anon;
grant execute on function public.concluir_tarefa_pessoal(uuid) to authenticated;

-- Atualização automática (tempo real) para os compromissos pessoais
do $$
begin
  alter publication supabase_realtime add table public.personal_events;
exception
  when duplicate_object then null;   -- já estava na lista
  when undefined_object then null;   -- publicação não existe neste banco
end $$;

-- ----------------------------------------------------------
-- 3. NOTIFICAÇÕES PUSH: aparelhos inscritos
--    Guarda só o "endereço" que o navegador/Google/Apple gera para
--    entregar a notificação. Nenhuma chave privada fica no banco.
-- ----------------------------------------------------------
create table if not exists public.push_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references auth.users(id) on delete cascade,
  endpoint        text not null unique,
  p256dh          text not null,
  auth            text not null,
  avisar          boolean not null default true,
  antecedencia_min int not null default 30 check (antecedencia_min in (15, 30, 60, 120, 1440)),
  escopo          text not null default 'todos' check (escopo in ('todos', 'meus')),
  ocultar_titulo  boolean not null default false,
  plataforma      text check (plataforma is null or char_length(plataforma) <= 40),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);

create index if not exists push_subscriptions_usuario_idx on public.push_subscriptions (usuario_id);

alter table public.push_subscriptions enable row level security;

-- Cada pessoa só enxerga e apaga os PRÓPRIOS aparelhos. Cadastrar é pela função abaixo.
drop policy if exists "push: ler os proprios" on public.push_subscriptions;
create policy "push: ler os proprios"
  on public.push_subscriptions for select to authenticated
  using (usuario_id = (select auth.uid()));

drop policy if exists "push: apagar os proprios" on public.push_subscriptions;
create policy "push: apagar os proprios"
  on public.push_subscriptions for delete to authenticated
  using (usuario_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- Cadastrar ou atualizar este aparelho. Se o mesmo aparelho já estava ligado
-- a outra conta (alguém saiu e outra pessoa entrou), ele passa para a conta atual.
create or replace function public.registrar_push(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_avisar boolean default true,
  p_antecedencia int default 30,
  p_escopo text default 'todos',
  p_ocultar_titulo boolean default false,
  p_plataforma text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Você precisa estar logado.' using errcode = 'P0001';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000
     or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'Dados de notificação inválidos.' using errcode = 'P0001';
  end if;
  if p_antecedencia not in (15, 30, 60, 120, 1440) then p_antecedencia := 30; end if;
  if p_escopo not in ('todos', 'meus') then p_escopo := 'todos'; end if;

  insert into public.push_subscriptions
    (usuario_id, endpoint, p256dh, auth, avisar, antecedencia_min, escopo, ocultar_titulo, plataforma)
  values
    (v_uid, p_endpoint, p_p256dh, p_auth, coalesce(p_avisar, true), p_antecedencia, p_escopo,
     coalesce(p_ocultar_titulo, false), left(p_plataforma, 40))
  on conflict (endpoint) do update set
    usuario_id = v_uid,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    avisar = excluded.avisar,
    antecedencia_min = excluded.antecedencia_min,
    escopo = excluded.escopo,
    ocultar_titulo = excluded.ocultar_titulo,
    plataforma = excluded.plataforma,
    atualizado_em = now()
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.registrar_push(text, text, text, boolean, int, text, boolean, text) from public, anon;
grant execute on function public.registrar_push(text, text, text, boolean, int, text, boolean, text) to authenticated;

-- Registro do que já foi avisado (evita avisar duas vezes). Só o servidor usa.
create table if not exists public.push_enviados (
  assinatura_id uuid not null references public.push_subscriptions(id) on delete cascade,
  chave         text not null,
  enviado_em    timestamptz not null default now(),
  primary key (assinatura_id, chave)
);

alter table public.push_enviados enable row level security;  -- sem políticas: ninguém do app acessa
revoke all on public.push_enviados from anon, authenticated;
grant all on public.push_enviados to service_role;

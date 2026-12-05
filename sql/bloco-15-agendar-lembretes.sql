-- ==========================================================
-- bloco-15-agendar-lembretes.sql — liga o "relógio" que manda os
-- lembretes push a cada minuto.
--
-- FAÇA SOMENTE DEPOIS de publicar a função "enviar-lembretes" e de
-- cadastrar os 4 segredos dela (veja o LEIA-ME-ATUALIZACAO.md).
--
-- ANTES DE RODAR, troque os 3 trechos entre < >:
--   <REF_DO_PROJETO>  -> o código do seu projeto no Supabase. Está na URL
--                        do site: https://<REF_DO_PROJETO>.supabase.co
--                        (no seu supabase-client.js: a parte antes de ".supabase.co")
--   <CRON_SECRET>     -> o MESMO texto que você cadastrou como CRON_SECRET
--
-- Supabase > SQL Editor > cole > Run.
-- ==========================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Se já existir um agendamento antigo com este nome, remove (para poder rodar de novo)
do $$
begin
  perform cron.unschedule('lembretes-push');
exception when others then null;
end $$;

select cron.schedule(
  'lembretes-push',
  '* * * * *',   -- a cada minuto
  $job$
    select net.http_post(
      url     := 'https://<REF_DO_PROJETO>.supabase.co/functions/v1/enviar-lembretes',
      headers := jsonb_build_object(
                   'Content-Type',  'application/json',
                   'x-cron-secret', '<CRON_SECRET>'
                 ),
      body    := '{}'::jsonb,
      timeout_milliseconds := 20000
    );
  $job$
);

-- Para conferir depois:
--   select * from cron.job;                                   -- o agendamento existe?
--   select * from cron.job_run_details order by start_time desc limit 5;   -- rodou?
--   select * from net._http_response order by created desc limit 5;        -- a função respondeu 200?
--
-- Para DESLIGAR os lembretes:   select cron.unschedule('lembretes-push');

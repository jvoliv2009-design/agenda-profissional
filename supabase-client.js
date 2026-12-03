/* ==========================================================
   supabase-client.js — Conexão com o Supabase
   Aqui entram APENAS informações públicas.
   NUNCA coloque aqui a "secret key" ou "service_role".
   ========================================================== */

const SUPABASE_URL = "https://ehwdxplcusqochnepxqs.supabase.co";
const SUPABASE_CHAVE_PUBLICA = "sb_publishable_eL1-ySOM9-rpHiGIMSx-IQ_9l2uT8Jo";

// "supabase" (com letra minúscula) é a biblioteca que carregaremos pela internet.
// "clienteSupabase" é o NOSSO "telefone" já configurado para ligar para o nosso projeto.
const clienteSupabase = supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA);

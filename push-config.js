/* ==========================================================
   push-config.js — Configuração das notificações no celular

   Aqui entra APENAS informação pública.
   A chave PRIVADA nunca vem para este arquivo: ela fica só nos
   "Secrets" do Supabase (veja o LEIA-ME-ATUALIZACAO.md).
   ========================================================== */

// Cole aqui a CHAVE PÚBLICA VAPID (a que o comando
// "node ferramentas/gerar-vapid.mjs" mostra como "CHAVE PÚBLICA").
// Enquanto estiver vazia, o app avisa com honestidade que as
// notificações no celular ainda não foram configuradas.
const VAPID_PUBLICA = "BE-_80FO4rR-hqENgEErrD6warq-DJH6e0HzqbMCIXcYcmwqNtbmrUa0KYeCGfTaKfSovPA4lSS-1U5jhUfqXB8";

// Endereço da função que envia as notificações (já aponta para o seu projeto).
const URL_FUNCAO_PUSH = SUPABASE_URL + "/functions/v1/enviar-lembretes";

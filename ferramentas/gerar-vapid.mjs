// Gera o par de chaves VAPID (a "identidade" do seu servidor de notificações).
// Não precisa instalar nada. Rode no terminal:   node ferramentas/gerar-vapid.mjs
//
//  - A chave PÚBLICA vai no arquivo push-config.js (pode ficar no site).
//  - A chave PRIVADA vai SOMENTE em Supabase > Edge Functions > Secrets.
//    NUNCA coloque a privada no GitHub, no site ou numa conversa.
import { generateKeyPairSync } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pub = publicKey.export({ format: "jwk" });
const priv = privateKey.export({ format: "jwk" });

const bruta = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]);

console.log("\nCHAVE PÚBLICA  (VAPID_PUBLIC_KEY, e também em push-config.js):\n" + bruta.toString("base64url"));
console.log("\nCHAVE PRIVADA  (VAPID_PRIVATE_KEY, só nos Secrets do Supabase — guarde em segredo):\n" + priv.d);
console.log("\nCRON_SECRET sugerido (senha entre o agendador e a função):\n" + Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(24))).toString("base64url"));
console.log("");

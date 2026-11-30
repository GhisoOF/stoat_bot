// nome.js — o nome do bot onde um NOME é preciso (26 nov 2026, P9).
//
// Decisão do dono: o repositório é neutro — cada um sobe o próprio bot. Nos textos corridos o bot é
// "o bot" / "the bot" / "el bot"; onde cabe um nome próprio (o adversário do jogo da velha, o título do
// `&info` sem nome de exibição), vale o BOT_NOME do .env. Sem ele: "Bot".
// O valor vem do operador, mas vai para mensagens: sem menção, sem markdown, sem quebra de linha, curto.
export const NOME_PADRAO = "Bot", NOME_MAX = 32;
export function nomeDoBot(env = process.env) {
  const cru = String(env.BOT_NOME ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f]/g, " ");
  const limpo = cru.replace(/[<>@#`*_~|\\[\]()]/g, "").replace(/\s+/g, " ").trim().slice(0, NOME_MAX).trim();
  return limpo || NOME_PADRAO;
}

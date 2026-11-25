// limpeza-p8.js — apaga da DM do dono do bot os cartões de caso da amostra que saiu (P8, 24 nov 2026).
//
// A amostra diária e a segunda análise mandavam cada caso à DM do dono num cartão com o trecho (até 300
// caracteres) e o link de origem; 7 dias depois o cartão era editado sem os dois. Com a amostra removida,
// os cartões dos últimos 7 dias ficariam na DM para sempre. A migração do banco (db.js,
// `removerAmostraDoDono`) guarda a lista dessas mensagens — que são DA PRÓPRIA JUDY: só o ID do canal da
// DM e o da mensagem — e aqui, depois do login, cada uma é apagada no Stoat. Apagada (ou já inexistente):
// sai da lista. Outro erro (rede, limite de taxa): fica para a próxima subida. Lista vazia: a tabela some
// e este arquivo não faz mais nada.

import * as db from "../core/db.js";

const ID = /^[0-9A-Za-z]{1,40}$/;
const naoExiste = (e) => /NotFound|404/i.test(`${e?.type ?? ""} ${e?.name ?? ""} ${e?.status ?? e?.response?.status ?? ""} ${e?.message ?? ""}`);

// → { apagados, pendentes } (pendentes = ficaram para a próxima subida)
export async function apagarCartoesDoDono(client) {
  const lista = db.cartoesDoDono();
  let apagados = 0, pendentes = 0;
  if (!lista.length || typeof client?.api?.delete !== "function") return { apagados, pendentes: lista.length };
  for (const { canalId, msgId } of lista) {
    if (!ID.test(String(canalId)) || !ID.test(String(msgId))) { db.cartaoDoDonoResolvido(msgId); continue; }   // linha torta: não há o que apagar
    try {
      await client.api.delete(`/channels/${canalId}/messages/${msgId}`);
      db.cartaoDoDonoResolvido(msgId); apagados++;
    } catch (e) {
      if (naoExiste(e)) { db.cartaoDoDonoResolvido(msgId); apagados++; }
      else pendentes++;
    }
  }
  console.info(`[P8] cartões de caso na DM do dono: ${apagados} apagado(s)${pendentes ? `, ${pendentes} para a próxima subida` : ""}`);
  return { apagados, pendentes };
}

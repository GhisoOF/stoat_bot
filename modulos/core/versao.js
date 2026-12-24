// Que versão do bot está rodando (24 dez 2026, P10).
//
// Antes, o log do início não dizia a versão: para saber qual pacote estava no ar era preciso entrar no
// contêiner e ler o docs/pacote.json. Agora a primeira linha do boot diz o pacote, a data dele e, quando
// a imagem foi construída com essa informação, o commit de que ela saiu.
//
// - O pacote e a data vêm do docs/pacote.json (o mesmo que a trava das NOVIDADES confere no build).
// - O commit vem do docs/commit.txt, que o Dockerfile grava a partir do argumento BOT_COMMIT (o CI passa
//   o commit do push). Imagem construída à mão, ou o bot rodando solto, fica sem commit: a linha sai só
//   com o pacote. Nada aqui lê variável de ambiente nem o .git.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ARQUIVO_DO_PACOTE = "docs/pacote.json";
export const ARQUIVO_DO_COMMIT = "docs/commit.txt";

// Só o que tem cara de versão vai para o log: um arquivo estragado não escreve lixo na primeira linha.
const PACOTE_OK = /^[A-Za-z0-9][A-Za-z0-9._-]{0,19}$/;
const DATA_OK = /^\d{4}-\d{2}-\d{2}$/;
const COMMIT_OK = /^[0-9a-f]{7,40}$/;

export function versaoDoBot({ raiz = RAIZ } = {}) {
  let pacote = null, data = null, commit = null;
  try {
    const j = JSON.parse(readFileSync(join(raiz, ARQUIVO_DO_PACOTE), "utf8"));
    if (typeof j?.pacote === "string" && PACOTE_OK.test(j.pacote)) pacote = j.pacote;
    if (typeof j?.data === "string" && DATA_OK.test(j.data)) data = j.data;
  } catch { /* sem o arquivo (ou ilegível): a versão fica "desconhecida", o boot segue */ }
  try {
    const c = readFileSync(join(raiz, ARQUIVO_DO_COMMIT), "utf8").trim().toLowerCase();
    if (COMMIT_OK.test(c)) commit = c.slice(0, 7);
  } catch { /* imagem construída sem BOT_COMMIT, ou o bot rodando solto: sem commit */ }
  return { pacote, data, commit };
}

// A linha do log do início. Sempre uma linha só, sem caminho nem variável.
export function linhaDaVersao(v = versaoDoBot()) {
  if (!v?.pacote) return `[INICIAR] versão do bot: desconhecida (o ${ARQUIVO_DO_PACOTE} não pôde ser lido)`;
  return `[INICIAR] versão do bot: ${v.pacote}${v.data ? ` (${v.data})` : ""}${v.commit ? ` · commit ${v.commit}` : ""}`;
}

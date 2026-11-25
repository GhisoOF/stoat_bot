// frases.js — as frases de exemplo do dono do bot para o treino do classificador de texto (P7, 14 nov
// 2026). O handler (o `&frase`, só do dono do bot, só na DM com a Judy) mora em frases-comando.js.
//
// "Preciso de uma forma de fixar frases no bot de forma que a frase seja treinada" (Ghieh). Até aqui
// o único caminho para um texto entrar no treino era julgar um caso da amostra (que saiu no P8: nenhum
// conteúdo de usuário alimenta treino). O dono manda a frase com o rótulo pela DM; a bateria (o programa à parte, no MiniPC) lê o arquivo e treina e mede
// com ela. É o mesmo molde das imagens de teste (bateria.js, P4.3).
//
// R13: isto SÓ grava um exemplo. Não há pessoa nem servidor na frase guardada, e nada aqui age sobre
// ninguém (nem pune, nem libera, nem muda caso de servidor). Nada aqui faz requisição de rede.
//
// ═══ O CONTRATO COM A BATERIA ═══════════════════════════════════════════════════════════
// Arquivo: `bateria-frases.jsonl`, na MESMA pasta do banco (a do DB_PATH; em produção, o volume:
// /data/bateria-frases.jsonl). A bateria monta o volume só leitura e lê só ele. O ARQUIVO É A FONTE
// (não há tabela no banco): reescrito por inteiro a cada mudança, de forma ATÔMICA — um temporário na
// mesma pasta (`.bateria-frases.jsonl.<pid>.<aleatório>.tmp`), fsync e rename por cima: quem lê vê o
// arquivo velho inteiro ou o novo inteiro, nunca a metade. Enquanto o dono não manda nenhuma frase, o
// arquivo não existe; depois de remover todas, existe e está vazio.
// Codificação UTF-8, uma frase por linha (JSON Lines), na ordem em que entraram, cada linha
// terminada em "\n":
//
//   {"id":"F12","rotulo":"golpe","texto":"…","em":"2026-11-14T19:00:00.000Z"}
//
//   id      string  "F" + um número: o maior em uso + 1 (o que o `&frase remover` recebe). Único no
//                   arquivo; removida a última, o número dela volta a ser usado.
//   rotulo  string  golpe · ameaca · odio · chocante (as classes do classificador) ou ok (frase
//                   normal: benigna — a que foi punida por engano)
//   texto   string  a frase que o dono mandou (1 a 2.000 caracteres; só as pontas aparadas), SEM
//                   identificador de ninguém (P8: ver `semIdentificadores`). Única.
//   em      string  ISO 8601 em UTC, quando entrou
//
// Sem autor, sem servidor, sem canal. (24 nov 2026, P8) A frase pode ter sido copiada de uma conversa:
// antes de gravar, toda menção (pessoa, cargo, canal), todo ID do Stoat e todo @nome vira um marcador
// fixo — o exemplo fica, quem estava nele não. Não expira: fica até o dono remover. Campo novo, se um dia
// vier, só se ACRESCENTA (a bateria ignora o que não conhece). Linha que não segue o contrato
// (arquivo editado à mão) é ignorada na leitura e sai na próxima escrita.
// ════════════════════════════════════════════════════════════════════════════════════════

import { openSync, writeSync, fsyncSync, closeSync, renameSync, rmSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as db from "../core/db.js";
import * as aleatorio from "../core/aleatorio.js";
import { registrarErro } from "../core/erros.js";
import * as temporarios from "../core/temporarios.js";   // o temporário some se o processo sair no meio
import { CLASSES_CONHECIDAS } from "./classificador-texto.js";   // as classes do classificador (DRY)

export const ARQUIVO = "bateria-frases.jsonl";
export const TETO = 5000;            // frases no total
export const MAX_TEXTO = 2000;       // o tamanho de uma mensagem do Stoat
export const ROTULOS = Object.freeze([...CLASSES_CONHECIDAS, "ok"]);
const ID = /^F([1-9]\d{0,8})$/;

// ── Sem identificador de ninguém (P8) ──
// Os marcadores têm a MESMA forma do original (o extrator de sinais, texto-sinais.js, os lê como menção,
// cargo, canal e ID — o treino não muda), mas não apontam para ninguém: `<@pessoa>`, `<%cargo>`,
// `<#canal>`, 26 zeros no lugar de um ID e `@nome` no lugar de um @usuário.
export const MARCAS = Object.freeze({ pessoa: "<@pessoa>", cargo: "<%cargo>", canal: "<#canal>", id: "0".repeat(26), nome: "@nome" });
const RE_MENCAO = /<@!?[0-9A-Za-z]{1,64}>/g, RE_CARGO = /<%[0-9A-Za-z]{1,64}>/g, RE_CANAL = /<#[0-9A-Za-z]{1,64}>/g;
const RE_ULID = /(?<![0-9A-Za-z])[0-9A-HJKMNP-TV-Z]{26}(?![0-9A-Za-z])/gi;
// @usuário: "@" que não vem depois de letra, número ou ponto (e-mail não é menção) + 2 a 32 caracteres de nome
const RE_ARROBA = /(?<![\p{L}\p{N}._<-])@[\p{L}\p{N}_.-]{2,32}/gu;
// → { texto, trocados }: o texto sem identificadores e quantos foram trocados
export function semIdentificadores(texto) {
  let trocados = 0;
  const conta = (marca) => () => { trocados++; return marca; };
  const t = String(texto ?? "")
    .replace(RE_MENCAO, (m) => (m === MARCAS.pessoa ? m : conta(MARCAS.pessoa)()))
    .replace(RE_CARGO, (m) => (m === MARCAS.cargo ? m : conta(MARCAS.cargo)()))
    .replace(RE_CANAL, (m) => (m === MARCAS.canal ? m : conta(MARCAS.canal)()))
    .replace(RE_ULID, (m) => (m === MARCAS.id ? m : conta(MARCAS.id)()))
    .replace(RE_ARROBA, (m) => (m === MARCAS.nome ? m : conta(MARCAS.nome)()));
  return { texto: t, trocados };
}

// O rótulo como o dono digitou → o do contrato (minúsculas, sem acento: "Ameaça" → "ameaca"), ou null
export function normalizarRotulo(txt) {
  const s = String(txt ?? "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().trim();
  return ROTULOS.includes(s) ? s : null;
}

// O caminho do arquivo (null com o banco em memória: não há pasta)
export function caminho() {
  const banco = db.caminhoDoBanco();
  return banco ? join(dirname(banco), ARQUIVO) : null;
}

// Uma linha do arquivo é válida? (R6: o arquivo fica num volume; nada dele é confiado)
function valida(o) {
  return !!o && typeof o === "object" && typeof o.id === "string" && ID.test(o.id) && ROTULOS.includes(o.rotulo)
    && typeof o.texto === "string" && o.texto.length >= 1 && o.texto.length <= MAX_TEXTO && o.texto === o.texto.trim()
    && typeof o.em === "string" && Number.isFinite(Date.parse(o.em));
}
// → { frases: [{ id, rotulo, texto, em }], invalidas, arquivo: caminho | null } — arquivo ausente = nenhuma
export function ler() {
  const arquivo = caminho();
  const r = { frases: [], invalidas: 0, arquivo };
  if (!arquivo) return r;
  let bruto;
  try { bruto = readFileSync(arquivo, "utf8"); }
  catch (e) { if (e?.code !== "ENOENT") registrarErro("FRASES:ler", e); return r; }
  const ids = new Set(), textos = new Set();
  for (const l of bruto.split("\n")) {
    if (!l.trim()) continue;
    let o = null;
    try { o = JSON.parse(l); } catch { /* linha torta: contada como inválida logo abaixo */ }
    if (!valida(o) || ids.has(o.id) || textos.has(o.texto) || r.frases.length >= TETO) { r.invalidas++; continue; }
    ids.add(o.id); textos.add(o.texto);
    r.frases.push({ id: o.id, rotulo: o.rotulo, texto: o.texto, em: o.em });
  }
  return r;
}

// Uma linha do arquivo (sem o "\n"): só os campos do contrato, na ordem dele
export const linhaDoArquivo = (f) => JSON.stringify({ id: f.id, rotulo: f.rotulo, texto: f.texto, em: f.em });

// Reescreve o arquivo inteiro (temporário + fsync + rename). true = gravou; false = falhou (o erro vai
// ao log e NADA mudou: o arquivo é a fonte); null = banco em memória.
function escrever(frases) {
  const destino = caminho();
  if (!destino) return null;
  const tmp = temporarios.abrir(join(dirname(destino), `.${ARQUIVO}.${process.pid}.${aleatorio.sufixo(8)}.tmp`));
  try {
    const fd = openSync(tmp, "wx", 0o644);
    try { writeSync(fd, frases.map((f) => `${linhaDoArquivo(f)}\n`).join("")); fsyncSync(fd); } finally { closeSync(fd); }
    renameSync(tmp, destino);
    return true;
  } catch (e) {
    try { rmSync(tmp, { force: true }); } catch { /* o temporário pode nem ter sido criado: o erro que importa é o de cima */ }
    registrarErro("FRASES:arquivo", e);
    return false;
  } finally { temporarios.fechar(tmp); }
}

const numeroDe = (id) => Number(ID.exec(id)?.[1] ?? 0);

// Guarda uma frase, sem identificadores (P8). → { id, total } · { repetida: { id, rotulo }, total } (a frase já
// está: nada muda, nem o rótulo) — os dois com `trocados: n` quando algum identificador virou marcador · { erro: "vazia" | "longa" | "rotulo" | "cheio" | "arquivo" }
export function adicionar(rotulo, texto, { agora = Date.now() } = {}) {
  const r = normalizarRotulo(rotulo);
  if (!r) return { erro: "rotulo" };
  const limpo = semIdentificadores(String(texto ?? "").trim());
  const t = limpo.texto.trim(), trocados = limpo.trocados;
  if (!t) return { erro: "vazia" };
  if (t.length > MAX_TEXTO) return { erro: "longa" };
  const { frases } = ler();
  const igual = frases.find((f) => f.texto === t);
  if (igual) return { repetida: { id: igual.id, rotulo: igual.rotulo }, total: frases.length, ...(trocados ? { trocados } : {}) };
  if (frases.length >= TETO) return { erro: "cheio", total: frases.length };
  const id = `F${frases.reduce((m, f) => Math.max(m, numeroDe(f.id)), 0) + 1}`;
  const novas = [...frases, { id, rotulo: r, texto: t, em: new Date(agora).toISOString() }];
  if (escrever(novas) !== true) return { erro: "arquivo" };
  return { id, rotulo: r, total: novas.length, ...(trocados ? { trocados } : {}) };
}

// `ultima` ou um id ("F12"). → { removida: { id, rotulo, texto, em } | null, total } · { erro: "arquivo" }
export function remover(qual) {
  const { frases } = ler();
  const alvo = qual === "ultima" ? frases.at(-1) : frases.find((f) => f.id === String(qual ?? "").toUpperCase());
  if (!alvo) return { removida: null, total: frases.length };
  const resto = frases.filter((f) => f !== alvo);
  if (escrever(resto) !== true) return { erro: "arquivo" };
  return { removida: alvo, total: resto.length };
}

// (P8) As frases que já estavam no arquivo (de antes do P8) também perdem os identificadores: uma vez, na
// subida (main.js). → quantas frases mudaram (0 = nada a fazer; o arquivo não é tocado)
export function higienizar() {
  const { frases } = ler();
  let mudaram = 0;
  const vistos = new Set(), novas = [];
  for (const f of frases) {
    const t = semIdentificadores(f.texto).texto.trim();
    if (t !== f.texto) mudaram++;
    if (!t || vistos.has(t)) continue;   // ficou igual a outra (só o identificador as distinguia): uma basta
    vistos.add(t); novas.push({ ...f, texto: t });
  }
  if (!mudaram) return 0;
  return escrever(novas) === true ? mudaram : 0;
}

// → { total, rotulos: [{ rotulo, n }] } — todos os rótulos, na ordem do contrato
export function contagem() {
  const { frases } = ler();
  return { total: frases.length, rotulos: ROTULOS.map((r) => ({ rotulo: r, n: frases.filter((f) => f.rotulo === r).length })) };
}

// As últimas `n` (a mais nova primeiro)
export const ultimas = (n = 10) => ler().frases.slice(-n).reverse();

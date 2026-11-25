// semelhanca.js — comparar um caso com o que a STAFF de um servidor já julgou, e a conta do limiar
// (P8, 24 nov 2026). Só funções puras: nada aqui grava, envia ou lê o banco.
//
// Estas contas nasceram no revisao.js (P3a), o módulo da amostra diária do dono do bot. A amostra, a
// segunda análise e o treino com casos reais SAÍRAM no P8 (notificação do Stoat de 24 nov 2026): o
// revisao.js deixou de existir e ficou só o que a staff de cada servidor usa (casos-staff.js, perfil.js):
//   • a impressão de um texto ou imagem SINALIZADO que foi à staff, para a herança dentro do MESMO
//     servidor ("a staff daqui já disse ✅/❌ de algo muito parecido");
//   • a conta do limiar de cada servidor, com os vereditos da staff dele;
//   • o link de origem só no CDN do Stoat (as imagens de teste que o próprio dono manda: bateria.js).
// Nenhuma impressão sai de conteúdo que não foi sinalizado, e nenhuma alimenta treino.

import { createHash } from "node:crypto";

// ── números ──
export const MIN_JULGADOS = 20;          // antes disso, o limiar do servidor é o padrão do detector
export const MIN_NA_FAIXA = 10;          // casos na faixa alta para confiar na precisão medida
export const PRECISAO_ALVO = 0.95;
export const LIMIAR_MIN = 0.5, LIMIAR_MAX = 0.98;   // nunca fora disso
export const PASSO_MAX = 0.05;           // quanto o limiar anda por dia, no máximo
export const HAMMING_MAX = 6;            // dHash 64 bits: até 6 bits diferentes = a mesma imagem
export const JACCARD_MIN = 0.8;          // impressão de texto: 80% dos trigramas em comum

// ── as impressões ──
// Texto → MinHash de trigramas (64 × 32 bits). Duas impressões dão a semelhança de
// Jaccard dos trigramas sem guardar o texto.
// (P7, 12 nov 2026) Mas ela NÃO é irreversível: cada um dos 64 valores é o hash (bijetor) de um
// trigrama do texto, e em texto curto (nome, apelido, mensagem curta) saem quase todos — "joao pedro
// da silva" volta inteiro. Por isso a `m1:` é tratada COMO O PRÓPRIO TEXTO: só nasce de caso sinalizado que foi à staff, sai do banco 7 dias
// depois do registro (db.staffReter) e o `&privacidade apagar` a tira antes disso (db.staffDaPessoa).
const N_MINHASH = 64;
const SEMENTES = Array.from({ length: N_MINHASH }, (_, i) => (Math.imul(i + 1, 0x9E3779B1) ^ 0x85EBCA6B) >>> 0);
function fnv1a(s) {
  let h = 0x811C9DC5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function misturar(h) {   // fmix32 do MurmurHash3
  h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B); h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16;
  return h >>> 0;
}
// A gravação e a consulta passam pelo mesmo caminho: menção (pessoa, canal, cargo) vira "@" e os
// invisíveis saem — a mesma frase dá a mesma impressão.
const MENCAO = /<[@%#]!?[0-9A-Za-z]{1,40}>|@…|@alguém|@cargo/g;
export function normalizarTexto(texto) {
  return String(texto ?? "").replace(MENCAO, "@").normalize("NFKD").replace(/[\u0300-\u036f\u200b-\u200f\u2060-\u2064\ufeff]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

export function impressaoDeTexto(texto) {
  const t = normalizarTexto(texto);
  if (t.length < 3) return null;
  const tri = new Set();
  for (let i = 0; i + 3 <= t.length && tri.size < 20000; i++) tri.add(t.slice(i, i + 3));
  const minimos = new Array(N_MINHASH).fill(0xFFFFFFFF);
  for (const x of tri) {
    const h = fnv1a(x);
    for (let k = 0; k < N_MINHASH; k++) { const v = misturar(h ^ SEMENTES[k]); if (v < minimos[k]) minimos[k] = v; }
  }
  return "m1:" + minimos.map((v) => v.toString(16).padStart(8, "0")).join("");
}
const IMPRESSAO_M1 = /^m1:[0-9a-f]{512}$/;
export function semelhancaTexto(a, b) {
  if (!a || !b) return 0;
  if (!IMPRESSAO_M1.test(a) || !IMPRESSAO_M1.test(b)) return a === b ? 1 : 0;   // formato de outra área: só igual
  let iguais = 0;
  for (let k = 0; k < N_MINHASH; k++) if (a.substr(3 + k * 8, 8) === b.substr(3 + k * 8, 8)) iguais++;
  return iguais / N_MINHASH;
}
// dHash (16 hex = 64 bits): bits diferentes. Outro tamanho (sha256…): 0 se igual, Infinity se não.
export function distanciaHash(a, b) {
  if (!a || !b) return Infinity;
  if (a.length === 16 && b.length === 16) {
    let x = BigInt("0x" + a) ^ BigInt("0x" + b), n = 0;
    while (x) { n += Number(x & 1n); x >>= 1n; }
    return n;
  }
  return a === b ? 0 : Infinity;
}
export const limparHash = (h) => { const s = String(h ?? "").trim().toLowerCase(); return /^[0-9a-f]{8,128}$/.test(s) ? s : null; };
// A impressão de IMAGEM (`dhash:<16 hex>`) e o resumo (`h1:`) ficam enquanto o caso da staff ficar: não
// levam a ninguém nem a texto nenhum. A de TEXTO (`m1:`, o MinHash) sai com 7 dias (ver "as impressões",
// acima). Só esses três formatos ficam como vieram; todo o resto — ex.: `arquivo:<id do anexo>`, a do
// perfil quando a imagem não tem hash, seja qual for o formato do ID — vira um resumo sha256 (`h1:`; só
// casa igual).
const IMPRESSAO_CRUA = /^(m1:[0-9a-f]{512}|dhash:[0-9a-f]{16}|h1:[0-9a-f]{32})$/;
export const limparImpressao = (i) => {
  const s = String(i ?? "").trim();
  if (!s || s.length > 600 || !/^[\w:+/=.-]+$/.test(s)) return null;
  if (IMPRESSAO_CRUA.test(s)) return s;
  return "h1:" + createHash("sha256").update(s).digest("hex").slice(0, 32);
};
// Só link https do Stoat (o CDN de origem): nada é copiado nem reenviado.
export function linkDeOrigem(link) {
  let u;
  try { u = new URL(String(link ?? "").trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || String(link).length > 512) return null;
  return /(^|\.)(stoatusercontent\.com|stoat\.chat|revoltusercontent\.com|revolt\.chat)$/i.test(u.hostname) ? u.href : null;
}

// ── a comparação (a herança por servidor: casos-staff.js) ──
// O hash e a impressão de uma evidência, do jeito que ficam guardados
export function impressoesDe(ev = {}) {
  return { hash: limparHash(ev.hash), impressao: limparImpressao(ev.impressao) ?? impressaoDeTexto(ev.texto ?? ev.trecho ?? "") ?? null };
}
// A referência mais parecida (imagem: Hamming ≤ 6; texto: Jaccard ≥ 0,8), ou null. `refs` vem
// do mais novo para o mais velho: no empate, vale o mais novo.
export function maisParecido(refs, { hash = null, impressao = null, texto = null } = {}) {
  const h = limparHash(hash);
  const imp = limparImpressao(impressao) ?? (texto ? impressaoDeTexto(texto) : null);
  if (!h && !imp) return null;
  let melhor = null, nota = 0;
  for (const r of refs ?? []) {
    let s = 0;
    if (h && r.hash) { const d = distanciaHash(h, r.hash); if (d <= HAMMING_MAX) s = 1 - d / 64; }
    if (imp && r.impressao) { const j = semelhancaTexto(imp, r.impressao); if (j >= JACCARD_MIN) s = Math.max(s, j); }
    if (s > nota) { nota = s; melhor = r; }
  }
  return melhor;
}

// ── o limiar de um servidor (casos-staff.js: os vereditos da staff DELE) ──
// A conta do dia, pura: o menor limiar t (entre as notas julgadas) em que os casos com
// nota ≥ t são violação em ≥ 95% — com pelo menos MIN_NA_FAIXA casos na faixa. Sem t
// que sirva, o máximo seguro. Depois, no máximo PASSO_MAX de distância do anterior.
export function calcularLimiar(casos, { anterior = null, padrao = null } = {}) {
  const v = casos.filter((c) => typeof c.nota === "number" && Number.isFinite(c.nota)).sort((a, b) => b.nota - a.nota);
  if (v.length < MIN_JULGADOS) return null;
  let alvo = LIMIAR_MAX, tp = 0;
  for (let i = 0; i < v.length; i++) {
    tp += v[i].violacao ? 1 : 0;
    if (i + 1 < v.length && v[i + 1].nota === v[i].nota) continue;   // empate: a faixa inclui todos os iguais
    if (i + 1 >= MIN_NA_FAIXA && tp / (i + 1) >= PRECISAO_ALVO) alvo = v[i].nota;
  }
  alvo = Math.min(LIMIAR_MAX, Math.max(LIMIAR_MIN, alvo));
  const base = anterior ?? padrao ?? alvo;
  const novo = Math.round(Math.min(LIMIAR_MAX, Math.max(LIMIAR_MIN, base + Math.max(-PASSO_MAX, Math.min(PASSO_MAX, alvo - base)))) * 1000) / 1000;
  return { limiar: novo, alvo, casos: v.length, precisao: precisaoNaFaixa(v, novo) };
}
export function precisaoNaFaixa(casos, t) {
  const f = casos.filter((c) => typeof c.nota === "number" && c.nota >= t);
  return f.length ? f.filter((c) => c.violacao).length / f.length : null;
}

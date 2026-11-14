// revisao.js — a amostra diária do dono do bot (P3a, 31 out 2026).
//
// (31 out 2026, P3a, staff — R13) O dono do bot NÃO julga os casos dos servidores: o caso
// duvidoso (certeza média/baixa, discordância) é da STAFF do servidor (casos-staff.js), e o
// que ela decide vale só ali. Ao dono chega SÓ uma amostra, para medir o acerto e calibrar o
// padrão GLOBAL do limiar:
//   - entram: as decisões dos detectores (punidas, alertadas à staff), pela fração
//     `REVISAO_AMOSTRA_DECISOES` (padrão 1: todas), e um sorteio de `REVISAO_AMOSTRA` (2%) do
//     que eles não puniram (`amostrar`), com tetos de 3 por servidor por dia e 40 por dia no
//     total; com o teto cheio, a vaga é sorteada dentro do dia (reservatório: ver "o sorteio
//     justo do dia"); o resto não é guardado;
//   - por dia, no máximo REVISAO_POR_DIA (10) casos, por DM com a Judy — nunca num canal —,
//     sorteados, em rodízio entre os servidores (1ª volta um de cada, 2ª volta o segundo de
//     cada…); o que a escolha do dia não pega é apagado na mesma rodada;
//   - o dono responde ✅ (o bot acertou) ou ❌ (errou) reagindo, ou com `&caso`.
// O veredito do dono só MEDE (o resumo diário) e recalcula, toda noite, o limiar global de
// cada categoria (faixa de certeza alta com precisão ≥ 95%). Ele nunca age sobre pessoa nem
// caso de servidor e não vira herança (a herança é por servidor, da staff).
// Retenção (PRIVACIDADE.md): trecho e link somem em 7 dias; caso julgado fica só com
// hash/impressão + veredito (sem pessoa nem servidor, nem o pseudônimo); caso não julgado
// some em 14 dias; a amostra que a escolha do dia não pegou é apagada na hora. A mensagem
// na DM do dono de um caso que perdeu o trecho/link é editada para uma versão curta.
// (31 out 2026, P3a, revisão) Com a fila desligada (sem `configurar`, ou `REVISAO_*`
// inválido) nada é gravado — a retenção não teria timer —, mas a retenção do que já
// existe roda no boot do mesmo jeito.
//
// Um timer só, e só ligado quando há o que fazer (`armar`). O limiar de cada servidor (os
// vereditos da staff dele) é do casos-staff.js, no ciclo de 6 h do main.js — não daqui.
//
// (3 nov 2026, P5 — decisão do dono) A amostra diária continua 100% aleatória. À PARTE, os casos
// que deram problema vão ao dono para uma SEGUNDA ANÁLISE (`registrarProblema`, origem
// "problema"; os eventos: segunda-analise.js): cartão próprio "🔁" na DM, com o mesmo ✅/❌ e a
// mesma confirmação do P4.2, teto diário próprio (REVISAO_PROBLEMAS_POR_DIA, padrão 10), as
// mesmas regras de privacidade e retenção da amostra. O veredito só calibra e treina (R13):
// não age, não desfaz nada, não muda decisão da staff. Por ser escolhida pelo problema (não ao
// acaso), a segunda análise NÃO entra no acerto medido nem no limiar global — só no treino.
// (P5) Todo caso de texto (perfil-texto, assunto, mensagem) ganha, ao ser gravado, a impressão
// de treino (o vetor do contrato 1: treino.js). (3 nov 2026, P5 revisão) antes: "que sobrevive à retenção
// de 7 dias". agora: o vetor permite reconstruir o texto — sai JUNTO com o trecho (db.filaReterVetores).
//
// (13 nov 2026, P7b — decisão do dono: "tenho muito pouco que julgar no meu dia a dia") A amostra
// quase não trazia casos por três motivos, medidos no código: (1) só o detector de PERFIL e o dos
// TEMAS chamavam `registrarCaso`; o automod das mensagens (o sentinela, o anti-ódio) e o sentinela
// de imagem, nunca, e mensagem não punida nunca passava por `amostrar`; (2) as decisões, que são
// raras, passavam pelo mesmo sorteio de 2% das mensagens comuns (1 em 50 chegava); (3) a escolha do
// dia pegava UM caso por servidor: com 3 servidores, 3 casos e 7 vagas vazias. Agora: as fontes
// estão ligadas (automod-engine.js, imagem.js), as decisões têm fração própria, a vaga do dia é
// sorteada e a escolha roda em rodízio. O veredito continua só medindo e treinando (R13).

import { createHash } from "node:crypto";
import * as db from "../core/db.js";
import { numero } from "../core/env.js";
import { pseudonimo } from "../core/pseudonimo.js";
import { carimbo } from "../core/tempo.js";
import { textoDeFora } from "../core/seguranca.js";
import { registrarErro } from "../core/erros.js";
import { tr } from "../core/i18n.js";
import * as aleatorio from "../core/aleatorio.js";
import { donos, ehDono, idiomaDoDono, dmDoDono as abrirDmDoDono, esquecerDm } from "../core/dono.js";
import * as treino from "./treino.js";

// ── vocabulário da interface (BRIEF-P3a) ──
// (31 out 2026, P3a, staff) antes: também o tipo/origem "staff" (o sinal da punição manual) e a
// origem "dono" (`&caso perdeu`). Agora: o que é da staff não vai ao dono.
// (P5) + o tipo "mensagem" (o automod: a punição automática numa mensagem) e a origem "problema"
// (a segunda análise), com o evento que deu problema
export const TIPOS = new Set(["perfil-imagem", "perfil-texto", "assunto", "imagem", "mensagem"]);
export const ORIGENS = new Set(["detector", "amostra", "discordancia", "problema"]);
export const EVENTOS = new Set(["desfeita", "staff-errou", "discordancia", "quarentena"]);
export const CERTEZAS = new Set(["alta", "media", "baixa"]);
export const ACOES = new Set(["punido", "alertado", "nenhuma"]);
const CATEGORIA = /^[a-z0-9][a-z0-9:_-]{0,39}$/;

// ── números ──
export const MIN_JULGADOS = 20;          // antes disso, limiar() devolve o padrão
export const MIN_NA_FAIXA = 10;          // casos na faixa alta para confiar na precisão medida
export const PRECISAO_ALVO = 0.95;
export const LIMIAR_MIN = 0.5, LIMIAR_MAX = 0.98;   // nunca fora disso
export const PASSO_MAX = 0.05;           // quanto o limiar anda por noite, no máximo
export const HAMMING_MAX = 6;            // dHash 64 bits: até 6 bits diferentes = a mesma imagem
export const JACCARD_MIN = 0.8;          // impressão de texto: 80% dos trigramas em comum
export const AMOSTRA_TETO_SERVIDOR = 3;  // amostras guardadas por servidor por dia
export const AMOSTRA_TETO_DIA = 40;      // amostras guardadas por dia, somando todos
export const TRECHO_MAX = 300;
const DIA = 86400e3;

export const porDia = () => numero("REVISAO_POR_DIA", 10, { min: 1, max: 100, inteiro: true });
export const horaDaRodada = () => numero("REVISAO_HORA", 21, { min: 0, max: 23, inteiro: true });
// (31 out 2026, P3a, staff) padrão 0,02 (antes 0,002): só a amostra chega ao dono agora
export const fracaoDaAmostra = () => numero("REVISAO_AMOSTRA", 0.02, { min: 0, max: 0.1 });
// (P7b) as DECISÕES (punida, alertada à staff) têm fração própria: são raras, e o sorteio de 2% as zerava.
// Padrão 1 = todas (até os tetos); 0 = nenhuma decisão entra (só o que não foi punido).
export const fracaoDasDecisoes = () => numero("REVISAO_AMOSTRA_DECISOES", 1, { min: 0, max: 1 });
// (P7b) de onde o caso veio, para a linha de diagnóstico (`&servidores`, o resumo diário)
export const FONTES = ["perfil", "mensagem", "tema", "imagem"];
export const fonteDoTipo = (tipo) => (String(tipo ?? "").startsWith("perfil") ? "perfil" : tipo === "assunto" ? "tema" : tipo === "imagem" ? "imagem" : "mensagem");
// (P5) a segunda análise: casos que deram problema por dia (registrados e enviados), à parte da amostra
export const problemasPorDia = () => numero("REVISAO_PROBLEMAS_POR_DIA", 10, { min: 1, max: 100, inteiro: true });
// (3 nov 2026, P5 revisão) e no máximo isto por servidor por dia (um servidor não enche a segunda análise sozinho)
export const PROBLEMAS_TETO_SERVIDOR = 3;

export const inicioDoDia = (agora = Date.now()) => Math.floor(agora / DIA) * DIA;   // UTC
// (P4) quem é o dono do bot e a DM dele: core/dono.js (a mesma fonte do relatório por hora)
export { donos, ehDono };

// O idioma do que a fila escreve na DM: core/dono.js (o mesmo dos comandos do dono na DM).
export { idiomaDoDono };
const ctxDono = () => ({ config: { language: idiomaDoDono() } });

// ── o código do caso: 5 caracteres, letra-dígito-letra-letra-dígito (ex.: K7FQ2) ──
// Sem dado pessoal, sem vogal (nenhuma palavra), com dígito (nunca confunde com um subcomando).
const LETRAS = "BCDFGHJKLMNPQRSTVWXZ", DIGITOS = "23456789";
export const CODIGO = /^[B-DF-HJ-NP-TV-XZ][2-9][B-DF-HJ-NP-TV-XZ]{2}[2-9]$/;
export function ehCodigo(txt) { return CODIGO.test(String(txt ?? "").toUpperCase()); }
function novoCodigo(sorteio = aleatorio.fracao) {
  const l = () => LETRAS[Math.floor(sorteio() * LETRAS.length)], d = () => DIGITOS[Math.floor(sorteio() * DIGITOS.length)];
  for (let i = 0; i < 50; i++) {
    const c = `${l()}${d()}${l()}${l()}${d()}`;
    if (!db.filaExiste(c)) return c;
  }
  throw new Error("sem código livre para o caso");
}

// ── as impressões ──
// Texto → MinHash de trigramas (64 × 32 bits). Duas impressões dão a semelhança de
// Jaccard dos trigramas sem guardar o texto.
// (P7, 12 nov 2026) Mas ela NÃO é irreversível: cada um dos 64 valores é o hash (bijetor) de um
// trigrama do texto, e em texto curto (nome, apelido, mensagem curta) saem quase todos — "joao pedro
// da silva" volta inteiro. Por isso a `m1:` é tratada como o vetor de treino: sai do banco 7 dias
// depois do registro (db.filaReterVetores / db.staffReter), o `&privacidade apagar` a tira antes disso
// (db.filaEsquecerUsuario / db.staffDaPessoa) e o `&caso exportar` só a leva enquanto ela existe.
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
// (31 out 2026, P3a, revisão) a gravação e a consulta passam pelo mesmo caminho: menção
// (pessoa, canal, cargo — crua, ou já trocada pelo `trechoDoCaso`/`textoDeFora`) vira "@",
// e os invisíveis que o `textoDeFora`/`tr` põem saem — a mesma frase dá a mesma impressão.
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
// A impressão de IMAGEM (`dhash:<16 hex>`) e o resumo (`h1:`) ficam para sempre (sobrevivem à retenção
// e saem no `&caso exportar`): não levam a ninguém nem a texto nenhum. A de TEXTO (`m1:`, o MinHash)
// sai com 7 dias (P7: ver "as impressões", acima). Só esses três formatos ficam como vieram; todo o
// resto — ex.: `arquivo:<id do anexo>`, a do perfil quando a imagem não tem hash, seja qual for o
// formato do ID — vira um resumo sha256 (`h1:`; só casa igual).
// (31 out 2026, P3a, revisão) antes só virava resumo o que parecia um ULID.
const IMPRESSAO_CRUA = /^(m1:[0-9a-f]{512}|dhash:[0-9a-f]{16}|h1:[0-9a-f]{32})$/;
export const limparImpressao = (i) => {
  const s = String(i ?? "").trim();
  if (!s || s.length > 600 || !/^[\w:+/=.-]+$/.test(s)) return null;
  if (IMPRESSAO_CRUA.test(s)) return s;
  return "h1:" + createHash("sha256").update(s).digest("hex").slice(0, 32);
};
// (P5) O trecho que fica guardado (amostra, segunda análise, caso da staff esperando): sem menção a
// ninguém (R9), sem ping em massa, até TRECHO_MAX caracteres. null = vazio.
export const trechoSeguro = (texto) => (texto ? textoDeFora(String(texto).replace(/<[@%#]!?[0-9A-Za-z]{1,40}>/g, "@…").replace(/\s+/g, " ").trim(), { max: TRECHO_MAX }) || null : null);
// Só link https do Stoat (o CDN de origem): o dono abre na origem; nada é copiado nem reenviado.
export function linkDeOrigem(link) {
  let u;
  try { u = new URL(String(link ?? "").trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || String(link).length > 512) return null;
  return /(^|\.)(stoatusercontent\.com|stoat\.chat|revoltusercontent\.com|revolt\.chat)$/i.test(u.hostname) ? u.href : null;
}

// ── a comparação (a herança por servidor usa: casos-staff.js) ──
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

// ── a amostra ──
// O detector chama para o que NÃO puniu; com true, registra o caso com `origem: "amostra"`.
// Uma chamada barata por mensagem (R11): o sorteio vem ANTES de tudo — 98% das vezes é só um número
// aleatório comparado; o banco só é lido para a mensagem sorteada.
let sortear = aleatorio.fracao;
export function amostrar({ serverId } = {}, { agora = Date.now(), sorteio = sortear } = {}) {
  try {
    if (!cfg || !serverId || sorteio() >= fracaoDaAmostra()) return false;   // fila desligada: nada
    return vagaNoDia({ serverId, servidor: pseudonimo(serverId), acao: "nenhuma" }, agora, sorteio, { soOlhar: true }).entra;
  } catch (e) { registrarErro("REVISAO:amostrar", e); return false; }   // o detector nunca quebra por causa da fila
}
// (P7, 12 nov 2026) O teto é do DIA, não do que sobrou no banco. Antes a conta era só das linhas que
// existem desde 00:00 UTC: a rodada das 21 h apaga as não escolhidas e o teto do mesmo dia "voltava" — um
// servidor tinha 6 amostras guardadas no dia. Agora o contador do dia fica no `revisao_estado` (uma linha
// só, regravada a cada dia: { dia, total, porServidor } — o servidor pelo pseudônimo) e vale o MAIOR
// entre ele e o banco (o banco cobre o que foi gravado antes desta versão, no mesmo dia).
// Lido do banco a cada vez (só os casos sorteados chegam aqui: no máximo dezenas por dia).
// (P7b) + `vistos` (quantos candidatos passaram pelo sorteio da fração hoje, por classe — [decisões,
// não punidas] —, no total e por servidor: é o "n" do reservatório) e `fontes` (quantos ENTRARAM hoje,
// por fonte: o diagnóstico). Um contador antigo, sem esses campos, vale com eles em zero.
const par = (x) => (Array.isArray(x) && x.length === 2 && x.every((n) => Number.isSafeInteger(n) && n >= 0) ? [x[0], x[1]] : [0, 0]);
function contadorDoDia(hoje) {
  let lido = null;
  try { lido = JSON.parse(db.filaEstado("amostrasDoDia") ?? "null"); } catch { lido = null; }
  const ok = lido && lido.dia === hoje && Number.isSafeInteger(lido.total) && lido.total >= 0 && lido.porServidor && typeof lido.porServidor === "object";
  if (!ok) return { dia: hoje, total: 0, porServidor: {}, vistos: { total: [0, 0], porServidor: {} }, fontes: {} };
  const v = lido.vistos && typeof lido.vistos === "object" ? lido.vistos : {};
  const vps = {};
  for (const [k, x] of Object.entries(v.porServidor && typeof v.porServidor === "object" ? v.porServidor : {})) vps[k] = par(x);
  const fontes = {};
  for (const f of FONTES) { const n = lido.fontes?.[f]; if (Number.isSafeInteger(n) && n > 0) fontes[f] = n; }
  return { dia: hoje, total: lido.total, porServidor: { ...lido.porServidor }, vistos: { total: par(v.total), porServidor: vps }, fontes };
}
const gravarContador = (c) => db.filaDefinirEstado("amostrasDoDia", JSON.stringify(c));

// ── o sorteio justo do dia (P7b, 13 nov 2026) ──
// Antes: quem chegava primeiro no dia (UTC) ficava com as 3 vagas do servidor e as 40 do dia; com as
// decisões entrando todas, o que acontecesse depois das primeiras nunca era visto. Agora, com o teto
// cheio, a vaga é sorteada (amostragem por reservatório): o n-ésimo candidato do dia toma o lugar de um
// dos k guardados com chance k/n, e cada candidato do dia termina com a mesma chance de ficar.
// Duas classes, para uma não sufocar a outra: DECISÃO (punida, alertada) e NÃO PUNIDA. Num servidor
// movimentado as não punidas sorteadas são dezenas por dia e as decisões, poucas — num sorteio só, as
// decisões sumiriam de novo. Então:
//   - a não punida só disputa com outra não punida; se o servidor está cheio só de decisões, ela toma
//     uma delas (uma vaga é sempre da não punida, quando há: é ela que mede o que o bot deixou passar);
//   - a decisão toma primeiro a vaga de uma não punida (deixando uma no servidor) e só então disputa
//     com as outras decisões.
// Só sai quem ainda NÃO foi ao dono (estado amostra/registro, de hoje): a que já foi enviada ou julgada
// ocupa a vaga até o fim do dia, e depois da rodada das 21 h o teto do dia não volta (M2, P7).
// → { entra, vitima (o código que sai, ou null), classe, contador }. `soOlhar`: só diz se há chance
// (sem contar nem sortear) — o `amostrar` usa antes de o detector montar o caso.
const ehDecisao = (acao) => (acao ?? "nenhuma") !== "nenhuma";
function vagaNoDia(c, agora, sorteio, { soOlhar = false } = {}) {
  const hoje = inicioDoDia(agora), k = contadorDoDia(hoje), p = c.servidor;
  const classe = ehDecisao(c.acao) ? 0 : 1;   // o índice em `vistos`: [decisões, não punidas]
  if (!soOlhar) {
    k.vistos.total[classe]++;
    (k.vistos.porServidor[p] ??= [0, 0])[classe]++;
  }
  const noServidor = Math.max(Number(k.porServidor[p]) || 0, db.filaAmostrasDesde(hoje, c.serverId));
  const noDia = Math.max(k.total, db.filaAmostrasDesde(hoje));
  if (noServidor < AMOSTRA_TETO_SERVIDOR && noDia < AMOSTRA_TETO_DIA) return { entra: true, vitima: null, classe, contador: k };
  // cheio: a disputa é dentro do servidor (teto dele) ou, com vaga nele e o dia cheio, entre todos
  const noEscopo = noServidor >= AMOSTRA_TETO_SERVIDOR;
  const linhas = db.filaAmostrasDoDia(hoje, noEscopo ? c.serverId : null);
  // (14 nov 2026) com o DIA cheio e vaga no servidor, quem sai é de OUTRO servidor: trocar um caso do próprio servidor
  // por outro dele não lhe dava a vaga (e o teste do teto falhava 1 vez em ~6, conforme a ordem dos códigos sorteados)
  const trocaveis = linhas.filter((l) => (l.estado === "amostra" || l.estado === "registro") && (noEscopo || l.servidor !== p));
  const D = trocaveis.filter((l) => ehDecisao(l.acao)), N = trocaveis.filter((l) => !ehDecisao(l.acao));
  const naoPunidasGuardadas = linhas.filter((l) => !ehDecisao(l.acao)).length;
  const vistos = Math.max(1, noEscopo ? (k.vistos.porServidor[p]?.[classe] ?? 0) : k.vistos.total[classe]);
  const certo = classe === 0 ? N.length > (noEscopo ? 1 : 0) : noEscopo && naoPunidasGuardadas === 0 && D.length > 0;
  const grupo = classe === 0 ? (certo ? N : D) : (certo ? D : N);
  if (soOlhar) return { entra: grupo.length > 0, vitima: null, classe, contador: k };
  const entra = grupo.length > 0 && (certo || sorteio() < grupo.length / vistos);
  const vitima = entra ? grupo[Math.min(grupo.length - 1, Math.floor(sorteio() * grupo.length))] : null;
  return { entra, vitima, classe, contador: k };
}
// O caso entrou: conta o dia (o teto não volta quando a rodada descarta as não escolhidas — P7) e a
// fonte; se tomou a vaga de outro, esse sai do banco na hora e a conta do servidor dele desce.
function ocuparVaga(c, vaga) {
  const k = vaga.contador, p = c.servidor, f = fonteDoTipo(c.tipo);
  if (vaga.vitima) {
    db.filaRemoverAmostra(vaga.vitima.codigo);
    const pv = vaga.vitima.servidor;
    if (pv && pv !== p) { k.porServidor[pv] = Math.max(0, (Number(k.porServidor[pv]) || 0) - 1); k.porServidor[p] = (Number(k.porServidor[p]) || 0) + 1; }
    const fv = fonteDoTipo(vaga.vitima.tipo);
    if (k.fontes[fv] > 0) k.fontes[fv]--;
  } else {
    k.total++; k.porServidor[p] = (Number(k.porServidor[p]) || 0) + 1;
  }
  k.fontes[f] = (k.fontes[f] ?? 0) + 1;
  gravarContador(k);
}

// ── os limiares (o padrão GLOBAL; o de cada servidor: casos-staff.js) ──
const padroes = new Map();      // categoria → o padrão que o detector usa (para a 1ª calibração)
const limiaresCache = new Map();
export function limiar(categoria, padrao) {
  const cat = String(categoria ?? "").toLowerCase();
  if (typeof padrao === "number" && Number.isFinite(padrao) && !padroes.has(cat)) padroes.set(cat, padrao);
  return limiarDe(cat, padrao);
}
// o mesmo, sem anotar o padrão (a fila e os servidores consultam com o que o detector anotou)
export const limiarGlobal = (cat) => limiarDe(cat, padroes.get(cat) ?? db.filaLimiar(cat)?.padrao ?? null);
function limiarDe(cat, padrao) {
  if (!limiaresCache.has(cat)) {
    let r = null;
    try { r = db.filaLimiar(cat); } catch (e) { registrarErro("REVISAO:limiar", e); }
    limiaresCache.set(cat, r && r.casos >= MIN_JULGADOS ? r.limiar : null);
  }
  return limiaresCache.get(cat) ?? padrao;
}
// A conta da noite, pura: o menor limiar t (entre as notas julgadas) em que os casos com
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
export function recalcularLimiares(agora = Date.now()) {
  const porCat = new Map();
  for (const c of db.filaJulgados({ limite: 20000 })) {
    if (typeof c.nota !== "number" || c.origem === "problema") continue;   // (P5) a segunda análise não é amostra
    const l = porCat.get(c.categoria) ?? [];
    if (l.length < 500) l.push(c);   // os 500 mais recentes de cada categoria
    porCat.set(c.categoria, l);
  }
  const mudou = [];
  for (const [cat, casos] of porCat) {
    const antes = db.filaLimiar(cat);
    const anterior = antes && antes.casos >= MIN_JULGADOS ? antes.limiar : null;
    const padrao = padroes.get(cat) ?? antes?.padrao ?? null;
    const r = calcularLimiar(casos, { anterior, padrao });
    if (!r) continue;
    db.filaSalvarLimiar(cat, { limiar: r.limiar, padrao, casos: r.casos, precisao: r.precisao, calculadoEm: agora });
    if (anterior === null || anterior !== r.limiar) mudou.push({ categoria: cat, de: anterior ?? padrao, para: r.limiar });
  }
  limiaresCache.clear();
  return mudou;
}

// ── registrar ──
// (31 out 2026, P3a, staff) Só a AMOSTRA é guardada: toda decisão do detector (qualquer
// certeza; punida, alertada à staff ou nada) passa pelo sorteio de REVISAO_AMOSTRA e pelos
// tetos; `origem: "amostra"` (o que o detector não puniu, já sorteado por `amostrar`) só pelos
// tetos. Fila desligada (cfg null) → nada é gravado. Devolve `{ codigo }` (null = não guardado).
// (13 nov 2026, P7b) antes: toda decisão passava pelo sorteio de REVISAO_AMOSTRA (2%). agora: a que
// o bot puniu ou alertou passa pela fração das decisões (REVISAO_AMOSTRA_DECISOES, padrão 1); a que
// terminou em "nenhuma" (o detector olhou e não fez nada) continua nos 2%. E com o teto cheio a vaga
// é sorteada dentro do dia (`vagaNoDia`), em vez de ficar com quem chegou primeiro.
// Antes: média/baixa e o sinal da staff viravam "candidato" na fila do dono, e o veredito dele
// virava herança (`herdado`) — agora isso é da staff de cada servidor (casos-staff.js).
export function registrarCaso(dados = {}, { agora = Date.now(), sorteio = sortear } = {}) {
  try {
    const c = normalizar(dados);
    if (!c || !cfg) return { codigo: null };
    // (P5) os detectores discordaram: a segunda análise, à parte — o sorteio da amostra segue igual
    if (c.origem === "discordancia") inserirProblema(comVetor(c), "discordancia", agora);
    if (c.origem !== "amostra" && (sorteio() >= (ehDecisao(c.acao) ? fracaoDasDecisoes() : fracaoDaAmostra()))) return { codigo: null };
    if (!c.serverId) return { codigo: null };
    const vaga = vagaNoDia(c, agora, sorteio);
    if (!vaga.entra) { gravarContador(vaga.contador); return { codigo: null }; }   // (P7b) o candidato conta para o sorteio dos próximos
    const codigo = novoCodigo();
    db.filaInserir({ ...comVetor(c), codigo, criadoEm: agora, estado: c.origem === "amostra" ? "amostra" : "registro" });
    ocuparVaga(c, vaga);   // (P7) o teto do dia não volta quando a rodada descarta as não escolhidas
    armar(agora);
    return { codigo };
  } catch (e) {
    registrarErro("REVISAO:registrar", e);
    return { codigo: null };
  }
}
// (P5) o caso pronto para gravar (validado, com trecho seguro e impressões; o texto inteiro só
// fica no campo de passagem `_texto`, que nunca vai ao banco) — a segunda análise guarda isto
export const prepararCaso = (dados = {}) => normalizar(dados);
function normalizar(d) {
  const tipo = String(d.tipo ?? ""), origem = String(d.origem ?? ""), categoria = String(d.categoria ?? "").toLowerCase();
  const certeza = d.certeza == null ? null : String(d.certeza);
  const acao = d.acao == null ? "nenhuma" : String(d.acao);
  const ruim = !TIPOS.has(tipo) ? `tipo "${tipo.slice(0, 20)}"` : !ORIGENS.has(origem) ? `origem "${origem.slice(0, 20)}"`
    : !CATEGORIA.test(categoria) ? `categoria "${categoria.slice(0, 40)}"` : certeza !== null && !CERTEZAS.has(certeza) ? `certeza "${certeza.slice(0, 20)}"`
      : !ACOES.has(acao) ? `acao "${acao.slice(0, 20)}"` : null;
  if (ruim) { console.error(`[REVISAO] caso recusado: ${ruim} inválido`); return null; }
  const nota = typeof d.nota === "number" && Number.isFinite(d.nota) ? Math.min(1, Math.max(0, d.nota)) : null;
  const ev = d.evidencia ?? {};
  const trecho = ev.trecho ? textoDeFora(ev.trecho, { max: TRECHO_MAX }) || null : null;
  const id = (x) => (/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(String(x ?? "")) ? String(x).toUpperCase() : null);
  const serverId = id(d.serverId);
  return {
    tipo, categoria, origem, certeza, nota, acao,
    detector: d.detector ? String(d.detector).replace(/[^\w:.-]/g, "").slice(0, 40) || null : null,
    serverId, servidor: serverId ? pseudonimo(serverId) : null,
    userId: id(d.userId), canalId: id(d.canalId), msgId: id(d.msgId),
    link: linkDeOrigem(ev.link), trecho,
    ...impressoesDe(ev),
    // (P5) um vetor já feito (o caso da staff) vem pronto; senão sai do texto, só ao gravar (comVetor)
    ...(d.vetor && treino.limparVersao(d.versaoSinais) && treino.limparVetor(d.vetor)
      ? { vetor: treino.limparVetor(d.vetor), versaoSinais: treino.limparVersao(d.versaoSinais) } : {}),
    _texto: treino.TIPOS_TEXTO.has(tipo) ? String(ev.texto ?? ev.trecho ?? "") : "",
  };
}
// O vetor do texto (contrato 1), calculado uma vez, só quando o caso vai mesmo ser gravado (R11);
// depois disso o texto inteiro sai do objeto
export function comVetor(c) {
  if (!c || c.vetor !== undefined) return c;
  const { vetor, versaoSinais } = treino.vetorDe(c.tipo, c._texto);
  c.vetor = vetor; c.versaoSinais = versaoSinais; c._texto = "";
  return c;
}

// ── a segunda análise (P5) ──
// Um caso que deu problema (`evento`: desfeita, staff-errou, discordancia, quarentena), já
// normalizado ou cru. Fila desligada, teto do dia cheio ou a mesma pessoa com o mesmo problema
// no mesmo servidor nas últimas 24 h → nada é gravado. Devolve { codigo } (null = não guardado).
export function registrarProblema(dados, { evento, agora = Date.now(), preparado = false } = {}) {
  try {
    if (!cfg || !EVENTOS.has(evento)) return { codigo: null };
    const c = preparado ? dados : normalizar({ ...dados, origem: "problema" });
    if (!c) return { codigo: null };
    return { codigo: inserirProblema(comVetor(c), evento, agora) };
  } catch (e) {
    registrarErro("REVISAO:problema", e);
    return { codigo: null };
  }
}
function inserirProblema(c, evento, agora) {
  if (!cfg || !EVENTOS.has(evento)) return null;
  if (db.filaProblemasDesde(inicioDoDia(agora)) >= problemasPorDia()) return null;
  if (c.serverId && db.filaProblemasDesde(inicioDoDia(agora), c.serverId) >= PROBLEMAS_TETO_SERVIDOR) return null;
  if (db.filaProblemaRepetido({ serverId: c.serverId, userId: c.userId, evento, categoria: c.categoria }, agora - DIA)) return null;
  const codigo = novoCodigo();
  db.filaInserir({ ...c, origem: "problema", evento, codigo, criadoEm: agora, estado: "problema" });
  armar(agora);
  return codigo;
}

// ── julgar ──
// O bot "alegou violação" em todo caso, menos na amostra do que ele não puniu.
// violação = (o dono disse "certo") === (o bot alegou)
// (31 out 2026, P3a, staff) o veredito do dono só mede e calibra o padrão global: não avisa
// detector nenhum (antes: `quandoJulgado`, que punia/devolvia a voz no perfil) e não vira herança.
// (P5) a segunda análise também olha o que o bot FEZ: num "detectores discordaram" em que ele não
// agiu, ✅ quer dizer "não agir estava certo"
export const alegou = (caso) => (caso.origem !== "amostra" && caso.origem !== "problema") || (caso.acao ?? "nenhuma") !== "nenhuma";
export function julgar(codigo, veredito, { agora = Date.now() } = {}) {
  if (veredito !== "certo" && veredito !== "errou") return null;
  const caso = db.filaCaso(codigo);
  if (!caso) return null;
  const violacao = (veredito === "certo") === alegou(caso) ? 1 : 0;
  db.filaAtualizar(caso.codigo, { veredito, violacao, julgadoEm: agora, estado: "julgado" });
  armar(agora);
  if (caso.vetor) treino.pedirReescrita();   // (P5) o arquivo de treino da bateria (contrato 3)
  return { ...caso, veredito, violacao, julgadoEm: agora, estado: "julgado" };
}

// ── a escolha do dia ──
// Só a amostra: sorteada, até as vagas do dia (REVISAO_POR_DIA menos os já enviados hoje).
// (31 out 2026, P3a, staff) antes: primeiro os casos de dúvida (candidatos), com vagas reservadas à
// amostra e no máximo 3 sinais da staff — eles agora são da staff.
// (13 nov 2026, P7b) antes: UM caso por servidor — com poucos servidores, sobravam vagas (3 servidores
// = 3 casos, 7 vagas vazias). agora: rodízio — a 1ª volta pega um de cada servidor, a 2ª o segundo de
// cada… até encher as vagas. A ordem dos servidores e a dos casos de cada um saem do mesmo sorteio; o
// caso sem servidor (já limpo) conta como um servidor só dele.
export function escolherDoDia({ agora = Date.now(), vagas = null, sorteio = aleatorio.fracao } = {}) {
  const livres = vagas ?? Math.max(0, porDia() - db.filaEnviadosDesde(inicioDoDia(agora)));
  if (livres <= 0) return [];
  const pool = db.filaPorEstado(["amostra", "registro"], agora - db.FILA_DIAS_PENDENTE * DIA);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(sorteio() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const filas = new Map();   // servidor → os casos dele, na ordem sorteada (o Map guarda a ordem dos servidores)
  for (const c of pool) { const k = c.serverId ?? c.codigo; if (!filas.has(k)) filas.set(k, []); filas.get(k).push(c); }
  const escolhidos = [];
  for (let volta = 0; escolhidos.length < livres; volta++) {
    let achou = false;
    for (const fila of filas.values()) {
      if (escolhidos.length >= livres) break;
      if (fila[volta]) { escolhidos.push(fila[volta]); achou = true; }
    }
    if (!achou) break;
  }
  return escolhidos;
}

// (P5) A segunda análise do dia: os casos com problema que esperam, do mais velho ao mais novo,
// até o teto do dia (REVISAO_PROBLEMAS_POR_DIA menos os já enviados hoje). Sem sorteio.
export function escolherProblemas({ agora = Date.now(), vagas = null } = {}) {
  const livres = vagas ?? Math.max(0, problemasPorDia() - db.filaEnviadosDesde(inicioDoDia(agora), { problema: true }));
  if (livres <= 0) return [];
  return db.filaPorEstado(["problema"], agora - db.FILA_DIAS_PENDENTE * DIA).slice(0, livres);
}

// ── a DM ──
let cfg = null;    // { client, enviar(canal, embed) → mensagem, editar(canalId, msgId, embed) }; null = fila desligada
let timer = null;
// Os números do .env são conferidos aqui (o main.js chama no boot): inválido → erro alto e a fila
// fica DESLIGADA: nenhum caso novo é gravado (`registrarCaso` devolve código null, `amostrar` false).
// A retenção do que já está no banco (e a edição das DMs que perderam o trecho) roda do mesmo jeito.
export function conferirEnv() { porDia(); horaDaRodada(); fracaoDaAmostra(); fracaoDasDecisoes(); problemasPorDia(); }
export function configurar({ client, enviar, editar = null } = {}) {
  desligar();
  let erroEnv = null;
  try { conferirEnv(); } catch (e) { erroEnv = e; }
  const editor = editar ?? editorPadrao(client);
  // a retenção no boot, ligada ou não (se houver linhas)
  try {
    if (db.filaTemLinhas()) {
      reter();
      limparDms({ editar: editor }).then(() => reter()).catch((e) => registrarErro("REVISAO:dm-limpar", e));
    }
  } catch (e) { registrarErro("REVISAO:reter", e); }
  if (erroEnv) throw erroEnv;
  cfg = { client, enviar, editar: editor };
  armar();
}
export function desligar() { if (timer) clearTimeout(timer); timer = null; esquecerDm(cfg?.client); cfg = null; }
let dmDeTeste = null;   // só os testes (ver _trocarEnvioParaTestes)
const dmDoDono = () => (dmDeTeste ? Promise.resolve(dmDeTeste) : cfg?.client ? abrirDmDoDono(cfg.client) : Promise.resolve(null));
const NOME_TIPO = {
  "perfil-imagem": ["perfil (imagem)", "profile (image)", "perfil (imagen)"], "perfil-texto": ["perfil (texto)", "profile (text)", "perfil (texto)"],
  assunto: ["assunto", "topic", "tema"], imagem: ["imagem", "image", "imagen"], mensagem: ["mensagem", "message", "mensaje"],
};
const NOME_CERTEZA = { alta: ["alta", "high", "alta"], media: ["média", "medium", "media"], baixa: ["baixa", "low", "baja"] };
const NOME_ORIGEM = { detector: ["detector", "detector", "detector"], amostra: ["amostra", "sample", "muestra"], discordancia: ["discordância", "disagreement", "discrepancia"],
  problema: ["segunda análise", "second review", "segundo análisis"] };
// (P5) por que o caso veio à segunda análise
const NOME_EVENTO = {
  desfeita: ["a staff desfez a punição automática", "the staff undid the automatic punishment", "el staff deshizo el castigo automático"],
  "staff-errou": ["a staff marcou ❌ no alerta", "the staff marked ❌ on the alert", "el staff marcó ❌ en la alerta"],
  discordancia: ["os detectores discordaram", "the detectors disagreed", "los detectores discreparon"],
  quarentena: ["a punição falhou (quarentena)", "the punishment failed (quarantine)", "el castigo falló (cuarentena)"],
};
const NOME_ACAO = { punido: ["punido", "punished", "castigado"], alertado: ["alerta à staff", "staff alert", "alerta al staff"], nenhuma: ["nenhuma", "none", "ninguna"] };
const nome = (tab, k, ctx) => { const x = tab[k]; return x ? tr(ctx, x[0], x[1], x[2]) : String(k ?? "—"); };
const num = (n) => (typeof n === "number" ? n.toFixed(2) : "—");
// O embed de um caso, como a DM mostra (nada de ID, nome de servidor nem cópia de imagem)
export function embedDoCaso(caso, ctx = ctxDono()) {
  const t = typeof caso.nota === "number" ? limiarGlobal(caso.categoria) : null;
  const linhas = [
    `**${tr(ctx, "Nota", "Score", "Nota")}** ${num(caso.nota)}${typeof t === "number" ? ` · **${tr(ctx, "limiar", "threshold", "umbral")}** ${num(t)}` : ""}${caso.certeza ? ` · **${tr(ctx, "certeza", "certainty", "certeza")}** ${nome(NOME_CERTEZA, caso.certeza, ctx)}` : ""}`,
    `**${tr(ctx, "Origem", "Source", "Origen")}** ${nome(NOME_ORIGEM, caso.origem, ctx)}${caso.detector ? ` (${caso.detector})` : ""} · **${tr(ctx, "ação do bot", "bot action", "acción del bot")}** ${nome(NOME_ACAO, caso.acao, ctx)}`,
  ];
  if (caso.origem === "problema" && NOME_EVENTO[caso.evento]) linhas.push(`**${tr(ctx, "Por quê", "Why", "Por qué")}** ${nome(NOME_EVENTO, caso.evento, ctx)}`);
  if (caso.servidor) linhas.push(`**${tr(ctx, "Servidor", "Server", "Servidor")}** \`${caso.servidor}\``);
  if (caso.link) linhas.push(`**${tr(ctx, "Na origem", "At the source", "En el origen")}** [${tr(ctx, "abrir", "open", "abrir")}](${caso.link})`);
  if (caso.trecho) linhas.push("", ...textoDeFora(caso.trecho, { max: TRECHO_MAX }).split("\n").slice(0, 12).map((l) => `> ${l}`));
  if (caso.veredito) linhas.push("", `**${tr(ctx, "Veredito", "Verdict", "Veredicto")}** ${caso.veredito === "certo" ? tr(ctx, "✅ o bot acertou", "✅ the bot was right", "✅ el bot acertó") : tr(ctx, "❌ errou", "❌ wrong", "❌ falló")}${caso.julgadoEm ? ` · ${tr(ctx, "recebido", "received", "recibido")} ${carimbo(caso.julgadoEm, "t")}` : ""}`);
  else linhas.push("", tr(ctx, "✅ o bot acertou · ❌ errou", "✅ the bot was right · ❌ wrong", "✅ el bot acertó · ❌ falló"));
  // (2 nov 2026, P4.2) julgado: o título ganha ✔️ e a cor muda (verde = acertou, vermelho = errou)
  // (P5) a segunda análise tem cartão próprio: 🔁 no título e outra cor enquanto espera
  const segunda = caso.origem === "problema";
  const cor = caso.veredito === "certo" ? COR_CERTO : caso.veredito === "errou" ? COR_ERROU : segunda ? COR_SEGUNDA : "#9B59B6";
  const marca = segunda ? `🔁 ${tr(ctx, "Segunda análise", "Second review", "Segundo análisis")} · ` : "";
  const prefixo = caso.veredito ? "✔️ " : segunda ? "" : "🔎 ";
  return { title: `${prefixo}${marca}${caso.codigo} · ${nome(NOME_TIPO, caso.tipo, ctx)} · ${caso.categoria}`, description: linhas.join("\n"), colour: cor };
}
const COR_SEGUNDA = "#E67E22";
const COR_CERTO = "#2ECC71", COR_ERROU = "#E74C3C";
// Manda os casos escolhidos (ou os dados) para a DM do dono; devolve os códigos enviados.
export async function enviarCasos(casos, { agora = Date.now() } = {}) {
  const enviados = [];
  if (!casos.length || !cfg?.enviar) return enviados;
  const dm = await dmDoDono();
  if (!dm) { console.warn("[REVISAO] sem DM com o dono do bot (SUPER_ADMINS) — fila não enviada"); return enviados; }
  for (const c of casos) {
    let msg = null;
    try { msg = await cfg.enviar(dm, embedDoCaso(c)); }
    catch (e) { registrarErro("REVISAO:enviar", e); }
    if (!msg?.id) break;   // a DM falhou: o resto fica para depois
    db.filaAtualizar(c.codigo, { estado: c.estado === "julgado" ? c.estado : "enviado", enviadoEm: agora, dmCanalId: dm.id ?? null, dmMsgId: msg.id });
    enviados.push(c.codigo);
    for (const e of ["✅", "❌"]) {
      try { await msg.react?.(encodeURIComponent(e)); } catch (err) { registrarErro("REVISAO:react", err); break; }
    }
  }
  return enviados;
}

// ── a reação na DM ──
// true = a mensagem era um caso da fila (a reação foi tratada ou ignorada de propósito)
export async function aoReagir(msgId, userId, emoji, { canalId = null, agora = Date.now() } = {}) {
  const caso = msgId ? db.filaCasoPorDm(msgId) : null;
  if (!caso) return false;
  let e = String(emoji ?? "");
  try { e = decodeURIComponent(e); } catch { /* emoji já decodificado */ }
  e = e.replace(/️/g, "");
  if (e !== "✅" && e !== "❌") return true;
  if (!ehDono(userId)) return true;                                        // só o dono do bot
  if (canalId && caso.dmCanalId && canalId !== caso.dmCanalId) return true; // só na DM em que o caso foi
  const veredito = e === "✅" ? "certo" : "errou";
  let julgado = null;
  try { julgado = julgar(caso.codigo, veredito, { agora }); } catch (err) { registrarErro("REVISAO:julgar", err); }
  await confirmar(caso, julgado, veredito);
  return true;
}

// (2 nov 2026, P4.2) o dono quer saber, na hora, se o julgamento foi recebido:
//  • gravou → a própria mensagem do caso é editada (✔️ no título, cor verde/vermelha e
//    "Veredito … · recebido HH:MM"); com a edição feita, nada mais é enviado (R2);
//  • gravou mas a edição falhou → uma linha curta na DM confirma;
//  • não gravou → uma linha curta na DM avisa para reagir de novo.
export async function confirmar(caso, julgado, veredito) {
  const ctx = ctxDono();
  const v = veredito === "certo" ? "✅" : "❌";
  const linhaDm = async (texto, colour) => {
    try {
      const dm = await dmDoDono();
      if (dm && cfg?.enviar) await cfg.enviar(dm, { description: texto, colour });
    } catch (err) { registrarErro("REVISAO:confirmar", err); }
  };
  if (!julgado) {
    return linhaDm(tr(ctx, `⚠️ **${caso.codigo}**: não consegui registrar o ${v} — reaja de novo.`,
      `⚠️ **${caso.codigo}**: couldn't record the ${v} — react again.`,
      `⚠️ **${caso.codigo}**: no pude registrar el ${v} — reacciona de nuevo.`), "#E74C3C");
  }
  if (await marcarNaDm(caso, julgado)) return;
  return linhaDm(tr(ctx, `✔️ **${caso.codigo}** recebido: ${v}`, `✔️ **${caso.codigo}** received: ${v}`, `✔️ **${caso.codigo}** recibido: ${v}`), veredito === "certo" ? COR_CERTO : COR_ERROU);
}

// ── a rodada diária e o resumo ──
export function reter(agora = Date.now()) {
  const r = db.filaReter(agora);
  if (r.trecho || r.limpos || r.apagados) console.info(`[REVISAO] retenção: ${r.trecho} trecho(s) apagado(s), ${r.limpos} caso(s) julgado(s) sem identificação, ${r.apagados} caso(s) apagado(s)`);
  // (P5) caso julgado apagado ou vetor vencido: o arquivo de treino muda (só regrava se mudou)
  if (r.apagados || r.vetores) treino.pedirReescrita();
  return r;
}
// (31 out 2026, P3a, revisão) A DM do dono também perde o trecho e o link: todo caso que já
// perdeu os dois (pelo prazo de 7 dias ou pelo `&privacidade apagar`) e ainda aponta para a
// mensagem na DM tem a mensagem editada para uma linha curta, sem trecho nem link nem
// servidor; depois os IDs da mensagem saem do banco. Falhou (a mensagem sumiu etc.): os IDs
// saem mesmo assim, e o log diz só o código do caso. A reação numa mensagem que já não está
// no banco simplesmente não casa com caso nenhum.
// A mensagem do caso na DM passa a mostrar o veredito (✔️, cor e "recebido HH:MM"). true = editou.
export async function marcarNaDm(caso, julgado) {
  if (!julgado || typeof cfg?.editar !== "function" || !caso?.dmMsgId) return false;
  const ctx = ctxDono();
  const emb = julgado.trecho || julgado.link || julgado.servidor ? embedDoCaso(julgado, ctx)
    : { ...embedCurto(julgado, ctx), colour: julgado.veredito === "certo" ? COR_CERTO : COR_ERROU };
  try { await cfg.editar(caso.dmCanalId, caso.dmMsgId, emb); return true; }
  catch (err) {
    console.warn(`[REVISAO] a DM do caso ${caso.codigo} não foi editada (${String(err?.type ?? err?.name ?? "erro").slice(0, 40)})`);
    return false;
  }
}
export function embedCurto(caso, ctx = ctxDono()) {
  const v = caso.veredito === "certo" ? "✅" : caso.veredito === "errou" ? "❌" : tr(ctx, "sem resposta", "no answer", "sin respuesta");
  return { description: `🔒 ${caso.origem === "problema" ? "🔁 " : ""}${caso.codigo} · ${caso.categoria} · ${v} — ${tr(ctx, "trecho apagado", "excerpt deleted", "fragmento borrado")}`, colour: "#9B59B6" };
}
const semMarcas = (x) => (typeof x === "string" ? x.replace(/[\u2063\u2064]/g, "") : x);
function editorPadrao(client) {
  if (!client) return null;
  return async (canalId, msgId, emb) => {
    const payload = { embeds: [{ ...(emb.title ? { title: semMarcas(emb.title) } : {}), description: semMarcas(emb.description), colour: emb.colour }] };
    const m = client.messages?.get?.(msgId);
    if (typeof m?.edit === "function") return m.edit(payload);
    if (typeof client.api?.patch !== "function") throw new Error("sem como editar a mensagem");
    return client.api.patch(`/channels/${encodeURIComponent(canalId)}/messages/${encodeURIComponent(msgId)}`, payload);
  };
}
// (revisão staff) `&caso <código>` reenvia o caso: a mensagem antiga na DM vira a versão curta antes
// (senão ela ficaria com o trecho e o link, já sem ID no banco para a retenção editar depois).
export async function encurtarDmAntiga(caso, { editar = cfg?.editar ?? null } = {}) {
  if (!caso?.dmMsgId || typeof editar !== "function") return false;
  try { await editar(caso.dmCanalId, caso.dmMsgId, embedCurto(caso)); return true; }
  catch (e) { console.warn(`[REVISAO] a DM antiga do caso ${caso.codigo} não foi editada (${String(e?.type ?? e?.name ?? "erro").slice(0, 40)})`); return false; }
}
export async function limparDms({ agora = Date.now(), editar = cfg?.editar ?? null } = {}) {
  if (typeof editar !== "function") return { editadas: 0, falhas: 0 };   // sem cliente: fica para a próxima rodada
  let editadas = 0, falhas = 0;
  for (const c of db.filaDmsParaLimpar(agora - db.FILA_DIAS_TRECHO * DIA)) {
    try {
      if (!c.dmCanalId) throw new Error("sem canal");
      await editar(c.dmCanalId, c.dmMsgId, embedCurto(c));
      editadas++;
    } catch (e) {
      falhas++;
      console.warn(`[REVISAO] a DM do caso ${c.codigo} não foi editada (${String(e?.type ?? e?.name ?? "erro").slice(0, 40)}) — os IDs da mensagem saem mesmo assim`);
    }
    db.filaAtualizar(c.codigo, { dmCanalId: null, dmMsgId: null, dmLimpar: null });
  }
  if (editadas || falhas) console.info(`[REVISAO] retenção: ${editadas} mensagem(ns) da DM editada(s) sem o trecho${falhas ? `, ${falhas} não editada(s)` : ""}`);
  return { editadas, falhas };
}
// O acerto medido por categoria (últimos 30 dias de casos julgados pelo dono)
export function acertoPorCategoria(agora = Date.now()) {
  const m = new Map();
  for (const c of db.filaJulgados({ desde: agora - 30 * DIA })) {
    if (c.origem === "problema") continue;   // (P5) o acerto medido é o da amostra aleatória
    const x = m.get(c.categoria) ?? { categoria: c.categoria, julgados: 0, certos: 0 };
    x.julgados++; if (c.veredito === "certo") x.certos++;
    m.set(c.categoria, x);
  }
  const lim = new Map(db.filaLimiares().map((l) => [l.categoria, l]));
  return [...m.values()].sort((a, b) => a.categoria.localeCompare(b.categoria)).map((x) => ({
    ...x, acerto: x.certos / x.julgados, limiar: lim.get(x.categoria)?.casos >= MIN_JULGADOS ? lim.get(x.categoria).limiar : null,
    precisaoAlta: lim.get(x.categoria)?.precisao ?? null,
  }));
}
// (P7b) A amostra está viva? Quantos casos ENTRARAM hoje (dia UTC) por fonte e quantos foram enviados ao
// dono. Só números: nenhum servidor, nenhuma pessoa. `candidatos`: quantos passaram pelo sorteio da fração
// (decisões + não punidas), entrando ou não — com a amostra ligada e este número em zero, nenhum detector
// está chamando a fila.
export function diagnosticoDoDia(agora = Date.now()) {
  const hoje = inicioDoDia(agora), k = contadorDoDia(hoje);
  const entraram = Object.fromEntries(FONTES.map((f) => [f, k.fontes[f] ?? 0]));
  return { ligada: !!cfg, entraram, total: FONTES.reduce((t, f) => t + entraram[f], 0), candidatos: k.vistos.total[0] + k.vistos.total[1],
    enviados: db.filaEnviadosDesde(hoje), teto: porDia() };
}
const NOME_FONTE = { perfil: ["perfil", "profile", "perfil"], mensagem: ["mensagem", "message", "mensaje"], tema: ["tema", "topic", "tema"], imagem: ["imagem", "image", "imagen"] };
export function linhaDeDiagnostico(ctx = ctxDono(), agora = Date.now()) {
  const d = diagnosticoDoDia(agora);
  if (!d.ligada) return tr(ctx, "🔎 Amostra do dono: **desligada**", "🔎 Owner's sample: **off**", "🔎 Muestra del dueño: **apagada**");
  const fontes = FONTES.map((f) => `${nome(NOME_FONTE, f, ctx)} ${d.entraram[f]}`).join(" · ");
  return tr(ctx, `🔎 Amostra hoje: entraram **${d.total}** (${fontes}) · enviados **${d.enviados}**/${d.teto}`,
    `🔎 Sample today: **${d.total}** in (${fontes}) · sent **${d.enviados}**/${d.teto}`,
    `🔎 Muestra hoy: entraron **${d.total}** (${fontes}) · enviados **${d.enviados}**/${d.teto}`);
}
export function resumoDoDia({ agora = Date.now(), mudancas = [], ctx = ctxDono() } = {}) {
  const ultima = Number(db.filaEstado("ultimaRodada") ?? 0) || inicioDoDia(agora) - DIA;
  const julgadosDesde = db.filaJulgados({ desde: ultima }).length;
  const pendentes = db.filaContar(["enviado"], agora - db.FILA_DIAS_PENDENTE * DIA);
  const pct = (x) => (x === null || x === undefined ? "—" : `${Math.round(x * 100)}%`);
  const linhas = [
    `${tr(ctx, "Julgados", "Judged", "Juzgados")} **${julgadosDesde}** · ${tr(ctx, "esperando", "waiting", "esperando")} **${pendentes}**`,
    linhaDeDiagnostico(ctx, agora),   // (P7b) a amostra está viva? entraram hoje, por fonte, e enviados
  ];
  const cats = acertoPorCategoria(agora);
  if (cats.length) {
    linhas.push("", `**${tr(ctx, "Acerto (30 dias)", "Accuracy (30 days)", "Acierto (30 días)")}**`);
    for (const c of cats) linhas.push(`\`${c.categoria}\` ${pct(c.acerto)} (${c.certos}/${c.julgados}) · ${tr(ctx, "faixa alta", "high band", "franja alta")} ${pct(c.precisaoAlta)} · ${tr(ctx, "limiar", "threshold", "umbral")} ${c.limiar === null ? tr(ctx, "padrão", "default", "predeterminado") : num(c.limiar)}`);
  }
  for (const m of mudancas) linhas.push(`↕ \`${m.categoria}\` ${num(m.de)} → ${num(m.para)}`);
  return { title: tr(ctx, "📋 Fila de revisão", "📋 Review queue", "📋 Cola de revisión"), description: linhas.join("\n"), colour: "#5865F2", julgadosDesde, pendentes };
}
export async function rodadaDiaria({ agora = Date.now() } = {}) {
  reter(agora);
  try { await limparDms({ agora }); reter(agora); }   // a DM sem o trecho; o que esperava a edição pode sair
  catch (e) { registrarErro("REVISAO:dm-limpar", e); }
  const mudancas = recalcularLimiares(agora);
  const resumo = resumoDoDia({ agora, mudancas });
  const casos = escolherDoDia({ agora });
  if (cfg?.enviar && (resumo.julgadosDesde || resumo.pendentes || casos.length || mudancas.length || escolherProblemas({ agora }).length)) {
    const dm = await dmDoDono();
    if (dm) {
      try { await cfg.enviar(dm, { title: resumo.title, description: resumo.description, colour: resumo.colour }); }
      catch (e) { registrarErro("REVISAO:resumo", e); }
    }
  }
  const enviados = await enviarCasos(casos, { agora });
  enviados.push(...await enviarCasos(escolherProblemas({ agora }), { agora }));   // (P5) a segunda análise, à parte
  const descartados = db.filaDescartarNaoEscolhidos(agora);
  db.filaDefinirEstado("ultimaRodada", agora);
  return { enviados, descartados, mudancas };
}
// Para o `&caso` sem DM ou sem caso novo: quantos esperam e quantos já foram hoje
// (P5) e a segunda análise: enviados hoje e o teto dela
export function situacao(agora = Date.now()) {
  return { esperando: db.filaContar(["enviado"], agora - db.FILA_DIAS_PENDENTE * DIA), hoje: db.filaEnviadosDesde(inicioDoDia(agora)), teto: porDia(),
    problemasHoje: db.filaEnviadosDesde(inicioDoDia(agora), { problema: true }), tetoProblemas: problemasPorDia() };
}
// `&caso` sozinho: os próximos da fila agora (até completar o teto do dia) e, à parte, a segunda análise
export async function enviarAgora({ agora = Date.now() } = {}) {
  const enviados = await enviarCasos(escolherDoDia({ agora }), { agora });
  return [...enviados, ...await enviarCasos(escolherProblemas({ agora }), { agora })];
}

// ── o timer: um só, ligado só quando há o que fazer ──
export function proximaRodada(agora, ultima = 0, hora = horaDaRodada()) {
  const hoje = inicioDoDia(agora) + hora * 3600e3;
  if (agora < hoje) return ultima >= hoje - DIA ? hoje : agora + 60e3;   // a de ontem não rodou: logo
  if (ultima < hoje) return agora + 60e3;                                   // a de hoje passou sem rodar (bot desligado)
  return hoje + DIA;
}
// Há o que fazer na rodada: caso ainda com identificação (amostra, enviado sem resposta,
// julgado há menos de 7 dias — a retenção precisa passar), mensagem da DM ainda por editar ou
// veredito novo do dono para o resumo.
export function temTrabalho() {
  if (db.filaTemVivos()) return true;
  const ultima = Number(db.filaEstado("ultimaRodada") ?? 0);
  return db.filaJulgados({ desde: ultima + 1, limite: 1 }).length > 0;
}
export function armar(agora = Date.now()) {
  if (!cfg || cfg.semTimer || timer) return false;
  let quando;
  try {
    if (!temTrabalho()) return false;
    quando = proximaRodada(agora, Number(db.filaEstado("ultimaRodada") ?? 0));
  } catch (e) { registrarErro("REVISAO:armar", e); return false; }
  timer = setTimeout(async () => {
    timer = null;
    try { await rodadaDiaria(); } catch (e) { registrarErro("REVISAO:rodada", e); }
    armar();
  }, Math.max(1000, quando - agora));
  timer.unref?.();
  return true;
}
export const timerLigado = () => !!timer;

// ── o export (`&caso exportar`): sem nome, sem ID de pessoa nem de servidor; imagem só como hash ──
export function exportar(agora = Date.now()) {
  const casos = db.filaJulgados({ limite: 100000 }).map((c) => ({
    tipo: c.tipo, categoria: c.categoria, origem: c.origem, certeza: c.certeza, nota: c.nota, acao: c.acao,
    veredito: c.veredito, violacao: !!c.violacao, hash: c.hash, impressao: c.impressao,
    dia: new Date(c.julgadoEm ?? c.criadoEm).toISOString().slice(0, 10),
  }));
  return { versao: 1, geradoEm: new Date(agora).toISOString().slice(0, 10), limiares: db.filaLimiares().map((l) => ({ categoria: l.categoria, limiar: l.limiar, casos: l.casos, precisao: l.precisao })), casos };
}

// testes
export function _zerar() { limiaresCache.clear(); padroes.clear(); sortear = aleatorio.fracao; desligar(); }
// Só para testes: a fila ligada (grava casos), sem cliente e sem o timer da rodada.
// Só os testes: troca o envio à DM do dono (fn) e devolve o que havia; passar o devolvido restaura.
export function _trocarEnvioParaTestes(fn) {
  const antes = { enviar: cfg?.enviar ?? null, dm: dmDeTeste };
  if (typeof fn === "function") { if (cfg) cfg.enviar = fn; dmDeTeste = { id: "DM-TESTE" }; }
  else { if (cfg) cfg.enviar = fn?.enviar ?? null; dmDeTeste = fn?.dm ?? null; }
  return antes;
}
export function _ligarParaTestes({ editar = null } = {}) { desligar(); cfg = { client: null, enviar: null, editar, semTimer: true }; }
// Só para testes: o sorteio da amostra (inclusive o da certeza alta dentro do `registrarCaso`).
export function _trocarSorteio(fn) { const antes = sortear; sortear = typeof fn === "function" ? fn : aleatorio.fracao; return antes; }

// contadores.js — o que o dono do bot vê da moderação: só NÚMEROS (P8, 24 nov 2026).
//
// A amostra diária do dono e a segunda análise saíram (notificação do Stoat de 24 nov 2026): nenhum
// conteúdo de usuário vai ao dono do bot. No lugar delas fica só isto — contagens por dia (UTC),
// servidor, detector e desfecho:
//   punidas     o automod puniu sozinho            alertadas   um alerta foi à staff do servidor
//   desfeitas   a staff desfez uma punição automática (&unban, &untimeout, liberar)
//   certo/errou o ✅/❌ da staff num alerta de caso duvidoso
// Nada de texto, trecho, link, nem ID de pessoa, mensagem ou canal: os valores possíveis de detector e
// de desfecho são FIXOS no código (o que vier fora deles não é contado) e a linha guarda só o dia, o
// servidor e um número. Tabela própria (`contadores_moderacao`, db.js), DIAS (30) dias de retenção
// (limpeza no ciclo de 6 h e na subida: retencao.limparVencidos) e sai com os dados do servidor 30 dias
// depois de a Judy sair dele. Quem lê: `&servidores` e o relatório por hora (DM do dono).
//
// Para contar a "desfeita", a Judy lembra QUAL detector puniu por último cada pessoa em cada servidor:
// só na memória do processo (reiniciou, esquece), com teto e validade, sem conteúdo nenhum — o
// servidor, a pessoa e o nome do detector. Uma punição manual da staff depois apaga a lembrança (o que
// ela desfizer depois é dela), e o `&privacidade apagar` tira a pessoa.

import * as db from "./db.js";
import { registrarErro } from "./erros.js";

export const DETECTORES = Object.freeze(["sentinela", "odio", "regra", "ruido", "tema", "perfil", "imagem"]);
export const EVENTOS = Object.freeze(["punidas", "alertadas", "desfeitas", "certo", "errou"]);
export const DIAS = db.CONTADORES_DIAS;
const DIA = 86400e3;
const ID = /^[0-9A-Za-z]{1,40}$/;
export const diaDe = (agora = Date.now()) => new Date(agora).toISOString().slice(0, 10);

// Conta um desfecho. Servidor, detector ou desfecho fora do previsto → nada (false). Erro nunca muda a moderação.
export function contar(serverId, detector, evento, agora = Date.now()) {
  try {
    if (!ID.test(String(serverId ?? "")) || !DETECTORES.includes(detector) || !EVENTOS.includes(evento)) return false;
    db.contadorSomar(diaDe(agora), String(serverId), detector, evento);
    return true;
  } catch (e) { registrarErro("CONTADORES", e); return false; }
}

// ── a última punição AUTOMÁTICA de cada pessoa (só para contar a "desfeita") ──
export const MAX_LEMBRADAS = 200;
export const VALIDADE_MS = 7 * DIA;
const lembradas = new Map();   // `${serverId}:${userId}` → { detector, quando }
const chave = (serverId, userId) => `${String(serverId).toUpperCase()}:${String(userId).toUpperCase()}`;
export function lembrarAutomatica(serverId, userId, detector, agora = Date.now()) {
  if (!serverId || !userId || !DETECTORES.includes(detector)) return false;
  const k = chave(serverId, userId);
  lembradas.delete(k);
  lembradas.set(k, { detector, quando: agora });
  while (lembradas.size > MAX_LEMBRADAS) lembradas.delete(lembradas.keys().next().value);
  return true;
}
// A staff puniu à mão depois: o que ela desfizer é dela, não do automod
export function esquecerAutomatica(serverId, userId) {
  if (serverId && userId) lembradas.delete(chave(serverId, userId));
}
// A staff desfez (unban, untimeout, liberar): se a última punição dessa pessoa ali foi automática, conta
// uma "desfeita" para aquele detector. Nada muda no que a staff fez. Devolve o detector ou null.
export function desfeita(serverId, userId, agora = Date.now()) {
  if (!serverId || !userId) return null;
  const k = chave(serverId, userId), l = lembradas.get(k);
  lembradas.delete(k);   // um desfazer, uma contagem
  if (!l || agora - l.quando > VALIDADE_MS) return null;
  return contar(serverId, l.detector, "desfeitas", agora) ? l.detector : null;
}
// `&privacidade apagar`: a pessoa sai da memória (de todos os servidores)
export function esquecerPessoa(userId) {
  const sufixo = `:${String(userId ?? "").toUpperCase()}`;
  let n = 0;
  if (sufixo.length > 1) for (const k of [...lembradas.keys()]) if (k.endsWith(sufixo)) { lembradas.delete(k); n++; }
  return n;
}

// ── a leitura ──
const zero = () => Object.fromEntries(EVENTOS.map((e) => [e, 0]));
// As contagens de um dia: { total: {punidas…}, porDetector: Map(detector → {…}), porServidor: Map(serverId → {…}) }
export function doDia(dia = diaDe()) {
  const r = { total: zero(), porDetector: new Map(), porServidor: new Map() };
  for (const l of db.contadoresDoDia(dia)) {
    if (!DETECTORES.includes(l.detector) || !EVENTOS.includes(l.evento)) continue;
    r.total[l.evento] += l.n;
    if (!r.porDetector.has(l.detector)) r.porDetector.set(l.detector, zero());
    r.porDetector.get(l.detector)[l.evento] += l.n;
    if (!r.porServidor.has(l.serverId)) r.porServidor.set(l.serverId, zero());
    r.porServidor.get(l.serverId)[l.evento] += l.n;
  }
  return r;
}
const NOME_DETECTOR = {
  sentinela: ["sentinela", "sentinel", "centinela"], odio: ["anti-ódio", "anti-hate", "anti-odio"], regra: ["regra fixa", "fixed rule", "regla fija"],
  ruido: ["ruído", "noise", "ruido"], tema: ["temas", "topics", "temas"], perfil: ["perfil", "profile", "perfil"], imagem: ["imagem", "image", "imagen"],
};
const NOME_EVENTO = { punidas: ["punidas", "punished", "castigadas"], alertadas: ["alertadas", "alerted", "alertadas"], desfeitas: ["desfeitas", "undone", "deshechas"] };
const idx = (idioma) => (idioma === "pt" ? 0 : idioma === "es" ? 2 : 1);
// "punidas 3 · alertadas 2 · desfeitas 1 · ✅ 4 · ❌ 1" — só números
export function descrever(c, idioma = "en") {
  const i = idx(idioma);
  return `${NOME_EVENTO.punidas[i]} **${c.punidas}** · ${NOME_EVENTO.alertadas[i]} **${c.alertadas}** · ${NOME_EVENTO.desfeitas[i]} **${c.desfeitas}** · ✅ **${c.certo}** · ❌ **${c.errou}**`;
}
export const nomeDoDetector = (d, idioma = "en") => NOME_DETECTOR[d]?.[idx(idioma)] ?? "—";
const vazio = (c) => EVENTOS.every((e) => !c[e]);
// O bloco do `&servidores`: hoje e ontem (UTC), o total e uma linha por detector que teve algo; e hoje por
// servidor — `nomeDe(serverId)` devolve como o servidor aparece no painel (nome, pseudônimo) ou null
// (não aderiu: entra só na soma dos "outros").
export function linhasDoPainel(idioma = "en", { agora = Date.now(), nomeDe = () => null } = {}) {
  const i = idx(idioma);
  const hoje = doDia(diaDe(agora)), ontem = doDia(diaDe(agora - DIA));
  const linhas = [`**🛡️ ${["Moderação (só números)", "Moderation (numbers only)", "Moderación (solo números)"][i]}**`,
    `${["hoje", "today", "hoy"][i]}: ${descrever(hoje.total, idioma)}`, `${["ontem", "yesterday", "ayer"][i]}: ${descrever(ontem.total, idioma)}`];
  for (const d of DETECTORES) { const c = hoje.porDetector.get(d); if (c && !vazio(c)) linhas.push(`• ${nomeDoDetector(d, idioma)}: ${descrever(c, idioma)}`); }
  const outros = zero(); let nOutros = 0;
  for (const [sid, c] of hoje.porServidor) {
    const nome = nomeDe(sid);
    if (nome) linhas.push(`• ${nome}: ${descrever(c, idioma)}`);
    else { nOutros++; for (const e of EVENTOS) outros[e] += c[e]; }
  }
  if (nOutros) linhas.push(`• ${[`${nOutros} servidor(es) que não aderiram`, `${nOutros} server(s) that didn't opt in`, `${nOutros} servidor(es) que no se adhirieron`][i]}: ${descrever(outros, idioma)}`);
  return linhas;
}
// A linha do relatório por hora: a soma de hoje (UTC), de todos os servidores. null = nada contado hoje.
export function linhaDoDia(idioma = "en", agora = Date.now()) {
  const t = doDia(diaDe(agora)).total;
  return vazio(t) ? null : `🛡️ **${["Moderação hoje", "Moderation today", "Moderación hoy"][idx(idioma)]}:** ${descrever(t, idioma)}`;
}
export const limpar = (agora = Date.now()) => db.contadoresLimpar(diaDe(agora - DIAS * DIA));

// Só para testes
export function _zerar() { lembradas.clear(); }


process.env.LIVEKIT_LOG_LEVEL = process.env.LIVEKIT_LOG_LEVEL
  || (process.env.VOZ_DEBUG === "1" ? "debug" : "warn");

{
  const original = console.log;
  const RUIDO = /^(Ffmpeg process started:|ffmpeg finished)/;
  console.log = (...a) => {
    if (process.env.VOZ_DEBUG !== "1" && typeof a[0] === "string" && RUIDO.test(a[0])) return;
    original(...a);
  };
}

import { createRequire } from "node:module";
import fs from "node:fs";
import * as tts from "./tts.js";

const require = createRequire(import.meta.url);
const DEBUG = process.env.VOZ_DEBUG === "1";
const dbg = (...a) => { if (DEBUG) console.log(new Date().toISOString(), "[VOZ][debug]", ...a); };
const log = (...a) => console.log(new Date().toISOString(), "[VOZ]", ...a);

const TOKEN = process.env.BOT_TOKEN || "";
// (2 nov 2026, P4.1) erro com texto escrito AQUI (motivo fixo, sem dado de fora): pode voltar a
// quem pediu. Qualquer outra exceção (da lib, da rede) vira um motivo fixo no `explicar` e o
// texto cru fica só no log.
const erroProprio = (texto) => Object.assign(new Error(texto), { publico: true });
const ALREADY_CONNECTED = "AlreadyConnected: o Stoat me registra como já estando nesta call";
const ESPERA_JOIN_MS = Number(process.env.VOZ_JOIN_TIMEOUT_MS || 25_000);
const ENTRAR_MAX_MS = Number(process.env.VOZ_ENTRAR_TIMEOUT_MS || 20_000);

let Revoice = null, MediaPlayer = null, revoice = null, erroCarga = null;
const conexoes = new Map();   // canalVoz → { connection, serverId, entrouEm, falas, fila:[], ocupado }

// VÁRIAS CALLS AO MESMO TEMPO (13 out 2026). Antes, entrar numa call saía de
// TODAS as outras ("já estou em X — saindo antes de entrar em Y"): com o bot
// em vários servidores, chamar no servidor A a tirava da call do B, e vice-
// versa. O Stoat deixa bot ficar em quantas calls quiser (stoatchat,
// crates/core/database/src/voice/mod.rs: `raise_if_in_voice` só recusa a
// MESMA call para bots) e o revoice.js guarda uma conexão por canal. A regra
// agora: UMA call por SERVIDOR — entrar noutra call do mesmo servidor troca
// de call; calls de outros servidores ficam como estão. E a limpeza de
// registro preso (PATCH remove VoiceChannel) só mexe no servidor da call em
// questão — antes ia em todos os servidores conhecidos e derrubava as outras.
const servidorDoCanal = new Map();   // canalVoz → serverId (lembrado do &entrar)

// Ganchos que o motor de música registra: `antes` abaixa a música quando o
// TTS vai falar (ducking) e `depois` restaura — o voz.js só avisa os momentos.
export const ganchosDeFala = { antes: null, depois: null };

// Quem precisa saber que o bot SAIU de uma call (13 out 2026): a música de
// lá tem de morrer junto. Antes, trocar de call no mesmo servidor tirava a
// o bot da call velha mas deixava a música dela viva — quando a faixa acabava
// (ou o yt-dlp caía), o "próxima da fila" pedia um player na call velha, o
// criarPlayerExtra ENTRAVA de novo lá e, pela regra de uma call por servidor,
// saía da call nova: "ela volta para a call de antes depois de uns 10 min,
// mesmo sem ninguém lá".
export const ganchosDeSaida = new Set();   // (canalVoz) => void

// Pendura um MediaPlayer EXTRA (ex.: música) na conexão existente do canal —
// LiveKit é multi-trilha, então TTS e música coexistem na mesma call.
export async function criarPlayerExtra(canalVoz, nome) {
  if (!conexoes.has(canalVoz)) {
    const r = await entrar(canalVoz);
    if (!r?.ok) throw erroProprio(r?.erro || "não consegui entrar na call");
  }
  const c = conexoes.get(canalVoz);
  c.extras ??= {};
  if (!c.extras[nome]) {
    const media = new MediaPlayer();
    await c.connection.play(media);
    await esperarPublicacao(c.connection, media);
    c.extras[nome] = media;
    log(`faixa extra "${nome}" publicada em ${canalVoz}`);
  }
  return c.extras[nome];
}

export function playerExtraDe(canalVoz, nome) {
  return conexoes.get(canalVoz)?.extras?.[nome] ?? null;
}

export function canaisConectados() {
  return [...conexoes.keys()];
}

const entrando = new Map();   // canalVoz → Promise<{ ok, … }>
const jaTentouDestravar = new Set();

function comLimite(promessa, ms, ondeParou, aoChegarTarde = null) {
  let t, estourou = false;
  const p = Promise.resolve(promessa);
  if (aoChegarTarde) {
    p.then((v) => { if (estourou) aoChegarTarde(v); },
           () => { /* falhou tarde: nada a limpar */ });
  }
  return Promise.race([
    p.finally(() => clearTimeout(t)),
    new Promise((_, rej) => {
      t = setTimeout(() => { estourou = true; rej(erroProprio(ondeParou)); }, ms);
    }),
  ]);
}

// Uma chamada à API do Stoat. Era o MESMO bloco repetido três vezes neste
// arquivo (com timeouts e assinaturas diferentes) e o endereço relido em cinco
// lugares. NUNCA lança: devolve o passo pronto para entrar no relatório de
// diagnóstico, que é o que todos os chamadores queriam.
const API = (process.env.STOAT_API || "https://api.stoat.chat").replace(/\/$/, "");

async function bater(metodo, rota, corpo = null, ms = 8000) {
  const t = Date.now();
  try {
    const r = await comLimite(fetch(`${API}${rota}`, {
      method: metodo,
      headers: { "X-Bot-Token": TOKEN, ...(corpo ? { "Content-Type": "application/json" } : {}) },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    }), ms, `${ms / 1000}s sem resposta de ${rota}`);
    const txt = await r.text().catch(() => "");
    let json = null;
    try { json = JSON.parse(txt); } catch {}
    return {
      metodo, rota, ok: r.ok, status: r.status, ms: Date.now() - t,
      corpo: txt.slice(0, 160), texto: txt, json,
      ehHtml: /^\s*<(!doctype|html)/i.test(txt),
    };
  } catch (e) {
    // (2 nov 2026, P4.1) antes: o texto cru da exceção ia no relatório; agora: motivo fixo, detalhe no log
    if (!e?.publico) log(`${metodo} ${rota} falhou: ${e?.message ?? e}`);
    return { metodo, rota, ok: false, ms: Date.now() - t, erro: explicar(e) ?? "a chamada falhou (o detalhe está no log do serviço de voz)" };
  }
}

// Derruba uma conexão de qualquer jeito que a lib permitir.
async function derrubar(connection) {
  try { connection?.leave?.(); } catch {}
  try { await connection?.room?.disconnect?.(); } catch {}
}

export async function iniciar() {
  if (typeof globalThis.navigator !== "undefined") {
    erroCarga = "rode o serviço com --no-experimental-global-navigator (Node 21.1+); sem a flag o join falha com \"device not supported\"";
    log(`ERRO: ${erroCarga}`);
    return { ok: false, erro: erroCarga };
  }
  if (!TOKEN) {
    // (23 dez 2026) antes: o nome da variável e do arquivo ia para quem pedia (o `&tts` mostra o
    // erro no chat); agora: frase curta, e o que falta fica no log
    erroCarga = "o serviço de voz está sem o token do bot (o detalhe está no log do serviço de voz)";
    log("ERRO: falta BOT_TOKEN no .env do voz-servico");
    return { ok: false, erro: erroCarga };
  }
  try {
    // Direto no caminho do LiveKit. O `index.js` do revoice.js também carrega o
    // caminho "Legacy" (msc-node → werift), que o bot nunca usa e que trazia
    // `ip` e `elliptic` — duas vulnerabilidades sem correção publicada.
    Revoice = require("revoice.js/src/Revoice.js");
    ({ MediaPlayer } = require("revoice.js/src/Media.js"));
    // (23 dez 2026) antes: a revoice.js falava sempre com a API oficial, mesmo com STOAT_API apontando
    // para outra instância — o pedido de entrar na call ia para o servidor errado (401) e a entrada
    // esperava o tempo-limite inteiro. Agora, com STOAT_API definida, ela usa a mesma API do resto.
    revoice = new Revoice(TOKEN, process.env.STOAT_API ? { baseURL: API } : {});
    erroCarga = null;
    return { ok: true };
  } catch (e) {
    // (2 nov 2026, P4.1) antes: a mensagem da exceção ia junto para quem pedia; agora: só no log
    erroCarga = "revoice.js não carregou (o detalhe está no log do serviço de voz)";
    log(`ERRO: revoice.js não carregou: ${e?.message ?? e}`);
    return { ok: false, erro: erroCarga };
  }
}

function jaConectado(connection) {
  try {
    const room = connection?.room;
    if (!room) return false;
    const v = room.isConnected;
    return typeof v === "function" ? !!v.call(room) : !!v;
  } catch { return false; }
}

// Traduz o erro da API do Stoat em algo que aponta a solução.
function explicar(e) {
  const st = e?.response?.status;
  const msg = e?.response?.data?.type ?? e?.message ?? String(e);
  if (st === 401) return "token do bot inválido ou expirado (401)";
  if (st === 403) return "o bot não tem permissão nesse canal (403) — precisa de Connect e Speak";
  if (st === 404) return "canal não encontrado (404) — confira o ID e se o bot está no servidor";
  if (st === 400) return "o Stoat recusou (400) — o ID pode ser de um canal de TEXTO, não de voz";
  if (/device not supported/i.test(msg)) return "falta a flag --no-experimental-global-navigator no Node";
  // (2 nov 2026, P4.1, CodeQL "stack trace exposure") antes: o texto cru da exceção (com host/IP)
  // ia na resposta; agora: só os motivos fixos acima, ou null — quem chama loga o detalhe
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED/i.test(msg)) return "sem acesso de rede à API do Stoat";
  if (e?.publico) return e.message;
  if (/AlreadyConnected/i.test(msg)) return ALREADY_CONNECTED;   // o bot reconhece pelo nome e faz o resgate
  return null;
}
const FALHA_INESPERADA = "falha inesperada ao entrar na call (o detalhe está no log do serviço de voz)";

export async function entrar(canalVoz, serverId = null, servidores = null, credenciais = null) {
  if (serverId) servidorDoCanal.set(canalVoz, serverId);
  serverId = serverId ?? servidorDoCanal.get(canalVoz) ?? null;
  if (Array.isArray(servidores) && servidores.length) servidoresConhecidos = servidores;
  if (erroCarga) return { ok: false, erro: erroCarga };
  if (conexoes.has(canalVoz)) return { ok: true, jaEstava: true, canalVoz };

  const emVoo = entrando.get(canalVoz);
  if (emVoo) { dbg(`entrada em ${canalVoz} já em andamento — aguardando a mesma`); return emVoo; }

  const tarefa = entrarDeFato(canalVoz, serverId, credenciais).finally(() => entrando.delete(canalVoz));
  entrando.set(canalVoz, tarefa);
  return tarefa;
}

export async function entrarComToken(canalVoz, { token, node = null, url = null, serverId = null } = {}) {
  if (!token) return { ok: false, erro: "falta o token" };
  const destino = url || await urlDoNode(node);
  if (!destino) return { ok: false, erro: `não sei a URL do node ${node ?? "(nenhum)"} — a API não o anunciou em features.livekit.nodes` };
  return entrar(canalVoz, serverId, null, { token, url: destino, node });
}

async function entrarDeFato(canalVoz, serverId = null, credenciais = null) {
  const t0 = Date.now();
  const marcos = [];
  const marco = (nome) => { marcos.push({ nome, ms: Date.now() - t0 }); dbg(`  ⏱ ${nome} em ${Date.now() - t0}ms`); };
  ultimosMarcos = marcos;
  try {
    dbg(`entrando em ${canalVoz}…`);
    marco("inicio");

    // uma call por servidor: a outra call DESTE servidor sai; as dos outros ficam
    const doMesmoServidor = serverId ? [...conexoes.entries()].filter(([id, c]) => id !== canalVoz && c.serverId === serverId).map(([id]) => id) : [];
    for (const id of doMesmoServidor) {
      log(`já estou em ${id} neste servidor (${serverId}) — trocando para ${canalVoz}; as calls dos outros servidores continuam`);
      await sair(id);
      marco("saiu-da-call-anterior-do-servidor");
    }

    // registro preso de uma sessão anterior: limpa SÓ neste servidor e só se
    // eu não estou em nenhuma call dele
    const nesteServidor = serverId && [...conexoes.values()].some((c) => c.serverId === serverId);
    if (!credenciais && serverId && !nesteServidor) {
      const previa = await forcarSaida(canalVoz, serverId, []).catch(() => null);
      marco(previa?.ok ? "residuo-limpo" : "sem-residuo");
    }
    const abriu = credenciais ? null : await abrirSalaSePreciso(canalVoz);
    if (abriu?.node) marco(`sala-aberta(${abriu.node})`);
    if (abriu?.recusa === "AlreadyConnected") {
      marco("sala-recusou(AlreadyConnected)");
      throw erroProprio(ALREADY_CONNECTED);
    }

    marco(credenciais ? `chamando-revoice.join(token-do-mover:${credenciais.node ?? "?"})` : "chamando-revoice.join");
    const connection = await comLimite(
      credenciais ? joinComCredenciais(canalVoz, credenciais) : revoice.join(canalVoz),
      ENTRAR_MAX_MS,
      `${ENTRAR_MAX_MS / 1000}s sem resposta ao pedido de entrar na call (etapa: join)`,
      (tardia) => {
        marco("join-chegou-tarde");
        // Chegou depois de eu desistir: fecha, senão vira sala fantasma.
        log(`entrada em ${canalVoz} chegou TARDE — derrubando a conexão órfã`);
        derrubar(tardia);
      },
    );

    marco("join-retornou");

    await new Promise((res, rej) => {
      const t = setTimeout(
        () => rej(erroProprio(`${ESPERA_JOIN_MS / 1000}s sem a sala confirmar a entrada (etapa: sala)`)),
        ESPERA_JOIN_MS
      );
      try {
        if (jaConectado(connection)) { clearTimeout(t); return res(); }
      } catch { /* segue esperando o evento */ }
      connection.once("join", () => { clearTimeout(t); res(); });
      connection.once("error", (e) => { clearTimeout(t); rej(e); });
    });

    marco("sala-confirmada");

    const media = new MediaPlayer();
    await connection.play(media);
    await esperarPublicacao(connection, media);

    marco("faixa-publicada");
    conexoes.set(canalVoz, {
      connection, media, serverId: serverId ?? null, entrouEm: Date.now(), falas: 0, fila: [], ocupado: false,
    });
    log(`entrou na call ${canalVoz} (faixa de áudio publicada)`);
    return { ok: true, canalVoz };
  } catch (e) {
    const erro = explicar(e) ?? FALHA_INESPERADA;
    log(`falha ao entrar em ${canalVoz}: ${erro} — ${e?.response?.data?.type ?? e?.message ?? e}`);
    marcos.push({ nome: "falhou", ms: Date.now() - t0 });
    ultimaFalha = { canalVoz, erro, quando: Date.now(), marcos: [...marcos] };

    if (/sem resposta ao pedido de entrar/i.test(String(e?.message ?? e))) {
      log(`entrada travou em ${canalVoz} — limpando o registro que ela deixou`);
      const limpeza = await forcarSaida(canalVoz, serverId, serverId ? [] : servidoresConhecidos);
      marcos.push({ nome: limpeza.ok ? "registro-limpo" : "limpeza-falhou", ms: Date.now() - t0 });
      ultimaFalha.marcos = [...marcos];
    }

    if (/AlreadyConnected/i.test(String(e?.message ?? e)) && !jaTentouDestravar.has(canalVoz)) {
      jaTentouDestravar.add(canalVoz);
      const sid = serverId;

      log(`AlreadyConnected em ${canalVoz} — tentando me mover para lá`);
      const m = await moverPara(canalVoz, sid);
      marcos.push({ nome: m.ok ? "movida" : "mover-falhou", ms: Date.now() - t0 });

      // 2ª: desconectar de vez e entrar do zero (funciona entre servidores).
      const f = m.ok ? { ok: true } : await forcarSaida(canalVoz, sid, sid ? [] : servidoresConhecidos);
      if (!m.ok) marcos.push({ nome: f.ok ? "destravado" : "destravar-falhou", ms: Date.now() - t0 });

      if (f.ok) {
        const r2 = await entrarDeFato(canalVoz, sid);
        jaTentouDestravar.delete(canalVoz);
        return r2;
      }
    }
    jaTentouDestravar.delete(canalVoz);
    try { conexoes.get(canalVoz)?.connection?.leave?.(); } catch {}
    conexoes.delete(canalVoz);
    return { ok: false, erro };
  }
}

export async function sair(canalVoz = null) {
  const alvos = canalVoz ? [canalVoz] : [...conexoes.keys()];
  const saiu = [];
  for (const id of alvos) {
    const c = conexoes.get(id);
    if (!c) continue;
    c.fila.length = 0;
    try { c.media?.destroy?.(); } catch {}
    try { c.connection.leave?.(); } catch {}
    try { await c.connection?.room?.disconnect?.(); } catch {}
    conexoes.delete(id);
    saiu.push(id);
    log(`saiu da call ${id}`);
    for (const g of ganchosDeSaida) { try { g(id); } catch (e) { log(`gancho de saída: ${e?.message ?? e}`); } }
  }
  return { ok: true, saiu };
}

function joinComCredenciais(canalVoz, { token, url }) {
  const api = revoice.api;
  const original = api.post;
  const alvo = `/channels/${canalVoz}/join_call`;
  api.post = async function (rota, ...resto) {
    if (rota === alvo) { api.post = original; return { token, url }; }
    return original.call(this, rota, ...resto);
  };
  return revoice.join(canalVoz).finally(() => { if (api.post !== original) api.post = original; });
}

// URL pública de um node, pelo nome (`features.livekit.nodes[].public_url`).
async function urlDoNode(node) {
  if (!node) return process.env.VOZ_LIVEKIT_URL || null;
  const lista = await nodesDisponiveis(true);
  return lista.find((n) => n.name === node)?.public_url
    ?? process.env.VOZ_LIVEKIT_URL ?? null;
}

// (23 dez 2026) antes: a lista de nodes ficava guardada até o processo morrer — um node que
// sumisse ou mudasse de nome seguia em uso. Agora: vale NODES_VALIDADE_MS e o `reiniciar()` a esquece.
const NODES_VALIDADE_MS = 10 * 60_000;
let nodesCache = null;   // [{ name, public_url }]
let nodesCacheEm = 0;    // quando a lista foi lida
async function nodesDisponiveis(completo = false) {
  const entregar = (l) => completo ? l : l.map((n) => n.name);
  if (nodesCache?.length && Date.now() - nodesCacheEm < NODES_VALIDADE_MS) return entregar(nodesCache);
  try {
    const j = (await bater("GET", "/")).json;
    const lista = (j?.features?.livekit?.nodes ?? [])
      .filter((n) => n?.name)
      .map((n) => ({ name: n.name, public_url: n.public_url ?? n.url ?? null }));
    if (lista.length) { nodesCache = lista; nodesCacheEm = Date.now(); }
    log(`nodes de voz disponíveis: ${lista.map((n) => n.name).join(", ") || "(nenhum)"}`);
    return entregar(lista);
  } catch (e) {
    console.warn("[VOZ] não consegui listar os nodes:", e?.message ?? e);
    return [];
  }
}

// O node preferido: o que o .env mandar, senão o primeiro anunciado pela API.
export async function nodePreferido() {
  if (process.env.VOZ_NODE_LIVEKIT) return process.env.VOZ_NODE_LIVEKIT;
  const lista = await nodesDisponiveis();
  return lista[0] ?? null;
}

export async function forcarSaida(canalVoz, serverId = null, servidores = []) {
  const passos = [];
  const meuId = await meuIdDeBot(passos);

  // Com o servidor conhecido, só ele. Sem ele, os da lista — menos os
  // servidores onde estou numa call de verdade (senão derrubaria essas calls).
  const ocupados = new Set([...conexoes.values()].map((c) => c.serverId).filter(Boolean));
  const alvos = (serverId ? [serverId] : (servidores ?? []).filter((x) => !ocupados.has(x)))
    .filter((x, i, a) => x && a.indexOf(x) === i);
  if (!meuId) {
    passos.push({ rota: "(auto-desconexão)", ok: false, erro: "não descobri meu próprio id" });
    return { ok: false, passos };
  }
  if (!alvos.length) {
    passos.push({ rota: "(auto-desconexão)", ok: false, erro: "o serviço não recebeu nenhum serverId" });
    return { ok: false, passos };
  }

  let aceitos = 0;
  for (const sid of alvos) {
    const r = await bater("PATCH", `/servers/${sid}/members/${meuId}`, { remove: ["VoiceChannel"] });
    passos.push(r);
    if (!r.ok) continue;
    aceitos++;
    log(`pedido de desconexão aceito em ${sid}`);

  }
  if (aceitos) return { ok: true, via: "PATCH members remove VoiceChannel", passos, aceitos };
  return { ok: false, passos, aindaPreso: true };
}

// O próprio id do bot, descoberto uma vez e lembrado.
let meuIdCache = null;
async function meuIdDeBot(passos) {
  if (meuIdCache) return meuIdCache;
  const me = await bater("GET", "/users/@me");
  passos.push({ ...me, json: undefined });
  meuIdCache = me.json?._id ?? me.json?.id ?? null;
  return meuIdCache;
}

export async function moverPara(canalVoz, serverId) {
  const passos = [];
  const meuId = await meuIdDeBot(passos);
  if (!meuId || !serverId) return { ok: false, passos };
  const r = await bater("PATCH", `/servers/${serverId}/members/${meuId}`, { voice_channel: canalVoz });
  passos.push(r);
  if (r.ok) log(`movida para a call ${canalVoz}`);
  return { ok: r.ok, passos };
}

async function abrirSalaSePreciso(canalVoz) {
  const node = await nodePreferido();
  if (!node) return null;
  const r = await bater("POST", `/channels/${canalVoz}/join_call`, { node }, 10_000);
  if (r.erro) { console.warn("[VOZ] falha ao abrir a sala:", r.erro); return null; }
  if (r.ok) { dbg(`sala aberta no node ${node}`); return { node }; }
  const txt = r.texto ?? "";
  dbg(`abrir sala: HTTP ${r.status} ${txt.slice(0, 120)}`);
  return { recusa: /AlreadyConnected/.test(txt) ? "AlreadyConnected" : (r.json?.type ?? `HTTP ${r.status}`) };
}

export async function reiniciar() {
  log("reinício a quente pedido");
  try { await sair(null); } catch {}
  entrando.clear();
  for (const c of conexoes.values()) await derrubar(c.connection);
  conexoes.clear();
  ultimaFalha = null;
  nodesCache = null;   // (23 dez 2026) a lista de nodes é relida depois de um reinício
  revoice = null;
  erroCarga = null;
  const r = await iniciar();
  log(`reinício: ${r.ok ? "ok" : `falhou — ${r.erro}`}`);
  return r;
}

let ultimaFalha = null;
let ultimosMarcos = null;
let servidoresConhecidos = [];

export async function diagnosticar(canalVoz) {
  const etapas = [];

  const descrever = (r) => {
    if (r.erro) return r.erro;
    if (r.ehHtml) return "resposta em HTML, não JSON — quem respondeu foi um proxy/CDN, não a API";
    if (r.json && !r.ok) return `${r.json.type ?? ""} ${JSON.stringify(r.json).slice(0, 120)}`.trim();
    return r.corpo ? r.corpo.slice(0, 150) : "(vazio)";
  };

  const me = await bater("GET", "/users/@me", null, 10_000);
  etapas.push({
    etapa: "api+token", ok: me.ok, ms: me.ms, status: me.status,
    detalhe: me.ok ? `autenticado como ${me.json?.username ?? "?"}` : descrever(me),
  });

  const ch = await bater("GET", `/channels/${canalVoz}`, null, 10_000);
  const tipo = ch.json?.channel_type ?? ch.json?.type ?? null;
  etapas.push({
    etapa: "canal", ok: ch.ok, ms: ch.ms, status: ch.status,
    detalhe: ch.ok ? `${ch.json?.name ?? "?"} · tipo ${tipo ?? "(não informado)"}` : descrever(ch),
  });

  const node = await nodePreferido();
  etapas.push({ etapa: "node", ok: !!node, ms: 0,
    detalhe: node ? `usando \`${node}\`` : "a API não anunciou nenhum node de voz" });
  const jc = await bater("POST", `/channels/${canalVoz}/join_call`, node ? { node } : {}, 10_000);
  etapas.push({
    etapa: "join_call", ok: jc.ok, ms: jc.ms, status: jc.status,
    // NUNCA devolver o token de voz: isto vai parar num chat.
    detalhe: jc.ok ? `campos: ${Object.keys(jc.json ?? {}).join(", ") || "(vazio)"}` : descrever(jc),
  });

  // ── 4. Alcance do LiveKit ──
  const urlLk = jc.json?.url ?? jc.json?.livekit?.url ?? jc.json?.node ?? null;
  if (urlLk) {
    const t1 = Date.now();
    try {
      const u = new URL(String(urlLk).replace(/^ws/, "http"));
      const porta = Number(u.port) || (u.protocol === "https:" ? 443 : 80);
      const net = await import("node:net");
      await new Promise((res, rej) => {
        const sock = net.connect({ host: u.hostname, port: porta });
        const t = setTimeout(() => { sock.destroy(); rej(erroProprio("8s sem abrir o TCP")); }, 8000);
        sock.once("connect", () => { clearTimeout(t); sock.end(); res(); });
        sock.once("error", (err) => { clearTimeout(t); rej(err); });
      });
      etapas.push({ etapa: "livekit-tcp", ok: true, ms: Date.now() - t1, detalhe: `${u.hostname}:${porta} alcançável` });
    } catch (e) {
      etapas.push({ etapa: "livekit-tcp", ok: false, ms: Date.now() - t1, detalhe: e?.message ?? String(e) });
    }
  } else {
    etapas.push({ etapa: "livekit-tcp", ok: null, ms: 0, detalhe: "o join_call não devolveu endereço do LiveKit" });
  }

  return {
    ok: etapas.every((e) => e.ok !== false),
    canalVoz,
    etapas,
    naCall: conexoes.has(canalVoz),
    entrandoAgora: entrando.has(canalVoz),
    ultimaFalha,
    marcos: ultimosMarcos,
    flagNode: typeof globalThis.navigator === "undefined" ? "ok" : "FALTA --no-experimental-global-navigator",
    debug: process.env.VOZ_DEBUG === "1",
  };
}

export async function estado() {
  return {
    pronto: !erroCarga,
    erro: erroCarga,
    conexoes: [...conexoes.entries()].map(([id, c]) => ({
      canalVoz: id,
      serverId: c.serverId ?? null,
      haMs: Date.now() - c.entrouEm,
      falas: c.falas,
      naFila: c.fila.length,
      falando: c.ocupado,
    })),
  };
}

async function esperarPublicacao(connection, media, limiteMs = 4000) {
  const inicio = Date.now();
  const trackId = media?.track?.sid ?? media?.track?.name ?? null;

  while (Date.now() - inicio < limiteMs) {
    try {
      const pubs = connection?.room?.localParticipant?.trackPublications;
      if (pubs) {
        const lista = typeof pubs.values === "function" ? [...pubs.values()] : Object.values(pubs);
        if (lista.length > 0) {
          if (!trackId || lista.some((p) => p?.sid === trackId || p?.name === trackId || p?.track === media.track)) {
            dbg(`faixa publicada em ${Date.now() - inicio}ms`);
            return true;
          }
        }
      }
    } catch { /* forma da API mudou — cai no tempo mínimo abaixo */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  dbg("não confirmei a publicação da faixa; tocando mesmo assim");
  return false;
}

// players que já têm o ouvinte de "error" (um por player, para a vida toda dele)
const comOuvinteDeErro = new WeakSet();

async function processarFila(canalVoz) {
  let c = conexoes.get(canalVoz);
  if (!c || c.ocupado) return;
  const item = c.fila.shift();
  if (!item) return;

  c.ocupado = true;
  let soltarOuvintes = null;
  try {
    let { arquivo, voz } = await tts.sintetizar(item.texto, item.voz);
    const temEfeito = item.efeito && item.efeito !== "nenhum";
    const temTom = Number.isFinite(Number(item.tom)) && Math.abs(Number(item.tom) - 1) > 0.001;
    if (temEfeito || temTom) {
      arquivo = await tts.aplicarEfeito(arquivo, temEfeito ? item.efeito : null, item.tom);
    }
    dbg(`falando em ${canalVoz} (voz ${voz}): "${item.texto.slice(0, 60)}"`);

    // saí desta call enquanto a fala era gerada (troca de call, &sair): não volto
    if (conexoes.get(canalVoz) !== c) { log(`fala descartada: não estou mais em ${canalVoz}`); return; }
    if (!jaConectado(c.connection)) {
      log(`sala de ${canalVoz} caiu — reconectando antes de falar`);
      conexoes.delete(canalVoz);
      const r = await entrar(canalVoz);
      if (!r.ok) throw erroProprio(`reconexão falhou: ${r.erro}`);
      const novo = conexoes.get(canalVoz);   // já vem com player publicado
      novo.fila = c.fila; novo.falas = c.falas;
      c = novo;
      c.ocupado = true;   // a conexão nova nasce livre: sem isto, um pedido durante a fala tocava por cima
    }

    // Reusa o player já publicado no join: só troca o arquivo tocado.
    const media = c.media;
    if (!media) throw erroProprio("conexão sem player publicado — reentre na call");

    const t0 = Date.now();
    let comecou = false, quadros = 0;
    // (23 dez 2026) antes: os três ouvintes eram postos no player a cada fala e nunca tirados — o
    // player é o mesmo da call inteira, então a 3ª fala registrava "começou a tocar" três vezes
    // (com o tempo das falas anteriores). Agora: os da fala saem no fim dela (no `finally`) e o de
    // "error" entra uma vez só por player (fica: "error" sem ouvinte derrubaria o processo).
    const aoComecar = () => { comecou = true; dbg(`  ▶ começou a tocar em ${Date.now() - t0}ms`); };
    const aoBufferizar = () => dbg("  ⏳ bufferizando");
    media.on?.("startplay", aoComecar);
    media.on?.("buffer", aoBufferizar);
    soltarOuvintes = () => { media.off?.("startplay", aoComecar); media.off?.("buffer", aoBufferizar); };
    if (!comOuvinteDeErro.has(media)) {
      comOuvinteDeErro.add(media);
      media.on?.("error", (e) => log(`  ✗ erro no player: ${e?.message ?? e}`));
    }

    try { ganchosDeFala.antes?.(canalVoz); } catch {}
    media.playStream(fs.createReadStream(arquivo));

    await new Promise((res) => {
      let pronto = false;
      const fim = () => { if (!pronto) { pronto = true; res(); } };
      media.once?.("finish", fim);
      media.once?.("end", fim);
      setTimeout(fim, Number(process.env.VOZ_FALA_MAX_MS || 45_000));
    });

    quadros = media.playedOutSamples ?? 0;
    const dur = Date.now() - t0;
    if (!comecou) {
      log(`  ⚠ a fala terminou sem nunca começar a tocar (${dur}ms) — áudio gerado mas não reproduzido`);
    } else {
      dbg(`  ✓ fala concluída em ${dur}ms (${quadros} amostras)`);
    }

    try { media.stop?.(); } catch {}
    try { ganchosDeFala.depois?.(canalVoz); } catch {}
    try { fs.unlinkSync(arquivo); } catch {}
    c.falas++;
  } catch (e) {
    log(`erro ao falar em ${canalVoz}: ${e?.message ?? e}`);
    item.reject?.(e);
  } finally {
    try { soltarOuvintes?.(); } catch (e) { log(`não soltei os ouvintes da fala: ${e?.message ?? e}`); }
    c.ocupado = false;
    if (c.fila.length) setImmediate(() => processarFila(canalVoz));
  }
}

export async function falar(canalVoz, texto, vozNome = null, efeito = null, tom = null, autoEntrar = true) {
  if (erroCarga) return { ok: false, erro: erroCarga };

  if (!conexoes.has(canalVoz)) {
    if (!autoEntrar) return { ok: false, erro: "fora da call", foraDaCall: true };
    const r = await entrar(canalVoz);
    if (!r.ok) return r;
  }

  const c = conexoes.get(canalVoz);
  const MAX_FILA = Number(process.env.VOZ_MAX_FILA || 5);
  if (c.fila.length >= MAX_FILA) {
    return { ok: false, erro: `fila cheia (${MAX_FILA}) — espere as falas anteriores terminarem` };
  }

  c.fila.push({ texto, voz: vozNome, efeito, tom });
  processarFila(canalVoz);
  return { ok: true, naFila: c.fila.length, falando: c.ocupado };
}

let saindo = false;
async function desligarLimpo(sinal) {
  if (saindo) return;
  saindo = true;
  log(`${sinal}: saindo das calls antes de encerrar…`);
  try { await Promise.race([sair(null), new Promise((r) => setTimeout(r, 4000))]); } catch {}
  log("encerrado");
  process.exit(0);
}
for (const sinal of ["SIGTERM", "SIGINT"]) {
  process.on(sinal, () => { desligarLimpo(sinal); });
}

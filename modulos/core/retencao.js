// Quanto tempo a Judy guarda o quê (privacidade P2, 20 out 2026).
//
// As respostas do Trust & Safety do Stoat (10 out 2026): dado pessoal até 30 dias
// salvo motivo explícito (ex.: um caso de moderação); dado operacional enquanto
// for relevante — no máximo até o bot sair do servidor. Daqui saem:
//   • o `&privacidade apagar`: tudo o que é da pessoa, menos os registros de
//     moderação (avisos, punições, a lista de bans), que o servidor precisa;
//   • a limpeza de um servidor 30 dias depois de a Judy sair dele (voltando
//     antes, nada é apagado).

import * as db from "./db.js";
import { numeroDoEnv } from "./env.js";   // (P7b) os números do .env pela tabela do env.js
import { pseudonimo } from "./pseudonimo.js";
import { dirname } from "node:path";
import { limparOrfaos } from "./temporarios.js";

const d = () => db.getDb();
const existe = (tabela) => !!d().prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(tabela);
const colunas = (tabela) => d().prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name);
const contar = (sql, ...p) => d().prepare(sql).get(...p)?.n ?? 0;

// ── A pessoa ──
// Cada grupo: rótulo (pt/en/es) e o que apaga.
const DA_PESSOA = [
  { id: "xp", rotulo: { pt: "XP e nível", en: "XP and level", es: "XP y nivel" }, partes: [["xp_usuarios", "userId = ?"]] },
  { id: "economia", rotulo: { pt: "saldo da economia", en: "economy balance", es: "saldo de la economía" }, partes: [["eco_saldos", "userId = ?"]] },
];
// (3 nov 2026, P5) + a segunda análise (os mesmos casos da fila do dono)
const REVISAO_ROTULO = {
  pt: "casos na amostra e na segunda análise do dono do bot (o caso fica, sem você)",
  en: "cases in the bot owner's sample and second review (the case stays, without you)",
  es: "casos en la muestra y el segundo análisis del dueño del bot (el caso queda, sin ti)",
};
const STAFF_ROTULO = {
  pt: "alertas de caso duvidoso esperando a staff (saem)",
  en: "doubtful-case alerts waiting for the staff (removed)",
  es: "alertas de caso dudoso esperando al staff (se quitan)",
};
// O que fica, e por quê (o &privacidade apagar diz à pessoa)
// (12 nov 2026, P7) antes: "avisos, punições e a lista global de bans". O apagar também não toca no silêncio
// por causa do perfil, na lista de quem o ban global ignora, nos tickets (quem abriu, o motivo escrito, quem
// fechou) nem na marca de quem saiu do XP — e a tela não dizia. Agora diz tudo o que fica; e o `&privacidade`
// conta cada um (FICA_GRUPOS). Os tickets ficam DECLARADOS: apagar ou anonimizar é decisão do dono, pendente.
// (13 nov 2026, P7b — decisão do dono: "o que for mais transparente") o apagar agora tira o MOTIVO que a pessoa
// escreveu ao abrir o ticket; o registro do ticket (quem abriu, quando, quem fechou) fica para a staff, e a tela diz.
export const FICA_DA_PESSOA = {
  pt: "avisos, punições, o silêncio por causa do perfil e as listas do ban global (registros de moderação dos servidores); o registro dos seus tickets, para a staff (sem o motivo que você escreveu, que sai); e a marca de que você saiu do XP (para ele não voltar a contar)",
  en: "warnings, punishments, profile timeouts and the global ban lists (the servers' moderation records); the record of your tickets, for the staff (without the reason you wrote, which is erased); and the mark that you left XP (so it doesn't start counting again)",
  es: "advertencias, sanciones, el silencio por el perfil y las listas del ban global (registros de moderación de los servidores); el registro de tus tickets, para el staff (sin el motivo que escribiste, que se borra); y la marca de que saliste del XP (para que no vuelva a contar)",
};
// O que fica, contado: [tabela, condição, quantas vezes o ID entra na condição]
const FICA_GRUPOS = [
  { id: "punicoes", rotulo: { pt: "avisos e punições", en: "warnings and punishments", es: "advertencias y sanciones" }, partes: [["punicoes", "userId = ?"]] },
  { id: "perfilSilencio", rotulo: { pt: "silêncio por causa do perfil", en: "profile timeouts", es: "silencios por el perfil" }, partes: [["perfil_silencio", "userId = ?"]] },
  { id: "banGlobal", rotulo: { pt: "registros nas listas do ban global", en: "entries in the global ban lists", es: "registros en las listas del ban global" },
    partes: [["bans_globais", "userId = ?"], ["banglobal_ignorados", "userId = ?"]] },
  { id: "tickets", rotulo: { pt: "tickets (quem abriu, quando e quem fechou — o motivo que você escreveu sai com o apagar)", en: "tickets (who opened, when and who closed — the reason you wrote is removed by delete)", es: "tickets (quién abrió, cuándo y quién cerró — el motivo que escribiste sale con borrar)" },
    partes: [["tickets", "autorId = ? OR fechadoPor = ?", 2, ["autorId", "fechadoPor"]], ["tickets", "autorId = ?", 1, ["autorId"]]], primeira: true },
  { id: "xpFora", rotulo: { pt: "servidores em que você saiu do XP", en: "servers where you left XP", es: "servidores en los que saliste del XP" }, partes: [["xp_fora", "userId = ?"]] },
];
// Quanto há de cada coisa que o apagar NÃO apaga (o `&privacidade` mostra; nada é alterado aqui)
export function oQueFica(userId) {
  const u = String(userId);
  return FICA_GRUPOS.map((g) => {
    let n = 0;
    for (const [tabela, onde, vezes = 1, precisa = []] of g.partes) {
      if (!existe(tabela)) continue;
      if (precisa.length && !precisa.every((c) => colunas(tabela).includes(c))) continue;   // banco antigo sem a coluna
      n += contar(`SELECT COUNT(*) n FROM ${tabela} WHERE ${onde}`, ...Array(vezes).fill(u));
      if (g.primeira) break;   // as partes são alternativas (a mais completa que o banco aguenta)
    }
    return { id: g.id, rotulo: g.rotulo, n };
  });
}
// (P7) as respostas em páginas (◀ ▶) que a pessoa abriu ficam 7 dias no banco com o texto inteiro: saem no apagar
const PAGINAS_ROTULO = { pt: "respostas em páginas que você abriu (◀ ▶)", en: "paged replies you opened (◀ ▶)", es: "respuestas en páginas que abriste (◀ ▶)" };
function paginasDaPessoa(u, apagar) {
  if (!existe("paginas_sessoes")) return 0;
  try {
    return apagar ? (d().prepare("DELETE FROM paginas_sessoes WHERE json_extract(dados, '$.autorId') = ?").run(u).changes ?? 0)
      : contar("SELECT COUNT(*) n FROM paginas_sessoes WHERE json_extract(dados, '$.autorId') = ?", u);
  } catch (e) { console.error("[PRIVACIDADE] páginas:", e?.message); return 0; }
}

// (13 nov 2026, P7b) Os tickets que a pessoa ABRIU: quantos, de quando (o primeiro e o último, ISO) e em quantos
// há motivo escrito. O `&privacidade` mostra; nada é alterado aqui.
export function ticketsDaPessoa(userId) {
  if (!existe("tickets")) return { abertos: 0, primeiro: null, ultimo: null, comMotivo: 0 };
  const r = d().prepare(`SELECT COUNT(*) AS abertos, MIN(abertoEm) AS primeiro, MAX(abertoEm) AS ultimo,
    SUM(CASE WHEN motivo IS NOT NULL AND motivo <> '' THEN 1 ELSE 0 END) AS comMotivo FROM tickets WHERE autorId = ?`).get(String(userId));
  return { abertos: r?.abertos ?? 0, primeiro: r?.primeiro ?? null, ultimo: r?.ultimo ?? null, comMotivo: r?.comMotivo ?? 0 };
}
// O motivo em texto livre que ela escreveu ao abrir um ticket: o apagar esvazia o campo. A linha do ticket fica
// (quem abriu, quando, a categoria, quem fechou): é o registro de atendimento do servidor.
const MOTIVO_ROTULO = {
  pt: "motivos que você escreveu ao abrir tickets (o texto sai; o registro do ticket fica para a staff)",
  en: "reasons you wrote when opening tickets (the text is erased; the ticket record stays for the staff)",
  es: "motivos que escribiste al abrir tickets (el texto se borra; el registro del ticket queda para el staff)",
};
function motivosDosTickets(u, apagar) {
  if (!existe("tickets")) return 0;
  return apagar ? (d().prepare("UPDATE tickets SET motivo = '' WHERE autorId = ? AND motivo IS NOT NULL AND motivo <> ''").run(u).changes ?? 0)
    : ticketsDaPessoa(u).comMotivo;
}

// Quanto há de cada grupo (para a tela de confirmação) ou apaga (apagar: true)
export function dadosDaPessoa(userId, { apagar = false } = {}) {
  const u = String(userId);
  const r = [];
  for (const g of DA_PESSOA) {
    let n = 0;
    for (const [tabela, onde, vezes = 1] of g.partes) {
      if (!existe(tabela)) continue;
      const p = Array(vezes).fill(u);
      n += apagar ? (d().prepare(`DELETE FROM ${tabela} WHERE ${onde}`).run(...p).changes ?? 0)
        : contar(`SELECT COUNT(*) n FROM ${tabela} WHERE ${onde}`, ...p);
    }
    r.push({ id: g.id, rotulo: g.rotulo, n });
  }
  // (31 out 2026, P3a) os casos dela na fila de revisão do dono do bot: o caso fica (é o que
  // ensina a moderação), sem ela — sem conta, canal, mensagem, trecho nem link.
  if (existe("revisao_casos")) {
    const n = apagar ? db.filaEsquecerUsuario(u) : contar("SELECT COUNT(*) n FROM revisao_casos WHERE userId = ?", u);
    r.push({ id: "revisao", rotulo: REVISAO_ROTULO, n });
  }
  // (3 nov 2026, P5) a impressão de treino (o vetor) dos casos ligados a ela saiu junto (filaEsquecerUsuario): o
  // arquivo da bateria é regravado; e a última punição automática dela, lembrada para a segunda análise, é esquecida
  if (apagar) depoisDeApagar(u);
  // (31 out 2026, P3a, staff) os casos duvidosos dela que esperam a staff de um servidor saem
  // (o julgado já não tem a pessoa: só impressão, categoria, nota, veredito e servidor)
  // (3 nov 2026, P5 revisão) e o vetor dos julgados dela que ainda vivem (achados pelo pseudônimo)
  if (existe("staff_casos")) r.push({ id: "staff", rotulo: STAFF_ROTULO, n: db.staffDaPessoa(u, { apagar, pseudo: apagar ? pseudonimo(u) : null }) });
  if (existe("paginas_sessoes")) r.push({ id: "paginas", rotulo: PAGINAS_ROTULO, n: paginasDaPessoa(u, apagar) });
  // (13 nov 2026, P7b) o motivo em texto livre dos tickets que ela abriu
  if (existe("tickets")) r.push({ id: "ticketsMotivo", rotulo: MOTIVO_ROTULO, n: motivosDosTickets(u, apagar) });
  return r;
}

// Os módulos de moderação carregam sob demanda (o core não depende deles)
export const _depoisDeApagar = { pronto: Promise.resolve() };
function depoisDeApagar(u) {
  _depoisDeApagar.pronto = Promise.all([import("../moderacao/segunda-analise.js"), import("../moderacao/casos-staff.js"), import("../moderacao/treino.js")])
    .then(([segunda, staff, treino]) => { segunda.esquecerPessoa(u); staff.esquecerPessoa(u); return treino.reescrever(); })
    .catch((e) => console.error("[PRIVACIDADE] depois de apagar:", e?.message));
}

// ── O servidor ──
export function marcarSaida(serverId, quando = new Date()) {
  if (!serverId) return;
  d().prepare("INSERT OR IGNORE INTO servidores_saida (serverId, saiuEm) VALUES (?, ?)").run(String(serverId), quando.toISOString());
}
export function desmarcarSaida(serverId) {
  if (!serverId) return 0;
  return d().prepare("DELETE FROM servidores_saida WHERE serverId = ?").run(String(serverId)).changes ?? 0;
}
export const saidaDe = (serverId) => d().prepare("SELECT saiuEm FROM servidores_saida WHERE serverId = ?").get(String(serverId))?.saiuEm ?? null;

// Tudo o que tem `serverId` (config, XP, tickets, ganchos, feeds, punições…),
// e o que ficou órfão disso (as notícias já vistas dos feeds apagados).
export function apagarDadosDoServidor(serverId) {
  const sid = String(serverId);
  if (!sid || sid.startsWith("__")) return 0;
  let n = 0;
  const tabelas = d().prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((x) => x.name);
  for (const t of tabelas) {
    if (t === "servidores_saida" || !colunas(t).includes("serverId")) continue;
    n += d().prepare(`DELETE FROM ${t} WHERE serverId = ?`).run(sid).changes ?? 0;
  }
  if (existe("rss_vistos")) n += d().prepare("DELETE FROM rss_vistos WHERE feedId NOT IN (SELECT id FROM rss_feeds)").run().changes ?? 0;
  // (12 nov 2026, P7) o último erro de cada feed (rss_estado, sem serverId) ficava órfão para sempre
  if (existe("rss_estado")) n += d().prepare("DELETE FROM rss_estado WHERE feedId NOT IN (SELECT id FROM rss_feeds)").run().changes ?? 0;
  // a cópia que o &reset guarda (`__reset__:<id>`) também é config do servidor (revisão do P2)
  n += d().prepare("DELETE FROM config WHERE serverId = ?").run(`__reset__:${sid}`).changes ?? 0;
  desmarcarSaida(sid);
  return n;
}

export const DIAS_APOS_SAIDA = numeroDoEnv("DIAS_APOS_SAIDA");

// O que vence sozinho, no mesmo ciclo da limpeza dos servidores (a cada 6 h e na subida).
// (revisão P2) as palavras tentadas como comando: 30 dias — antes só se limpavam quando
// alguém digitava outra palavra desconhecida, e num servidor quieto ficavam para sempre.
// (31 out 2026, P3a, revisão) o registro do silêncio do perfil vencido (28 dias, o teto do
// timeout do Stoat): antes só saía quando alguém o lia.
// (31 out 2026, P3a, staff) o caso duvidoso que esperou 14 dias sem reação da staff; e, dos julgados,
// o que passou dos 500 mais recentes daquele servidor e categoria.
// (3 nov 2026, P5) e o arquivo de treino da bateria (moderacao/treino.js), que só é regravado se algo mudou
// (vetor vencido, caso que saiu, servidor apagado) — e é criado (vazio) na primeira subida
// (3 nov 2026, P5, integração) e os temporários órfãos das escritas atômicas (core/temporarios.js) na pasta
// do banco, com mais de 10 min — de um processo que morreu no meio da escrita
export function limparVencidos(agora = Date.now()) {
  const banco = db.caminhoDoBanco();
  const temporarios = banco ? limparOrfaos(dirname(banco)) : 0;   // o relógio de verdade (não o `agora` dos testes): a idade é do disco
  const staff = db.staffReter(agora);
  db.filaReterVetores(agora);   // (3 nov 2026, P5 revisão) o vetor da fila do dono também sai aqui (7 dias), não só na rodada
  import("../moderacao/treino.js").then((m) => m.pedirReescrita()).catch((e) => console.error("[PRIVACIDADE] arquivo de treino:", e?.message));
  return { palavras: db.limparPalavrasVencidas(agora, { forcar: true }), perfilSilencio: db.perfilSilencioLimparVencidos(agora), casosStaff: staff.pendentes, casosStaffAntigos: staff.antigos, temporarios };
}

// No `ready`: o servidor que tem config mas a Judy não está nele saiu enquanto
// ela estava desligada; o que está na lista e ela está nele, voltou.
export function conferirSaidas(idsPresentes, agora = new Date()) {
  const presentes = new Set([...idsPresentes].map(String));
  const salvos = d().prepare("SELECT serverId FROM config WHERE serverId NOT LIKE '\\_\\_%' ESCAPE '\\'").all().map((x) => x.serverId);
  let saiu = 0, voltou = 0;
  for (const sid of salvos) if (!presentes.has(sid) && !saidaDe(sid)) { marcarSaida(sid, agora); saiu++; }
  for (const sid of presentes) voltou += desmarcarSaida(sid);
  return { saiu, voltou };
}

// Os que saíram há mais de DIAS_APOS_SAIDA dias: apaga. Devolve [{ serverId, linhas }].
// `presentes`: os servidores em que a Judy está AGORA. Um deles marcado como "saiu"
// (a lista da subida veio incompleta, um evento de saída falso) não é apagado — a
// marca sai. Sem isso, um servidor ativo perdia tudo 30 dias depois de uma subida ruim.
export function limparServidoresQueSairam(agora = Date.now(), dias = DIAS_APOS_SAIDA, presentes = null) {
  const limite = new Date(agora - dias * 86_400_000).toISOString();
  const aqui = presentes ? new Set([...presentes].map(String)) : null;
  const apagados = [];
  for (const { serverId } of d().prepare("SELECT serverId FROM servidores_saida WHERE saiuEm < ?").all(limite)) {
    if (aqui?.has(String(serverId))) { desmarcarSaida(serverId); continue; }
    apagados.push({ serverId, linhas: apagarDadosDoServidor(serverId) });
  }
  return apagados;
}

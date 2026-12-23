// &debug — o diagnóstico inteiro numa porta só (reescrito em 1 out 2026).
//
// Antes eram quatro comandos que cada um olhava um pedaço: `&debug` (uma
// tabela de comandos com nomes que nem existem mais: warnings, scam, setup…),
// `&debug canais [cru|<canal>]`, `&debug voz` e `&debug silence [@pessoa]`. Os
// problemas de verdade — cargo de nível acima do bot, canal de log apagado,
// falta de TimeoutMembers com a escada ligada — não apareciam em nenhum.
//
// Agora são três formas:
//   &debug           → o relatório completo: o que está quebrado primeiro,
//                      depois cada área (permissões, hierarquia, canais
//                      configurados, comandos, voz, IA, erros recentes)
//   &debug @pessoa   → o que o bot consegue fazer com essa pessoa
//   &debug #canal    → a conta de permissão do bot nesse canal
// Os nomes antigos (canais, voz, silence…) caem no relatório completo.

import * as perms from "./permissoes.js";
import { idsDeCargos, cargoDe, rankDoCargo, rankDoMembro } from "../core/hierarquia.js";
import { servidorNaLista } from "../core/env.js";
import * as db from "../core/db.js";
import { lingua, idiomaDe, tr } from "../core/i18n.js";
import { citar, citarInterno, trechoPronto } from "../core/aliases.js";
import { descreverErro, registrarErro } from "../core/erros.js";
import { carimbo } from "../core/tempo.js";
import { erroDeUso, semPermissao } from "./punir.js";
import * as modelo from "./modelo.js";   // (P4) a IA que sobrou: só a da moderação
import { MODULOS_AUTOMOD, moduloLigado, escadaDePunicao, GRUPOS_AUTOMOD, estadoDoGrupo, validadeDosAvisos } from "./automod-engine.js";
import { loja as lojaEconomia } from "../ferramentas/economia.js";
import { nomeModo, nomeGrupo } from "../core/nomes-automod.js";

const ICONE = { erro: "🔴", aviso: "🟡", ok: "🟢", info: "▫️" };
const ANTIGOS = new Set(["ler", "canais", "voz", "tts", "voice", "silence", "silencio", "silêncio", "mudo", "timeout", "cru", "raw", "perms", "permissoes", "permissões", "tudo", "all", "completo"]);

function botTem(server, perm) {
  try { if (typeof server?.havePermission === "function") return !!server.havePermission(perm); } catch {}
  return null;
}

// ─── Coleta: tudo o que o relatório precisa, num objeto só ───────────────────
export async function coletar({ server, client, config, serverId, botMember, fetcher = fetch }) {
  const am = config?.automod ?? {};
  const pol = am.punicao ?? {};
  const escada = (() => { try { return escadaDePunicao(pol); } catch { return []; } })();
  const usaMute = pol.modo === "confirmar" || (pol.modo === "acumular" && escada.some((d) => d?.tipo === "mute" || d?.ms));
  const usaBan = pol.modo === "banir" || (pol.modo === "acumular" && escada.some((d) => d?.tipo === "ban" || d === "ban"))
    || ["banir", "imediato", "consenso"].includes(config?.banGlobal?.modo);
  const filtrosLigados = Object.values(MODULOS_AUTOMOD).filter((k) => moduloLigado(am, k));
  const cargosNivel = (() => { try { return db.listarCargosNivel(serverId); } catch { return []; } })();
  const reacoes = (() => { try { return db.listReactionRolesServidor(serverId); } catch { return []; } })();
  const vozAqui = servidorNaLista("TTS_SERVIDORES", serverId);

  return {
    server, client, config, serverId, botMember, fetcher,
    am, pol, usaMute, usaBan, filtrosLigados, cargosNivel, reacoes, vozAqui,
    tickets: !!config?.tickets?.logCanal,
    punicoes: punicoesPorModulo(config),
  };
}

// ── A punição de cada módulo (P2) ────────────────────────────────────────────
// perm → [rótulo [pt, en, es] dos módulos que a usam]. Uma política (`{ modo, escada }`)
// precisa de TimeoutMembers (silêncio: `confirmar` ou degrau de tempo) e/ou de
// BanMembers (`banir` ou o ban no fim da escada). O &warn sobe a mesma escada.
export function permsDaPolitica(pol) {
  const modo = pol?.modo ?? "avisar";
  const p = new Set();
  if (modo === "confirmar") p.add("TimeoutMembers");
  if (modo === "banir") p.add("BanMembers");
  if (modo === "acumular") {
    const escada = (() => { try { return escadaDePunicao(pol); } catch { return []; } })();
    if (escada.some((x) => x?.tipo === "mute")) p.add("TimeoutMembers");
    if (escada.some((x) => x?.tipo === "ban")) p.add("BanMembers");
  }
  return p;
}
export function punicoesPorModulo(config) {
  const am = config?.automod ?? {};
  const uso = { TimeoutMembers: [], KickMembers: [], BanMembers: [] };
  const anotar = (perms, rotulo) => { for (const x of perms) uso[x]?.push(rotulo); };
  const ligados = Object.entries(MODULOS_AUTOMOD).filter(([, k]) => moduloLigado(am, k));
  // a punição geral vale para todo filtro ligado sem punição própria, e para o &warn
  const comAutomod = ligados.some(([, k]) => !am[k]?.punicao?.modo);
  anotar(permsDaPolitica(am.punicao), ["pt", "en", "es"].map((l) => citar("warn", l) + (comAutomod ? " + automod" : "")));
  for (const [nome, k] of ligados) if (am[k]?.punicao?.modo) anotar(permsDaPolitica(am[k].punicao), [nome, nome, nome]);
  if (moduloLigado(am, "antiAvatar")) {
    const perm = { silenciar: "TimeoutMembers", expulsar: "KickMembers", banir: "BanMembers" }[am.antiAvatar?.acao ?? "silenciar"];
    if (perm) uso[perm].push(["avatar", "avatar", "avatar"]);
  }
  if (["imediato", "consenso", "banir"].includes(config?.banGlobal?.modo)) uso.BanMembers.push(["banglobal", "banglobal", "banglobal"]);
  return uso;
}

// ─── As áreas ────────────────────────────────────────────────────────────────

function secaoPermissoes(d, T) {
  const usa = {
    React: d.reacoes.length > 0,
    ManageMessages: d.filtrosLigados.length > 0 || !!d.config?.tickets?.painel,   // o painel limpa as reações
    BanMembers: d.usaBan,
    TimeoutMembers: d.usaMute,
    AssignRoles: !!d.config?.autorole?.roleId || d.cargosNivel.length > 0 || d.reacoes.length > 0 || (() => { try { return lojaEconomia(d.serverId).length > 0; } catch { return false; } })(),
    ManageChannel: d.tickets || !!d.config?.tickets?.painel,
    Connect: d.vozAqui, Speak: d.vozAqui,
    UploadFiles: d.tickets || !!d.config?.log?.canalId,   // a transcrição do ticket e a mídia apagada que volta no log
  };
  const TABELA = [
    ["ViewChannel", "ver os canais", "see channels", "ver los canales", true],
    ["ReadMessageHistory", "ler as mensagens", "read messages", "leer los mensajes", true],
    ["SendMessage", "responder", "reply", "responder", true],
    ["SendEmbeds", "enviar os cartões de resposta", "send reply cards", "enviar las tarjetas de respuesta", true],
    ["React", "reagir — cargos por reação e as setas ◀ ▶", "react — reaction roles and the ◀ ▶ arrows", "reaccionar — roles por reacción y las flechas ◀ ▶"],
    ["ManageMessages", `apagar mensagens — automod e ${citar("limpar", "pt")}`, `delete messages — automod and ${citar("limpar", "en")}`, `borrar mensajes — automod y ${citar("limpar", "es")}`],
    ["KickMembers", `expulsar — ${citar("kick", "pt")}`, `kick — ${citar("kick", "en")}`, `expulsar — ${citar("kick", "es")}`],
    ["BanMembers", `banir — ${citar("ban", "pt")}, automod, lista global`, `ban — ${citar("ban", "en")}, automod, global list`, `banear — ${citar("ban", "es")}, automod, lista global`],
    ["TimeoutMembers", `silenciar — ${citar("silenciar", "pt")} e a escada de punição`, `time out — ${citar("silenciar", "en")} and the punishment ladder`, `silenciar — ${citar("silenciar", "es")} y la escalera de castigos`],
    ["ManageRole", "criar cargos — " + citarInterno("xp.criarcargos") + ", " + citarInterno("cor") + "", "create roles — " + citarInterno("xp.criarcargos") + ", " + citarInterno("cor") + "", "crear roles — " + citar("xp.criarcargos", "es") + ", " + citar("cor", "es")],
    ["AssignRoles", "dar cargos — cargo automático, níveis, reação", "give roles — auto role, levels, reactions", "dar roles — rol automático, niveles, reacciones"],
    ["ManageChannel", `criar canais — tickets, ${citar("assistente.servidor", "pt")}`, `create channels — tickets, ${citar("assistente.servidor", "en")}`, `crear canales — tickets, ${citar("assistente.servidor", "es")}`],
    ["ManagePermissions", `permissões de canais e cargos — ${citar("assistente.servidor", "pt")}`, `channel and role permissions — ${citar("assistente.servidor", "en")}`, `permisos de canales y roles — ${citar("assistente.servidor", "es")}`],
    ["Connect", "entrar em calls — voz e música", "join calls — voice and music", "entrar en llamadas — voz y música"],
    ["Speak", "falar nas calls — voz e música", "speak in calls — voice and music", "hablar en llamadas — voz y música"],
    ["UploadFiles", "enviar arquivos — mídia apagada no log, transcrição dos tickets", "upload files — deleted media in the log, ticket transcripts", "subir archivos — multimedia borrada en el registro, transcripción de los tickets"],
  ];
  const itens = [];
  for (const [p, pt, en, es, essencial] of TABELA) {
    const tem = botTem(d.server, p);
    const precisa = essencial || usa[p];
    if (tem === true) itens.push({ nivel: "ok", texto: `\`${p}\` — ${T(pt, en, es)}` });
    else if (tem === null) itens.push({ nivel: "aviso", texto: `\`${p}\` — ${T("não consegui verificar", "couldn't check", "no pude comprobarlo")}` });
    else if (precisa) itens.push({ nivel: "erro", texto: `\`${p}\` ${T("falta", "missing", "falta")} — ${T(pt, en, es)}`,
      dica: T(`dê **${p}** ao cargo do bot`, `give the bot's role **${p}**`, `dale **${p}** al rol del bot`) });
    else itens.push({ nivel: "info", texto: `\`${p}\` ${T("falta, mas o recurso não está em uso", "missing, but the feature isn't in use", "falta, pero la función no está en uso")} — ${T(pt, en, es)}` });
  }
  return { titulo: T("🔑 Permissões do bot", "🔑 Bot permissions", "🔑 Permisos del bot"), itens, compacto: true };
}

function secaoPunicoes(d, T) {
  const itens = [];
  for (const perm of ["TimeoutMembers", "KickMembers", "BanMembers"]) {
    const quem = d.punicoes?.[perm] ?? [];
    if (!quem.length) continue;
    const lista = quem.map((r) => T(r[0], r[1], r[2])).join(", ");
    const tem = botTem(d.server, perm);
    if (tem === false) itens.push({ nivel: "erro", texto: `\`${perm}\` ${T("falta", "missing", "falta")} — ${lista}`, dica: T(`dê **${perm}** ao cargo do bot`, `give the bot's role **${perm}**`, `dale **${perm}** al rol del bot`) });
    else if (tem === null) itens.push({ nivel: "aviso", texto: `\`${perm}\` — ${T("não consegui verificar", "couldn't check", "no pude comprobarlo")} — ${lista}` });
    else itens.push({ nivel: "ok", texto: `\`${perm}\` — ${lista}` });
  }
  if (!itens.length) itens.push({ nivel: "info", texto: T("nenhuma punição que silencie, expulse ou bane", "no punishment that times out, kicks or bans", "ningún castigo que silencie, expulse o banee") });
  return { titulo: T("⚖️ Punições de cada módulo", "⚖️ Each module's punishment", "⚖️ Castigos de cada módulo"), itens };
}

// Webhooks e RSS — só o que é deste servidor (P2)
function secaoFerramentas(d, T) {
  const itens = [];
  const doServidor = new Set((d.server?.channels ?? []).map((x) => (typeof x === "string" ? x : x?.id)).filter(Boolean));
  const ganchos = (() => { try { return db.listarGanchos(d.serverId); } catch (e) { registrarErro("DEBUG:webhooks", e); return []; } })();
  if (ganchos.length) {
    const orfaos = ganchos.filter((g) => doServidor.size && !doServidor.has(g.canalId));
    const nomes = orfaos.map((g) => `\`${g.nome}\``).join(", ");
    itens.push(orfaos.length
      ? { nivel: "erro", texto: T(`webhooks: ${nomes} apontam para canal apagado`, `webhooks: ${nomes} point to a deleted channel`, `webhooks: ${nomes} apuntan a un canal borrado`),
        dica: T("crie de novo num canal que existe", "create them again in a channel that exists", "créalos de nuevo en un canal que exista") }
      : { nivel: "ok", texto: `webhooks: ${ganchos.length}` });
  }
  const feeds = (() => { try { return db.listarFeeds(d.serverId); } catch (e) { registrarErro("DEBUG:rss", e); return []; } })();
  if (feeds.length) {
    const erros = (() => { try { return db.rssErros?.(d.serverId) ?? new Map(); } catch (e) { registrarErro("DEBUG:rss", e); return new Map(); } })();
    const comErro = feeds.filter((f) => erros.has(f.id));
    for (const f of comErro.slice(0, 5)) itens.push({ nivel: "aviso", texto: `RSS: ${String(f.titulo ?? f.url).slice(0, 60)} — ${String(erros.get(f.id).erro).slice(0, 80)}` });
    if (!comErro.length) itens.push({ nivel: "ok", texto: T(`RSS: ${feeds.length} feed(s), sem erro`, `RSS: ${feeds.length} feed(s), no errors`, `RSS: ${feeds.length} feed(s), sin errores`) });
    if (!d.config?.rss?.canalId) itens.push({ nivel: "aviso", texto: T("RSS: sem canal para publicar", "RSS: no channel to post in", "RSS: sin canal para publicar") });
  }
  if (!itens.length) itens.push({ nivel: "info", texto: T("sem webhooks nem RSS por aqui", "no webhooks or RSS here", "sin webhooks ni RSS por aquí") });
  return { titulo: T("🧰 Webhooks e RSS", "🧰 Webhooks and RSS", "🧰 Webhooks y RSS"), itens };
}

function secaoHierarquia(d, T) {
  const itens = [];
  if (!d.botMember) {
    itens.push({ nivel: "aviso", texto: T("não consegui buscar o meu próprio membro — sem ele não sei a minha posição", "couldn't fetch my own member — without it I don't know my position", "no pude obtener mi propio miembro — sin él no sé mi posición") });
    return { titulo: T("🪜 Hierarquia de cargos", "🪜 Role hierarchy", "🪜 Jerarquía de roles"), itens };
  }
  const topo = rankDoMembro(d.server, d.botMember);
  if (topo === Infinity) {
    itens.push({ nivel: "erro", texto: T("o bot não tem nenhum cargo — o Stoat não deixa ele dar cargo nem punir ninguém", "the bot has no role — the Stoat won't let it give roles to or punish anyone", "el bot no tiene ningún rol — Stoat no le deja dar roles ni castigar a nadie"),
      dica: T("dê um cargo ao bot, acima dos cargos de membro", "give the bot a role above member roles", "dale al bot un rol por encima de los roles de miembro") });
    return { titulo: T("🪜 Hierarquia de cargos", "🪜 Role hierarchy", "🪜 Jerarquía de roles"), itens };
  }
  const nomeTopo = (() => { const id = idsDeCargos(d.botMember).find((x) => rankDoCargo(d.server, x) === topo); return id ? `<%${id}>` : "?"; })();
  itens.push({ nivel: "info", texto: T(`cargo mais alto do bot: ${nomeTopo}`, `bot's highest role: ${nomeTopo}`, `rol más alto del bot: ${nomeTopo}`) });

  const conferir = (rotulo, ids) => {
    const apagados = ids.filter((id) => !cargoDe(d.server, id));
    const acima = ids.filter((id) => { const r = rankDoCargo(d.server, id); return r !== null && r <= topo; });
    if (apagados.length) itens.push({ nivel: "erro", texto: `${rotulo}: ${apagados.length} ${T("cargo(s) apagado(s) do servidor", "role(s) deleted from the server", "rol(es) borrado(s) del servidor")}`, dica: T("reconfigure esse recurso", "set that feature up again", "vuelve a configurar esa función") });
    if (acima.length) itens.push({ nivel: "erro", texto: `${rotulo}: ${acima.map((id) => `<%${id}>`).join(" ")} ${T("acima do cargo do bot — ele não consegue dar", "above the bot's role — it can't give it", "por encima del rol del bot — no puede darlo")}`,
      dica: T(`suba o cargo do bot (${nomeTopo}) acima deles`, `move the bot's role (${nomeTopo}) above them`, `sube el rol del bot (${nomeTopo}) por encima de ellos`) });
    if (ids.length && !apagados.length && !acima.length) itens.push({ nivel: "ok", texto: `${rotulo}: ${ids.length} ${T("cargo(s), todos abaixo do bot", "role(s), all below the bot", "rol(es), todos por debajo del bot")}` });
  };
  if (d.config?.autorole?.roleId) conferir(T("Cargo automático", "Auto role", "Rol automático"), [d.config.autorole.roleId]);
  if (d.cargosNivel.length) conferir(T("Cargos de nível", "Level roles", "Roles de nivel"), [...new Set(d.cargosNivel.map((c) => c.roleId).filter(Boolean))]);
  if (d.reacoes.length) conferir(T("Cargos por reação", "Reaction roles", "Roles por reacción"), [...new Set(d.reacoes.map((r) => r.roleId).filter(Boolean))]);
  const aVenda = (() => { try { return lojaEconomia(d.serverId).map((x) => x.roleId); } catch { return []; } })();
  if (aVenda.length) conferir(T("Loja da economia", "Economy shop", "Tienda de la economía"), aVenda);
  if (itens.length === 1) itens.push({ nivel: "ok", texto: T("nenhum cargo configurado para o bot entregar", "no roles configured for the bot to give", "ningún rol configurado para que el bot lo dé") });
  return { titulo: T("🪜 Hierarquia de cargos", "🪜 Role hierarchy", "🪜 Jerarquía de roles"), itens };
}

function secaoCanaisConfigurados(d, T) {
  const c = d.config ?? {};
  const pares = [
    [T("Log", "Log", "Registro"), c.log?.canalId],
    [T("Alertas do sentinela", "Sentinel alerts", "Alertas del centinela"), c.automod?.antiScam?.alertChannelId],
    [T("Boas-vindas", "Welcome", "Bienvenida"), c.boasVindas?.ativo ? c.boasVindas?.canalId : null],
    [T("Despedida", "Farewell", "Despedida"), c.adeus?.ativo ? c.adeus?.canalId : null],
    ["RSS", c.rss?.canalId],
    [T("Anúncio de nível", "Level-up announcements", "Anuncio de nivel"), c.xp?.enabled ? c.xp?.canalAnuncio : null],
    [T("Log dos tickets", "Ticket log", "Registro de tickets"), c.tickets?.logCanal],
    [T("Painel de tickets", "Ticket panel", "Panel de tickets"), c.tickets?.painel?.canalId],
    // (22 out 2026) canais de divulgação: lá o anti-invite não age, mas o resto do
    // automod sim — o bot só precisa VER o canal
    ...((c.automod?.antiInvite?.canaisLiberados ?? []).map((id) => [T("Divulgação (convites liberados)", "Promotion (invites allowed)", "Promoción (invitaciones permitidas)"), id, ["ViewChannel"]])),
  ].filter(([, id]) => id);
  const itens = [];
  const doServidor = new Set((d.server?.channels ?? []).map((x) => (typeof x === "string" ? x : x?.id)).filter(Boolean));
  for (const [rotulo, id, precisa = ["ViewChannel", "SendMessage", "SendEmbeds"]] of pares) {
    const canal = d.client?.channels?.get?.(id) ?? (d.server?.channels ?? []).find((x) => x?.id === id) ?? null;
    if (!canal || (doServidor.size && !doServidor.has(id))) {
      itens.push({ nivel: "erro", texto: `${rotulo}: ${T("o canal não existe mais", "the channel no longer exists", "el canal ya no existe")} (\`${id}\`)`, dica: T("escolha outro canal para esse recurso", "pick another channel for that feature", "elige otro canal para esa función") });
      continue;
    }
    const falta = precisa.filter((p) => perms.podeNoCanal(canal, d.client, p, d.server, d.botMember) === false);
    if (falta.length) itens.push({ nivel: "erro", texto: `${rotulo}: <#${id}> — ${T("o bot não tem", "the bot lacks", "al bot le falta")} ${falta.join(", ")}`, dica: T(`libere ${falta.join(", ")} para o cargo do bot nesse canal`, `allow ${falta.join(", ")} for the bot's role in that channel`, `permite ${falta.join(", ")} al rol del bot en ese canal`) });
    else itens.push({ nivel: "ok", texto: `${rotulo}: <#${id}>` });
  }
  if (!itens.length) itens.push({ nivel: "info", texto: T("nenhum canal configurado ainda", "no channels configured yet", "ningún canal configurado todavía") });
  return { titulo: T("📍 Canais configurados", "📍 Configured channels", "📍 Canales configurados"), itens };
}

function secaoCanaisGerais(d, T, l) {
  const r = perms.diagnosticarCanais(d.server, d.client, d.botMember, l);
  const itens = [];
  if (!r.total) itens.push({ nivel: "aviso", texto: T("não consegui listar os canais", "couldn't list the channels", "no pude listar los canales") });
  else {
    itens.push({ nivel: r.mudos ? "aviso" : "ok", texto: T(`${r.vistos} canal(is) visível(is)${r.cegos ? ` · ${r.cegos} invisível(is) (normal nos só-staff)` : ""}${r.mudos ? ` · **${r.mudos} com falta**` : ""}`,
      `${r.vistos} visible channel(s)${r.cegos ? ` · ${r.cegos} invisible (normal for staff-only ones)` : ""}${r.mudos ? ` · **${r.mudos} missing something**` : ""}`, `${r.vistos} canal(es) visible(s)${r.cegos ? ` · ${r.cegos} invisible(s) (normal en los solo para staff)` : ""}${r.mudos ? ` · **${r.mudos} con algo que falta**` : ""}`) });
    for (const p of r.problemas.slice(0, 5)) itens.push({ nivel: "aviso", texto: p });
    if (r.problemas.length > 5) itens.push({ nivel: "info", texto: T(`… e mais ${r.problemas.length - 5}`, `… and ${r.problemas.length - 5} more`, `… y ${r.problemas.length - 5} más`) });
    if (r.desconhecidos) itens.push({ nivel: "aviso", texto: T(`${r.desconhecidos} canal(is) sem avaliação`, `${r.desconhecidos} channel(s) not evaluated`, `${r.desconhecidos} canal(es) sin evaluar`) });
  }
  return { titulo: T("🔍 Todos os canais", "🔍 All channels", "🔍 Todos los canales"), itens };
}

function secaoModeracao(d, T) {
  const itens = [];
  const grupos = Object.keys(GRUPOS_AUTOMOD).map((g) => ({ g, ...estadoDoGrupo(d.am, g) }));
  const resumo = grupos.map((x) => `${x.g} ${x.ligadas}/${x.total}`).join(" · ");
  const resumoEn = grupos.map((x) => `${nomeGrupo(x.g, "en")} ${x.ligadas}/${x.total}`).join(" · ");
  itens.push({ nivel: "info", texto: T(`automod: ${resumo} · punição \`${d.pol.modo ?? "avisar"}\``, `automod: ${resumoEn} · punishment \`${nomeModo(d.pol.modo ?? "avisar", "en")}\``, `automod: ${resumoEn} · castigo \`${nomeModo(d.pol.modo ?? "avisar", "es")}\``) });
  if (!d.config?.log?.canalId) itens.push({ nivel: "aviso", texto: T("sem canal de log — punições e alertas não ficam registrados", "no log channel — punishments and alerts aren't recorded", "sin canal de registro — los castigos y las alertas no quedan registrados"), dica: T(`\`${citar("log.canal.aqui", "pt")}\` num canal só-staff`, `\`${citar("log.canal.aqui", "en")}\` in a staff-only channel`, `\`${citar("log.canal.aqui", "es")}\` en un canal solo para staff`) });
  const off = d.config?.comandosDesativados ?? [];
  if (off.length) itens.push({ nivel: "info", texto: `${T("comandos desativados", "disabled commands", "comandos desactivados")}: ${off.map((c) => `\`${c}\``).join(", ")}` });
  if ((d.config?.acesso?.canais?.modo ?? "todos") !== "todos") {
    const lista = d.config.acesso.canais.lista ?? [];
    itens.push({ nivel: lista.length ? "info" : "erro",
      texto: T(`comandos só ${d.config.acesso.canais.modo === "somente" ? "em" : "fora de"}: ${lista.length ? lista.map((c) => `<#${c}>`).join(", ") : "**lista vazia**"}`,
        `commands ${d.config.acesso.canais.modo === "somente" ? "only in" : "except in"}: ${lista.length ? lista.map((c) => `<#${c}>`).join(", ") : "**empty list**"}`,
        `comandos solo ${d.config.acesso.canais.modo === "somente" ? "en" : "fuera de"}: ${lista.length ? lista.map((c) => `<#${c}>`).join(", ") : "**lista vacía**"}`),
      dica: lista.length ? null : T("`" + citarInterno("acesso.canal.add") + "` no canal certo — com a lista vazia, quem não é staff não usa comando nenhum", "`" + citarInterno("acesso.canal.add") + "` in the right channel — with an empty list, non-staff can't use any command", "`" + citar("acesso.canal.add", "es") + "` en el canal correcto — con la lista vacía, quien no es staff no puede usar ningún comando") });
  }
  return { titulo: T("🛡 Moderação", "🛡 Moderation", "🛡 Moderación"), itens };
}

// (31 out 2026, R6/R10) nome de variável do .env e erro técnico: nunca num canal de servidor. A staff
// vê o estado e "avise quem hospeda o bot". (P4, revisão) antes o dono do bot via esses detalhes no
// &debug — num canal de servidor; agora ninguém vê ali: o estado da IA com o detalhe vai ao
// `&servidores` (só na DM), e a máquina se confere com `bash scripts/diagnostico.sh`.
const avisarHost = (T) => T("avise quem hospeda o bot", "tell whoever hosts the bot", "avisa a quien aloja el bot");

async function secaoVoz(d, T) {
  const itens = [];
  if (!d.vozAqui) {
    itens.push({ nivel: "info", texto: T("voz e música não estão liberadas neste servidor", "voice and music aren't enabled on this server", "la voz y la música no están habilitadas en este servidor") });
    return { titulo: T("🔊 Voz e música", "🔊 Voice and music", "🔊 Voz y música"), itens };
  }
  const url = (process.env.VOZ_SERVICO_URL || "").replace(/\/$/, "");
  if (!url) {
    itens.push({ nivel: "erro", texto: T("o serviço de voz não é encontrado", "the voice service can't be found", "no se encuentra el servicio de voz") + ` — ${avisarHost(T)}` });
  } else {
    const t0 = Date.now();
    try {
      const r = await d.fetcher(`${url}/saude`, { signal: AbortSignal.timeout(6000), headers: process.env.VOZ_CHAVE ? { "x-chave": process.env.VOZ_CHAVE } : {} });
      const s = await r.json();
      itens.push({ nivel: r.ok ? "ok" : "erro", texto: T(`serviço de voz respondeu em ${Date.now() - t0} ms`, `voice service answered in ${Date.now() - t0} ms`, `el servicio de voz respondió en ${Date.now() - t0} ms`) });
      const falhou = () => T("com falha", "failing", "con fallo");
      itens.push({ nivel: s.piper?.ok ? "ok" : "erro", texto: `Piper: ${s.piper?.ok ? s.piper.vozAtual ?? "ok" : falhou(s.piper?.erro)}` });
      itens.push({ nivel: s.voz?.pronto ? "ok" : "erro", texto: `LiveKit: ${s.voz?.pronto ? T("pronto", "ready", "listo") : falhou(s.voz?.erro)}` });
    } catch (e) {
      itens.push({ nivel: "erro", texto: T("serviço de voz inalcançável", "voice service unreachable", "servicio de voz inalcanzable"), dica: avisarHost(T) });
    }
  }
  const c = d.config?.tts;
  itens.push({ nivel: "info", texto: c?.ativo && c?.canalVoz ? T(`na call <#${c.canalVoz}>`, `in the call <#${c.canalVoz}>`, `en la llamada <#${c.canalVoz}>`) : T("fora da call — `" + citarInterno("entrar") + "` dentro dela", "not in a call — `" + citarInterno("entrar") + "` inside one", "fuera de la llamada — `" + citar("entrar", "es") + "` dentro de ella") });
  itens.push({ nivel: "info", texto: T("o estado da voz: `" + citarInterno("tts.estado") + "`", "the voice state: `" + citarInterno("tts.estado") + "`", "el estado de la voz: `" + citar("tts.estado", "es") + "`") });
  return { titulo: T("🔊 Voz e música", "🔊 Voice and music", "🔊 Voz y música"), itens };
}

// (P4, 2 nov 2026) O chat IA saiu: o que sobrou é a IA da moderação (modelo.js) —
// o juiz dos temas proibidos e a visão das imagens e das fotos de perfil.
async function secaoIA(d, T) {
  const itens = [];
  const titulo = T("🤖 IA da moderação", "🤖 Moderation AI", "🤖 IA de la moderación");
  if (!modelo.ligada()) {
    itens.push({ nivel: "info", texto: T("IA desligada no bot — os temas proibidos decidem só pela nota; imagens e fotos de perfil não são vistas", "AI off in the bot — banned topics are decided by the score alone; images and profile pictures aren't looked at", "IA desactivada en el bot — los temas prohibidos se deciden solo por la nota; las imágenes y fotos de perfil no se miran") });
    return { titulo, itens };
  }
  // (24 dez 2026, P10) a moderação roda sem modelo de linguagem por padrão: o `&debug` diz, e só confere o
  // servidor de modelos quando há um (antes: sem LLM, "o servidor do modelo não responde", em vermelho)
  const comLLM = modelo.temLLM();
  if (!comLLM) itens.push({ nivel: "ok", texto: T("a moderação roda sem modelo de linguagem (LLM)", "moderation runs without a language model (LLM)", "la moderación funciona sin modelo de lenguaje (LLM)") });
  itens.push(comLLM
    ? { nivel: "ok", texto: T("juiz dos temas proibidos ligado", "banned-topics judge on", "juez de los temas prohibidos activado") }
    : { nivel: "info", texto: T("sem o juiz: os temas proibidos decidem só pela nota", "no judge: banned topics are decided by the score alone", "sin el juez: los temas prohibidos se deciden solo por la nota") });
  if (!modelo.temServico()) {
    itens.push({ nivel: "aviso", texto: T("sem o serviço das imagens: imagens e fotos de perfil não são vistas", "no image service: images and profile pictures aren't looked at", "sin el servicio de imágenes: las imágenes y fotos de perfil no se miran") });
  } else {
    try {
      const s = await modelo.saude({ fetcher: d.fetcher });   // (P10) sem LLM, só prova que o serviço das imagens responde
      if (comLLM) itens.push({ nivel: s.alcancavel ? "ok" : "erro", texto: s.alcancavel
        ? T(`modelo respondendo (${s.modelos.length} carregado(s))`, `model answering (${s.modelos.length} loaded)`, `modelo respondiendo (${s.modelos.length} cargado(s))`)
        : T("o servidor do modelo não responde — a moderação por IA fica parada", "the model server doesn't answer — AI moderation is on hold", "el servidor del modelo no responde — la moderación por IA queda parada") });
    } catch (e) {
      itens.push({ nivel: "erro", texto: T("serviço da IA fora do ar", "AI service down", "servicio de la IA caído") });
    }
    // (25 nov 2026, P8) a visão leve: os classificadores de imagem sem LLM (as imagens em mensagem)
    if (modelo.visaoLeve()) {
      const v = await modelo.estadoDaVisaoLeve({ fetcher: d.fetcher }).catch(() => null);
      const n = Array.isArray(v?.cabecas) ? v.cabecas.filter((c) => c?.acao && c.acao !== "nenhuma").length : 0;
      itens.push(!v?.ligada ? { nivel: "info", texto: T("visão leve (sem LLM): sem resposta do serviço", "light vision (no LLM): no answer from the service", "visión ligera (sin LLM): sin respuesta del servicio") }
        : v.fase === "erro" ? { nivel: "aviso", texto: T("visão leve (sem LLM): indisponível — veja o log do serviço", "light vision (no LLM): unavailable — see the service log", "visión ligera (sin LLM): no disponible — mira el log del servicio") }
        : v.fase === "baixando" ? { nivel: "info", texto: T("visão leve (sem LLM): baixando os modelos (uma vez)", "light vision (no LLM): downloading the models (once)", "visión ligera (sin LLM): descargando los modelos (una vez)") }
        : { nivel: "ok", texto: T(`visão leve (sem LLM): nudez + ${n} alvo(s) das cabeças${v.cabecasErro ? " — arquivo das cabeças recusado ou ausente" : ""}`, `light vision (no LLM): nudity + ${n} head target(s)${v.cabecasErro ? " — heads file refused or missing" : ""}`, `visión ligera (sin LLM): desnudez + ${n} objetivo(s) de las cabezas${v.cabecasErro ? " — archivo de cabezas rechazado o ausente" : ""}`) });
    }
    // (24 dez 2026, P10) antes: sem modelo de visão, "imagens não são vistas" — falso desde o P8 com a visão leve
    // ligada. agora: com a leve, as imagens e as fotos de perfil são dela; a frase antiga só sem as duas
    itens.push(modelo.modeloVisao()
      ? { nivel: "ok", texto: T("visão das imagens e das fotos de perfil ligada", "image and profile-picture vision on", "visión de imágenes y fotos de perfil activada") }
      : modelo.visaoLeve()
        ? { nivel: "ok", texto: T("imagens e fotos de perfil: pela visão leve, sem modelo de visão (LLM)", "images and profile pictures: by the light vision, no vision model (LLM)", "imágenes y fotos de perfil: por la visión ligera, sin modelo de visión (LLM)") }
        : { nivel: "info", texto: T("sem modelo de visão: imagens não são vistas (o hash e o texto do perfil continuam)", "no vision model: images aren't looked at (the hash and the profile text still are)", "sin modelo de visión: las imágenes no se miran (el hash y el texto del perfil siguen)") });
  }
  return { titulo, itens };
}

// (P4, 2 nov 2026) A seção "🧾 Erros recentes" (de todos os servidores, só para o dono do bot) saiu
// daqui: o que é só do dono vai só na DM (R13). Ela está no `&servidores` (relatorio.errosRecentes).

function secaoBot(d, T) {
  const up = process.uptime();
  const tempo = up >= 86400 ? `${Math.floor(up / 86400)}d ${Math.floor((up % 86400) / 3600)}h` : up >= 3600 ? `${Math.floor(up / 3600)}h ${Math.floor((up % 3600) / 60)}min` : `${Math.floor(up / 60)}min`;
  const mem = Math.round(process.memoryUsage().rss / 1048576);
  return { titulo: T("🤖 Bot", "🤖 Bot", "🤖 Bot"), itens: [
    { nivel: "info", texto: T(`no ar há ${tempo} · ${mem} MB de memória`, `up for ${tempo} · ${mem} MB of memory`, `en línea desde hace ${tempo} · ${mem} MB de memoria`) },
    ...(d.latenciaMs != null ? [{ nivel: d.latenciaMs > 2000 ? "aviso" : "info", texto: T(`API do Stoat: ${d.latenciaMs} ms`, `Stoat API: ${d.latenciaMs} ms`, `API de Stoat: ${d.latenciaMs} ms`) }] : []),
  ] };
}

// ─── Montagem ────────────────────────────────────────────────────────────────
// `l`: o idioma da tela ("pt" | "en" | "es"); o espanhol sai pronto
export async function relatorioCompleto(d, lang = "pt", l = lang) {
  const T = (pt, en, es) => (l === "es" && es !== undefined ? trechoPronto(es) : lang === "en" ? en : pt);
  const secoes = [
    secaoBot(d, T),
    secaoPermissoes(d, T),
    secaoHierarquia(d, T),
    secaoCanaisConfigurados(d, T),
    secaoCanaisGerais(d, T, l),
    secaoModeracao(d, T),
    secaoPunicoes(d, T),
    secaoFerramentas(d, T),
    await secaoVoz(d, T),
    await secaoIA(d, T),
  ].filter(Boolean);

  const todos = secoes.flatMap((s) => s.itens);
  const erros = todos.filter((i) => i.nivel === "erro");
  const avisos = todos.filter((i) => i.nivel === "aviso");
  const linhas = [];
  linhas.push(erros.length
    ? T(`**${erros.length} problema(s)** · ${avisos.length} aviso(s)`, `**${erros.length} problem(s)** · ${avisos.length} warning(s)`, `**${erros.length} problema(s)** · ${avisos.length} aviso(s)`)
    : avisos.length ? T(`Nada quebrado · ${avisos.length} aviso(s)`, `Nothing broken · ${avisos.length} warning(s)`, `Nada roto · ${avisos.length} aviso(s)`)
      : T("✅ Tudo em ordem.", "✅ All good.", "✅ Todo en orden."));
  if (erros.length) {
    linhas.push("", T("**🔧 Resolva primeiro**", "**🔧 Fix these first**", "**🔧 Resuelve esto primero**"));
    for (const e of erros) linhas.push(`🔴 ${e.texto}${e.dica ? ` → ${e.dica}` : ""}`);
  }
  for (const s of secoes) {
    linhas.push("", `**${s.titulo}**`);
    if (s.compacto) {
      // permissões: só o que falta, numa linha só para o que está ok
      const okP = s.itens.filter((i) => i.nivel === "ok").map((i) => i.texto.match(/`(\w+)`/)?.[1]).filter(Boolean);
      for (const i of s.itens.filter((x) => x.nivel !== "ok")) linhas.push(`${ICONE[i.nivel]} ${i.texto}`);
      if (okP.length) linhas.push(`🟢 ${okP.map((p) => `\`${p}\``).join(" ")}`);
    } else {
      for (const i of s.itens) linhas.push(`${ICONE[i.nivel]} ${i.texto}`);
    }
  }
  return { titulo: T("🩺 Diagnóstico do servidor", "🩺 Server diagnostics", "🩺 Diagnóstico del servidor"), texto: linhas.join("\n"), erros: erros.length, avisos: avisos.length };
}

// &debug @pessoa — o que o bot consegue fazer com ela
export function relatorioPessoa(d, member, alvoId, lang = "pt", l = lang) {
  const T = (pt, en, es) => (l === "es" && es !== undefined ? trechoPronto(es) : lang === "en" ? en : pt);
  const L = [];
  if (!member) return { titulo: T("🔎 Pessoa", "🔎 Person", "🔎 Usuario"), texto: T(`<@${alvoId}> não é membro deste servidor.`, `<@${alvoId}> isn't a member of this server.`, `<@${alvoId}> no es miembro de este servidor.`) };
  const topoBot = d.botMember ? rankDoMembro(d.server, d.botMember) : null;
  const topoAlvo = rankDoMembro(d.server, member);
  const dono = d.server?.ownerId === alvoId || d.server?.owner === alvoId;
  const acima = topoBot !== null && topoAlvo <= topoBot;
  const temTimeout = (() => { try { return !!member.hasPermission?.(d.server, "TimeoutMembers"); } catch { return false; } })();

  L.push(`**${T("Pessoa", "Person", "Usuario")}:** <@${alvoId}> · ${idsDeCargos(member).length} ${T("cargo(s)", "role(s)", "rol(es)")}`);
  if (dono) L.push(T("👑 dono do servidor — nenhuma punição o alcança", "👑 server owner — no punishment reaches them", "👑 dueño del servidor — ningún castigo le alcanza"));
  else if (acima) L.push(T("🔴 está na altura do cargo do bot ou acima — o bot não consegue punir nem dar cargos a ela", "🔴 sits at or above the bot's role — the bot can't punish or give roles to them", "🔴 está a la altura del rol del bot o por encima — el bot no puede castigarle ni darle roles"));
  else L.push(T("🟢 está abaixo do bot — ele consegue editar essa pessoa", "🟢 sits below the bot — it can edit this person", "🟢 está por debajo del bot — puede editar a esta persona"));

  // silêncio
  if (!dono) {
    if (temTimeout) L.push(T("🔴 silêncio: tem **TimeoutMembers** — o Stoat não deixa ninguém silenciá-la", "🔴 silence: has **TimeoutMembers** — the Stoat won't let anyone time them out", "🔴 silencio: tiene **TimeoutMembers** — Stoat no deja que nadie le silencie"));
    else if (botTem(d.server, "TimeoutMembers") === false) L.push(T("🔴 silêncio: o bot não tem **TimeoutMembers**", "🔴 silence: the bot lacks **TimeoutMembers**", "🔴 silencio: al bot le falta **TimeoutMembers**"));
    else if (!acima) L.push(T("🟢 silêncio: funciona com essa pessoa", "🟢 silence: works on this person", "🟢 silencio: funciona con esta persona"));
  }
  if (member.timeout && new Date(member.timeout).getTime() > Date.now())
    L.push(T(`🔇 silenciada agora, até ${carimbo(member.timeout, "f")}`, `🔇 timed out now, until ${carimbo(member.timeout, "f")}`, `🔇 silenciado ahora, hasta ${carimbo(member.timeout, "f")}`));

  // punições
  const p = (() => { try { return db.lerPunicao(d.serverId, alvoId); } catch { return null; } })();
  const vigentes = db.avisosVigentes(p, validadeDosAvisos(d.pol));
  if (vigentes) L.push(T(`⚠️ ${vigentes} aviso(s) valendo — de ${escadaDePunicao(d.pol).length} até o ban`, `⚠️ ${vigentes} active warning(s) — of ${escadaDePunicao(d.pol).length} until a ban`, `⚠️ ${vigentes} aviso(s) vigente(s) — de ${escadaDePunicao(d.pol).length} hasta el ban`));
  else if (p?.avisos) L.push(T(`✓ ${p.avisos} aviso(s) antigo(s), já vencido(s)`, `✓ ${p.avisos} old warning(s), already expired`, `✓ ${p.avisos} aviso(s) antiguo(s), ya vencido(s)`));

  // cargos de nível
  if (d.config?.xp?.enabled && d.cargosNivel.length) {
    const nivel = (() => { try { return db.getXp(d.serverId, alvoId)?.nivel ?? 0; } catch { return 0; } })();
    const devidos = d.cargosNivel.filter((c) => c.nivel <= nivel).map((c) => c.roleId);
    const atuais = new Set(idsDeCargos(member));
    const faltam = devidos.filter((id) => !atuais.has(id));
    if (!devidos.length) L.push(T(`🎖 nível ${nivel} — ainda sem cargo de nível`, `🎖 level ${nivel} — no level role yet`, `🎖 nivel ${nivel} — todavía sin rol de nivel`));
    else if (!faltam.length) L.push(T(`🎖 nível ${nivel} — cargos de nível em dia`, `🎖 level ${nivel} — level roles up to date`, `🎖 nivel ${nivel} — roles de nivel al día`));
    else L.push(T(`🟡 nível ${nivel} — faltam ${faltam.map((id) => `<%${id}>`).join(" ")}${acima ? " (e o bot não alcança)" : " → `" + citarInterno("xp.sincronizar") + " @pessoa`"}`,
      `🟡 level ${nivel} — missing ${faltam.map((id) => `<%${id}>`).join(" ")}${acima ? " (and the bot can't reach them)" : " → `" + citarInterno("xp.sincronizar") + " @person`"}`, `🟡 nivel ${nivel} — faltan ${faltam.map((id) => `<%${id}>`).join(" ")}${acima ? " (y el bot no los alcanza)" : " → `" + citar("xp.sincronizar", "es") + " @usuario`"}`));
  }
  return { titulo: T("🔎 O bot e essa pessoa", "🔎 The bot and this person", "🔎 El bot y esta persona"), texto: L.join("\n") };
}

// ─── O comando ───────────────────────────────────────────────────────────────
export async function cmdDebug(message, args, ctx) {
  const { sendEmbed, COR, getServer, membroTemPermissao, PREFIXO, config, serverId, client } = ctx;
  const lang = lingua(ctx);
  const l = idiomaDe(ctx);   // o idioma da tela ("pt" | "en" | "es")
  const T = (pt, en, es) => tr(ctx, pt, en, es);

  const server = await getServer(message);
  if (!membroTemPermissao(message, server, "ManagePermissions")) return semPermissao(ctx, message.channel, "ManagePermissions");

  const t0 = Date.now();
  const botId = client?.user?.id;
  const botMember = (() => { try { return server?.member ?? null; } catch { return null; } })()
    ?? (botId ? await server?.fetchMember?.(botId).catch(() => null) : null);
  const latenciaMs = botMember ? Date.now() - t0 : null;
  const d = await coletar({ server, client, config, serverId: serverId ?? server?.id, botMember });
  d.latenciaMs = latenciaMs;

  const arg = (args[0] ?? "").trim();
  const legado = ANTIGOS.has(arg.toLowerCase());

  // &debug @pessoa
  // a menção ESCRITA (numa resposta, o mentionIds traz o autor respondido)
  const pessoaId = !legado && arg && (/^<@!?([A-Z0-9]{26})>$/i.exec(arg)?.[1] ?? (arg.startsWith("<@") ? message.mentionIds?.[0] : null));
  if (pessoaId) {
    const member = await server?.fetchMember?.(pessoaId).catch(() => null);
    const r = relatorioPessoa(d, member, pessoaId, lang, l);
    return sendEmbed(message.channel, { title: r.titulo, description: r.texto, colour: COR.info });
  }

  // &debug #canal (menção, ID ou nome)
  if (arg && !legado) {
    const canais = (server?.channels ?? []).map((c) => (typeof c === "string" ? client?.channels?.get?.(c) : c)).filter(Boolean);
    const id = /^<#([A-Z0-9]{26})>$/i.exec(arg)?.[1] ?? arg;
    const alvo = args.join(" ").replace(/^#/, "").toLowerCase();
    let canal = canais.find((c) => c?.id === id) ?? canais.find((c) => String(c?.name ?? "").toLowerCase() === alvo)
      ?? canais.find((c) => String(c?.name ?? "").toLowerCase().includes(alvo));
    // Menção/ID de um canal que não está no cache: pergunta à API (15 out
    // 2026 — o canal ao qual o bot acabara de ganhar acesso dava "Não achei")
    if (!canal && /^[A-Z0-9]{26}$/i.test(id)) {
      const daApi = await client?.channels?.fetch?.(id).catch(() => null);
      const sidDele = daApi?.serverId ?? daApi?.server?.id ?? null;
      if (daApi && (!sidDele || sidDele === (serverId ?? server?.id))) canal = daApi;
      else {
        return sendEmbed(message.channel, { title: T("🔒 Não vejo esse canal", "🔒 I can't see that channel", "🔒 No veo ese canal"), colour: COR.aviso,
          description: daApi
            ? T("Esse canal é de **outro servidor**.", "That channel belongs to **another server**.", "Ese canal es de **otro servidor**.")
            : T(`Falta **Ver canal** para o cargo do bot em <#${id}>.`, `the bot's role is missing **View channel** in <#${id}>.`, `Al rol del bot le falta **Ver canal** en <#${id}>.`) });
      }
    }
    if (!canal) {
      const e = args.join(" ").slice(0, 40).replace(/`/g, "");
      return erroDeUso(ctx, message.channel, "debug", `Não achei \`${e}\``, `Couldn't find \`${e}\``, `No encontré \`${e}\``);
    }
    const rastro = perms.rastrearPermissoes(server, canal, botMember, client, l);
    return sendEmbed(message.channel, {
      title: T("🔬 A conta de permissão em ", "🔬 Permission math in ", "🔬 El cálculo de permisos en ") + (canal.name ?? canal.id),
      description: "```\n" + cabeNoBloco(rastro, 1940) + "\n```", colour: COR.info });
  }

  // &debug (e os nomes antigos)
  let r;
  try { r = await relatorioCompleto(d, lang, l); }
  catch (e) {
    console.error("[DEBUG]", descreverErro(e));
    return sendEmbed(message.channel, { title: T("❌ O diagnóstico falhou", "❌ Diagnostics failed", "❌ El diagnóstico falló"), description: descreverErro(e, lang), colour: COR.erro });
  }
  return sendEmbed(message.channel, { title: r.titulo, description: r.texto, colour: r.erros ? COR.erro : r.avisos ? COR.aviso : COR.sucesso });
}

// As linhas que cabem em `max` caracteres, inteiras (cortar no meio comia o fecho do bloco de código)
export function cabeNoBloco(linhas, max) {
  const fica = []; let n = 0;
  for (const l of linhas) { if (n + l.length + 1 > max) { fica.push("…"); break; } fica.push(l); n += l.length + 1; }
  return fica.join("\n");
}

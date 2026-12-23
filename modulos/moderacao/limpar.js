
import * as log from "../core/log.js";
import { descreverErro, registrarErro } from "../core/erros.js";
import { tr, idiomaDe } from "../core/i18n.js";
import { citar, JA_TRADUZIDO, FIM_PRONTO } from "../core/aliases.js";
import { erroDeUso, semPermissao, resolverAlvo, responderAlvoRuim } from "./punir.js";
import * as aleatorio from "../core/aleatorio.js";
import { numeroDoEnv } from "../core/env.js";

const MAX = 100;
// (14 nov 2026, P7) `&limpar @pessoa`: quantas mensagens do canal a busca olha, de 100 em 100 (o teto de
// uma página do Stoat), da mais nova para a mais velha — LIMPAR_BUSCA_MAX no env.js (padrão 500).
const PAGINA = 100;
// O apagar em lote do Stoat só aceita mensagem enviada na última semana (a documentação da rota
// `DELETE /channels/{id}/messages/bulk`): uma só mensagem mais velha recusaria o lote inteiro. A busca
// para ao chegar numa mensagem mais velha que isto (com 1 h de folga para o relógio).
const IDADE_MAX_MS = 7 * 86_400_000 - 3_600_000;
// Quando a mensagem foi enviada: os 10 primeiros caracteres do ID (ULID). ID que não é ULID → null (não barra).
const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function enviadaEm(id) {
  const s = String(id ?? "").toUpperCase();
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(s)) return null;
  let ms = 0;
  for (const c of s.slice(0, 10)) ms = ms * 32 + B32.indexOf(c);
  return ms;
}

// As mensagens de UMA pessoa no canal, das mais novas para as mais velhas: até `n`, olhando no máximo
// `teto` mensagens do canal (paginando com `before`) e só a última semana.
// → { ids, olhadas, parou: "achou" | "fim" | "teto" | "semana" }
export async function buscarDaPessoa(canal, alvo, n, { idComando = null, teto = numeroDoEnv("LIMPAR_BUSCA_MAX"), agora = Date.now() } = {}) {
  const ids = [], vistos = new Set();
  let olhadas = 0, antes, parou = "teto";
  while (olhadas < teto) {
    const lote = (await canal.fetchMessages({ limit: Math.min(PAGINA, teto - olhadas), ...(antes ? { before: antes } : {}) })) ?? [];
    let novas = 0;
    for (const m of lote) {
      const id = m?.id ?? m?._id;
      if (!id || vistos.has(id)) continue;
      vistos.add(id); novas++;
      const t = enviadaEm(id);
      if (t !== null && agora - t > IDADE_MAX_MS) return { ids, olhadas, parou: "semana" };
      antes = id;
      if (id === idComando) continue;   // o próprio comando não conta nem é apagado
      olhadas++;
      if ((m.authorId ?? m.author?.id) === alvo) { ids.push(id); if (ids.length >= n) return { ids, olhadas, parou: "achou" }; }
    }
    // página incompleta = o histórico acabou; página sem nada novo = não há mais o que olhar
    if (!novas || lote.length < PAGINA) { parou = "fim"; break; }
  }
  return { ids, olhadas, parou };
}

const pendentes = new Map();   // canalId → { codigo, autorId, expira, servidor }
const VALIDADE_MS = 60_000;

setInterval(() => {
  const agora = Date.now();
  for (const [k, p] of pendentes) if (agora > p.expira) pendentes.delete(k);
}, 30_000).unref?.();

function novoCodigo() {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return aleatorio.codigo(alfabeto, 4);
}

// Dá para apagar em lote? (ID que não é ULID não barra.)
const daSemana = (id, agora) => { const t = enviadaEm(id); return t === null || agora - t <= IDADE_MAX_MS; };

// (23 dez 2026) antes: o lote ia inteiro, sem olhar a idade — uma só mensagem com mais de uma semana
// fazia o Stoat recusar tudo, e num canal com histórico antigo o comando parava no primeiro lote.
// Agora só vão as da última semana; ao chegar nas mais velhas, para e conta que elas ficaram.
// → { total, ficaramVelhas }
export async function apagarTudo(canal, idComando, aoProgredir, { agora = Date.now(), respiroMs = 400 } = {}) {
  let total = 0, ficaramVelhas = false;
  const TETO = numeroDoEnv("LIMPAR_TUDO_MAX");

  for (let volta = 0; volta < Math.ceil(TETO / 100); volta++) {
    const lote = await canal.fetchMessages({ limit: 100 });
    const todas = (lote ?? [])
      .map((m) => m.id ?? m._id)
      .filter((id) => id && id !== idComando);
    const ids = todas.filter((id) => daSemana(id, agora));
    if (ids.length < todas.length) ficaramVelhas = true;

    if (!ids.length) break;
    await canal.deleteMessages(ids);
    total += ids.length;
    if (aoProgredir && volta % 5 === 4) await aoProgredir(total);
    if (ficaramVelhas || todas.length < 100) break;   // chegou nas velhas, ou acabou o histórico
    await new Promise((r) => setTimeout(r, respiroMs));   // respiro para a API
  }
  return { total, ficaramVelhas };
}

// &purge (id `limpar`): `&purge 50`, `&purge @pessoa` (todas as dela na janela de busca, até 100),
// `&purge @pessoa 50` (ou `&purge 50 @pessoa`: as 50 mais recentes dela),
// `&purge tudo` (só o DONO do servidor — o dono do bot só nos servidores dele, R9).
export async function cmdLimpar(message, args, ctx) {
  const { sendEmbed, COR, getServer, membroTemPermissao, PREFIXO } = ctx;
  const canal = message.channel;
  const linha = (cor, pt, en, es) => sendEmbed(canal, { description: tr(ctx, pt, en, es), colour: cor });

  const server = await getServer(message).catch(() => null);
  if (!server) return linha(COR.erro, "❌ Só dentro de um servidor.", "❌ Only inside a server.", "❌ Solo dentro de un servidor.");
  if (!membroTemPermissao(message, server, "ManageMessages")) return semPermissao(ctx, canal, "ManageMessages");

  // Os nomes já chegam traduzidos (`all`, `confirm` → `tudo`, `confirmar`) pelo registro.
  const sub = (args[0] ?? "").toLowerCase();

  if (sub === "confirmar") {
    const p = pendentes.get(message.channelId);
    if (!p || Date.now() > p.expira) {
      pendentes.delete(message.channelId);
      return linha(COR.aviso, "⌛ Nada a confirmar neste canal.", "⌛ Nothing to confirm in this channel.", "⌛ Nada que confirmar en este canal.");
    }
    if (message.authorId !== p.autorId) return linha(COR.erro, "🚫 Só quem pediu confirma.", "🚫 Only whoever asked can confirm.", "🚫 Solo quien lo pidió puede confirmar.");
    // (31 out 2026, achado de 30/10) o código errado NÃO mostra o certo: quem não viu
    // o pedido (ou digitou às cegas) não ganha o código de presente.
    if ((args[1] ?? "").toUpperCase() !== p.codigo) return linha(COR.erro, "❌ Código errado.", "❌ Wrong code.", "❌ Código incorrecto.");

    pendentes.delete(message.channelId);
    const aviso = await sendEmbedRetornando(ctx, canal, { description: tr(ctx, "🧹 Esvaziando o canal…", "🧹 Emptying the channel…", "🧹 Vaciando el canal…"), colour: COR.mod });
    try {
      const { total, ficaramVelhas } = await apagarTudo(canal, message.id);
      await linha(ficaramVelhas ? COR.aviso : COR.sucesso,
        `🧹 ${total} mensagem(ns) apagada(s).${ficaramVelhas ? " As de mais de uma semana ficaram: o Stoat não apaga essas em lote." : ""}`,
        `🧹 ${total} message(s) deleted.${ficaramVelhas ? " The ones older than a week stayed: Stoat doesn't bulk-delete those." : ""}`,
        `🧹 ${total} mensaje(s) borrado(s).${ficaramVelhas ? " Los de más de una semana se quedaron: Stoat no los borra en lote." : ""}`);
      await log.registrar(ctx, "mensagens", {
        titulo: "🧹 LIMPEZA TOTAL do canal",
        descricao: `<@${message.authorId}> esvaziou <#${message.channelId}> — **${total}** mensagem(ns) apagada(s).`,
        en: { titulo: "🧹 Channel FULLY cleared", descricao: `<@${message.authorId}> emptied <#${message.channelId}> — **${total}** message(s) deleted.` },
        es: { titulo: "🧹 LIMPIEZA TOTAL del canal", descricao: `<@${message.authorId}> vació <#${message.channelId}> — **${total}** mensaje(s) borrado(s).` },
      });
      console.log(`[LIMPAR][TUDO] ${message.authorId} esvaziou ${message.channelId}: ${total} msg`);
    } catch (err) {
      registrarErro("LIMPAR:tudo", err);
      await linha(COR.erro, `❌ Parou no meio: ${descreverErro(err, "pt")}`, `❌ Stopped midway: ${descreverErro(err, "en")}`, `❌ Se detuvo a medias: ${descreverErro(err, "es")}`);
    } finally {
      try { await aviso?.delete?.(); } catch (e) { registrarErro("LIMPAR:aviso", e); }
    }
    return;
  }

  if (sub === "tudo") {
    if ((server?.ownerId ?? server?.owner) !== message.authorId) {
      return linha(COR.erro, "🚫 Só o dono do servidor.", "🚫 Server owner only.", "🚫 Solo el dueño del servidor.");
    }
    const codigo = novoCodigo();
    pendentes.set(message.channelId, { codigo, autorId: message.authorId, expira: Date.now() + VALIDADE_MS });
    const l = idiomaDe(ctx);
    const conf = `\`${citar("limpar.confirmar", l, PREFIXO)} ${codigo}\``;
    return linha(COR.erro,
      `⚠️ Apagar **tudo** de <#${message.channelId}>? Não há volta. Para confirmar em 60 s: ${conf}`,
      `⚠️ Delete **everything** in <#${message.channelId}>? There's no undo. To confirm within 60 s: ${conf}`,
      `⚠️ ¿Borrar **todo** en <#${message.channelId}>? No se puede deshacer. Para confirmar en 60 s: ${conf}`);
  }

  // Quantidade e (opcional) a pessoa, em qualquer ordem: `50`, `@pessoa`, `@pessoa 50`, `50 @pessoa`
  // (14 nov 2026, P7 — erro relatado por uma staff) antes: sem número o comando nem olhava a pessoa
  // ("Quantas mensagens?"), e com número só procurava nas últimas n × 4 mensagens do canal (no máximo
  // 100): num chat movimentado o spam já tinha ficado para trás e saía "Nada para apagar". Agora a
  // pessoa basta (apaga as dela, até 100) e a busca pagina o canal até LIMPAR_BUSCA_MAX mensagens.
  const iNum = args.findIndex((a) => /^\d+$/.test(String(a)));
  const resto = args.filter((_, i) => i !== iNum);
  let n = iNum >= 0 ? parseInt(args[iNum], 10) : NaN;
  if (iNum < 0 && !resto.length) return erroDeUso(ctx, canal, "limpar", "Quantas mensagens? (1–100)", "How many messages? (1–100)", "¿Cuántos mensajes? (1–100)");
  if (iNum >= 0 && (!Number.isInteger(n) || n < 1)) return erroDeUso(ctx, canal, "limpar", "Quantas mensagens? (1–100)", "How many messages? (1–100)", "¿Cuántos mensajes? (1–100)");
  if (n > MAX) return erroDeUso(ctx, canal, "limpar", `O máximo é ${MAX}`, `The maximum is ${MAX}`, `El máximo es ${MAX}`);

  // A pessoa: o que sobra além do número. Não achou → NÃO apaga as de todo mundo. Menção e ID valem
  // mesmo para quem já saiu ou foi banido (o spammer): o que conta é o autor da mensagem.
  let alvo = null;
  if (resto.length) {
    const r = await resolverAlvo(message, resto, server, ctx);
    if (!r.id) return responderAlvoRuim(ctx, canal, "limpar", r);
    alvo = r.id;
    if (iNum < 0) n = MAX;
  }

  try {
    let ids, velhas = 0;
    if (alvo) {
      const b = await buscarDaPessoa(canal, alvo, n, { idComando: message.id });
      ids = b.ids;
      if (!ids.length) {
        const semana = b.parou === "semana";
        return linha(COR.mod,
          `🧹 Nenhuma mensagem de <@${alvo}> nas últimas ${b.olhadas} deste canal${semana ? " (só a última semana)" : ""}.`,
          `🧹 No messages from <@${alvo}> in this channel's latest ${b.olhadas}${semana ? " (past week only)" : ""}.`,
          `🧹 Ningún mensaje de <@${alvo}> en los últimos ${b.olhadas} de este canal${semana ? " (solo la última semana)" : ""}.`);
      }
    } else {
      const mensagens = await canal.fetchMessages({ limit: n });
      const todas = (mensagens ?? []).filter((m) => (m.id ?? m._id) !== message.id).slice(0, n).map((m) => m.id ?? m._id).filter(Boolean);
      // (23 dez 2026) antes: iam todas — uma só com mais de uma semana e o Stoat recusava o lote inteiro
      // ("Não consegui apagar"). Agora as velhas ficam de fora e a resposta diz quantas.
      const agora = Date.now();
      ids = todas.filter((id) => daSemana(id, agora));
      velhas = todas.length - ids.length;
      if (!ids.length && velhas) return linha(COR.aviso,
        "🧹 Nada para apagar: as mensagens daqui têm mais de uma semana, e o Stoat não apaga essas em lote.",
        "🧹 Nothing to delete: the messages here are older than a week, and Stoat doesn't bulk-delete those.",
        "🧹 Nada que borrar: los mensajes de aquí tienen más de una semana, y Stoat no los borra en lote.");
      if (!ids.length) return linha(COR.mod, "🧹 Nada para apagar.", "🧹 Nothing to delete.", "🧹 Nada que borrar.");
    }

    await canal.deleteMessages(ids);
    const conf = await sendEmbedRetornando(ctx, canal, { description: tr(ctx,
      `🧹 ${ids.length} mensagem(ns) apagada(s)${alvo ? ` de <@${alvo}>` : ""}.${velhas ? ` ${velhas} com mais de uma semana ficaram.` : ""}`,
      `🧹 ${ids.length} message(s) deleted${alvo ? ` from <@${alvo}>` : ""}.${velhas ? ` ${velhas} older than a week stayed.` : ""}`,
      `🧹 ${ids.length} mensaje(s) borrado(s)${alvo ? ` de <@${alvo}>` : ""}.${velhas ? ` ${velhas} de más de una semana se quedaron.` : ""}`), colour: COR.sucesso });

    await log.registrar(ctx, "mensagens", {
      titulo: "🧹 Limpeza de chat",
      descricao: `<@${message.authorId}> apagou **${ids.length}** mensagem(ns) em <#${message.channelId}>` + (alvo ? ` (só de <@${alvo}>).` : "."),
      en: { titulo: "🧹 Chat cleanup", descricao: `<@${message.authorId}> deleted **${ids.length}** message(s) in <#${message.channelId}>` + (alvo ? ` (only from <@${alvo}>).` : ".") },
      es: { titulo: "🧹 Limpieza de chat", descricao: `<@${message.authorId}> borró **${ids.length}** mensaje(s) en <#${message.channelId}>` + (alvo ? ` (solo de <@${alvo}>).` : ".") },
    });
    console.log(`[LIMPAR] ${message.authorId} apagou ${ids.length} msg em ${message.channelId}${alvo ? ` (alvo ${alvo})` : ""}`);
    // a confirmação some sozinha (não deixa lixo no chat)
    if (conf) setTimeout(() => { conf.delete?.().catch((e) => registrarErro("LIMPAR:conf", e)); }, 6000).unref?.();
  } catch (err) {
    registrarErro("LIMPAR", err);
    await linha(COR.erro, `❌ Não consegui apagar: ${descreverErro(err, "pt")}`, `❌ Couldn't delete: ${descreverErro(err, "en")}`, `❌ No pude borrar: ${descreverErro(err, "es")}`);
  }
}

// Envia um embed e devolve o objeto da mensagem (para podermos apagá-la depois).
// (etapa 4b) o envio direto não passa pela tradução da tela: tira as marcas do
// espanhol pronto (`tr`) — no pt e no en elas não existem, o texto fica igual.
const semMarcas = (t) => (typeof t === "string" ? t.replaceAll(JA_TRADUZIDO, "").replaceAll(FIM_PRONTO, "") : t);
async function sendEmbedRetornando(ctx, channel, embed) {
  try {
    return await channel.sendMessage({
      embeds: [{
        ...(embed.title ? { title: semMarcas(embed.title) } : {}),
        description: semMarcas(embed.description),
        colour: embed.colour,
      }],
    });
  } catch (e) {
    registrarErro("LIMPAR:enviar", e);
    // fallback: usa o helper padrão (não retorna a msg, mas não quebra)
    await ctx.sendEmbed(channel, embed);
    return null;
  }
}

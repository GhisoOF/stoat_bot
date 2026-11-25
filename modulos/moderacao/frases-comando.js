// &frase — as frases de exemplo do dono para o treino do classificador de texto (P7, 14 nov 2026).
// O motor (e o contrato do arquivo com a bateria): frases.js.
//
//   &frase <golpe|ameaca|odio|chocante|ok> <texto>   guarda a frase com o rótulo
//   &frase                                           quantas há por rótulo
//   &frase lista                                     as 10 últimas (código, rótulo, começo do texto)
//   &frase remover <código|ultima>                   tira uma
//
// Só o dono do bot, só na DM com a Judy (o nível "dono" do MAPA do visao.js: num servidor, o main.js
// responde só a linha da DM e nada roda). R13: só grava o exemplo — não age sobre ninguém. A resposta
// mostra o que a Judy faz HOJE com a frase (a nota do sentinela, os sinais, e se puniria), para o dono
// ver na hora; é só uma conta, igual à do `&automod sentinela testar`.
// (24 nov 2026, P8) Antes de gravar, menções, IDs e @nomes viram marcadores (frases.semIdentificadores) e a
// resposta diz quantos foram trocados.

import * as frases from "./frases.js";
import { analisarConteudo } from "./scorecard.js";
import { classesAcima } from "./classificador-texto.js";
import { limiarBase } from "./automod-engine.js";
import { limiarPara } from "./confianca.js";
import { erroDeUso, erro, responder } from "../core/saida.js";
import { pedirDM } from "../core/dono.js";
import { tr } from "../core/i18n.js";
import { subExibido } from "../core/aliases.js";

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
const nota1 = (n, l) => (Math.round(n * 100) / 100).toLocaleString(l === "en" ? "en-US" : "pt-BR", { maximumFractionDigits: 2 });
// texto de usuário dentro de `código`: sem crase, sem quebra de linha, curto (R6/R9: nada dele vira formatação nem menção)
const trecho = (t, max = 60) => { const s = String(t).replace(/[`\r\n\t]+/g, " ").replace(/\s+/g, " ").trim(); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };

// Um ID de conta criado em `ms` (ULID: 10 caracteres de tempo + 16 de sorteio — aqui zeros): só para
// perguntar ao confianca.js o limiar de uma conta criada agora. Não é ninguém.
const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function idCriadoEm(ms) {
  let s = "";
  for (let i = 0, n = Math.floor(ms); i < 10; i++) { s = B32[n % 32] + s; n = Math.floor(n / 32); }
  return s + "0".repeat(16);
}

// O que a Judy faz HOJE com o texto, na sensibilidade média: a nota e os sinais do sentinela (com o
// classificador, se houver modelo), o limiar da conta recém-criada que acabou de entrar (o piso) e o de
// quem está no servidor há 7 a 30 dias (o limiar base, sem ajuste). Os números saem do motor (DRY).
export function julgarHoje(texto, { agora = Date.now() } = {}) {
  const classes = classesAcima(texto);                       // null sem modelo
  const r = analisarConteudo(texto, { rate: 1, classes });
  const base = limiarBase("media");
  const nova = limiarPara("", idCriadoEm(agora), base, { xpAtivo: false, entrouEm: agora, agora }).limiar;
  return { nota: r.nota, sinais: r.sinais, contaNova: { limiar: nova, pune: r.nota >= nova }, media: { limiar: base, pune: r.nota >= base },
    classificador: classes !== null };
}

// O texto da frase como o dono mandou: o conteúdo da mensagem depois do comando e do rótulo (os
// argumentos já vêm partidos por espaço e perderiam as quebras de linha e os espaços do meio)
function textoDaFrase(message, args, prefixo) {
  let c = String(message?.content ?? "").trimStart();
  if (prefixo && c.startsWith(prefixo)) c = c.slice(prefixo.length).trimStart();   // "& frase golpe …" também é o comando
  const m = c.match(/^\S+\s+\S+\s([\s\S]*)$/);
  return (m ? m[1] : args.slice(1).join(" ")).trim();
}

export async function cmdFrase(message, args, ctx) {
  const { sendEmbed, COR } = ctx;
  if (!ctx.ehSuperAdmin?.(message.authorId)) {
    return sendEmbed(message.channel, { colour: COR.erro, description: tr(ctx, "🚫 Só o dono do bot.", "🚫 Bot owner only.", "🚫 Solo el dueño del bot.") });
  }
  // o main.js já responde isto num servidor (o MAPA do visao.js); aqui, por garantia: nada roda fora da DM
  if (ctx.serverId ?? message.serverId) return sendEmbed(message.channel, pedirDM(ctx));
  const canal = message.channel;
  const uso = (pt, en, es) => erroDeUso(ctx, canal, "frase", pt, en, es);
  const naoGravou = () => erro(ctx, canal, "Não consegui gravar o arquivo das frases.", "I couldn't write the phrases file.", "No pude guardar el archivo de las frases.");
  const sub = semAcento(args[0]);

  // ── sem nada: quantas há por rótulo ──
  if (!sub) {
    const { total, rotulos } = frases.contagem();
    const linha = rotulos.map((x) => `\`${x.rotulo}\` **${x.n}**`).join(" · ");
    return responder(ctx, canal, `🧪 **${total}**/${frases.TETO} frase(s) · ${linha}`, `🧪 **${total}**/${frases.TETO} phrase(s) · ${linha}`, `🧪 **${total}**/${frases.TETO} frase(s) · ${linha}`, "info");
  }

  // ── lista: as 10 últimas ──
  if (sub === "lista") {
    if (args.length > 1) return uso("`lista` não leva mais nada.", "`list` takes nothing else.", "`lista` no lleva nada más.");
    const l = frases.ultimas(10);
    if (!l.length) return responder(ctx, canal, "🧪 Nenhuma frase guardada.", "🧪 No phrases stored.", "🧪 Ninguna frase guardada.", "info");
    const texto = l.map((f) => `\`${f.id}\` \`${f.rotulo}\` — \`${trecho(f.texto)}\``).join("\n");
    return responder(ctx, canal, texto, texto, texto, "info");
  }

  // ── remover <código|ultima> ──
  if (sub === "remover") {
    if (args.length !== 2) return uso("Use um código ou `ultima`.", "Use a code or `last`.", "Usa un código o `ultima`.");
    const qual = semAcento(args[1]) === "ultima" ? "ultima" : String(args[1]);
    const r = frases.remover(qual);
    if (r.erro) return naoGravou();
    if (!r.removida) {
      const c = String(args[1]).toUpperCase().slice(0, 12).replace(/[^A-Z0-9]/g, "");
      return qual === "ultima"
        ? erro(ctx, canal, "Não há frases guardadas.", "There are no phrases stored.", "No hay frases guardadas.")
        : erro(ctx, canal, `Não há frase \`${c}\`.`, `There's no phrase \`${c}\`.`, `No hay frase \`${c}\`.`);
    }
    const x = r.removida;
    return responder(ctx, canal,
      `🗑️ \`${x.id}\` (\`${x.rotulo}\`) removida · ${r.total} no total`,
      `🗑️ \`${x.id}\` (\`${x.rotulo}\`) removed · ${r.total} in total`,
      `🗑️ \`${x.id}\` (\`${x.rotulo}\`) quitada · ${r.total} en total`);
  }

  // ── <rótulo> <texto> ──
  const rotulo = frases.normalizarRotulo(args[0]);
  // os rótulos como cada idioma os escreve (o registro traduz: `scam` e `estafa` são o `golpe`)
  const ROT = (l) => frases.ROTULOS.map((r) => `\`${subExibido("frase", r, l)}\``).join(", ");
  if (!rotulo) return uso(`Rótulo: ${ROT("pt")}.`, `Label: ${ROT("en")}.`, `Etiqueta: ${ROT("es")}.`);
  const texto = textoDaFrase(message, args, ctx.PREFIXO);
  if (!texto) return uso("Escreva a frase depois do rótulo.", "Write the phrase after the label.", "Escribe la frase después de la etiqueta.");
  if (texto.length > frases.MAX_TEXTO) return erro(ctx, canal, `A frase tem no máximo ${frases.MAX_TEXTO} caracteres.`, `The phrase can have at most ${frases.MAX_TEXTO} characters.`, `La frase tiene como máximo ${frases.MAX_TEXTO} caracteres.`);
  const r = frases.adicionar(rotulo, texto);
  if (r.erro === "cheio") return erro(ctx, canal, `O teto é de ${frases.TETO} frases.`, `The cap is ${frases.TETO} phrases.`, `El tope es de ${frases.TETO} frases.`);
  if (r.erro) return naoGravou();

  // o que a Judy faz hoje com ela (só a conta: nada é punido nem guardado além da frase)
  const h = julgarHoje(texto);
  const sinais = h.sinais.length ? h.sinais.map((s) => `\`${s}\``).join(" ") : "—";
  const hoje = (l, T) => `${T.hoje}: ${T.nota} **${nota1(h.nota, l)}** · ${sinais}\n`
    + `${h.contaNova.pune ? "🛑" : "✅"} ${T.nova} (${nota1(h.contaNova.limiar, l)}): **${h.contaNova.pune ? T.pune : T.passa}** · `
    + `${h.media.pune ? "🛑" : "✅"} ${T.media} (${nota1(h.media.limiar, l)}): **${h.media.pune ? T.pune : T.passa}**`
    + (h.classificador ? "" : ` · ${T.semModelo}`);
  const T = {
    pt: { hoje: "Hoje", nota: "nota", nova: "conta nova", media: "sensibilidade média", pune: "pune", passa: "passa", semModelo: "sem classificador instalado" },
    en: { hoje: "Today", nota: "score", nova: "new account", media: "medium sensitivity", pune: "punishes", passa: "passes", semModelo: "no classifier installed" },
    es: { hoje: "Hoy", nota: "nota", nova: "cuenta nueva", media: "sensibilidad media", pune: "castiga", passa: "pasa", semModelo: "sin clasificador instalado" },
  };
  // (P8) o que foi trocado antes de gravar: a frase guardada não leva identificador de ninguém
  const tr3 = r.trocados ? [`\n🕶️ ${r.trocados} menção(ões), ID(s) ou @nome(s) trocado(s) por marcador antes de gravar.`,
    `\n🕶️ ${r.trocados} mention(s), ID(s) or @name(s) replaced by a marker before saving.`,
    `\n🕶️ ${r.trocados} mención(es), ID(s) o @nombre(s) cambiado(s) por un marcador antes de guardar.`] : ["", "", ""];
  if (r.repetida) {
    const x = r.repetida;
    return responder(ctx, canal,
      `Já estava: \`${x.id}\` (\`${x.rotulo}\`) · ${r.total} no total\n${hoje("pt", T.pt)}${tr3[0]}`,
      `Already in: \`${x.id}\` (\`${x.rotulo}\`) · ${r.total} in total\n${hoje("en", T.en)}${tr3[1]}`,
      `Ya estaba: \`${x.id}\` (\`${x.rotulo}\`) · ${r.total} en total\n${hoje("es", T.es)}${tr3[2]}`, "aviso");
  }
  return responder(ctx, canal,
    `📥 \`${r.id}\` em \`${r.rotulo}\` · ${r.total} no total\n${hoje("pt", T.pt)}${tr3[0]}`,
    `📥 \`${r.id}\` in \`${r.rotulo}\` · ${r.total} in total\n${hoje("en", T.en)}${tr3[1]}`,
    `📥 \`${r.id}\` en \`${r.rotulo}\` · ${r.total} en total\n${hoje("es", T.es)}${tr3[2]}`);
}

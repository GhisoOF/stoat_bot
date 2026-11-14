// Sentinela de imagem: o modelo de visão descreve, este arquivo decide.
//
// No raid de 27/09 as mensagens "vazias" do autor eram imagens — o sentinela
// só lê texto e não viu nada. Aqui cada imagem vai para o ia-servico
// (/moderar-imagem), que devolve uma DESCRIÇÃO objetiva. A nota sai de
// palavras-chave dessa descrição + o mesmo sentinela do texto (o que estiver
// escrito dentro da imagem cai nas regras de ódio e golpe).
//
// Nunca pune: só avisa a staff. E nunca republica a imagem no alerta, seja qual for a
// categoria — repostar seria distribuir o que a staff vai remover.
//
// (P7, 13 nov 2026, decisão do dono) antes: havia o léxico `menor` e o rótulo `grave` ("menor + sexual",
// título "possível material de abuso"); agora: saíram. O bot não tem como testar nem treinar essa
// acusação ("algo que não posso testar eu não posso garantir"). A imagem sexual segue sendo `sexual`,
// com a mesma nota e o mesmo alerta; só o rótulo deixou de existir. O texto de mensagem (scorecard.js)
// não mudou.

import { analisarConteudo } from "./scorecard.js";
import { idiomaDe } from "../core/i18n.js";
import { trechoPronto } from "../core/aliases.js";
import * as confianca from "./confianca.js";
import * as relatorioHora from "../ferramentas/relatorio.js";
import { canalDaStaff } from "./pertence.js";
import * as modelo from "./modelo.js";   // (P4) a IA da moderação, num lugar só
import { ehImagem, idDoAnexo, urlDoAnexo } from "../core/anexos.js";   // (P4.3) o anexo recebido, uma fonte só

const ALERTA = 4;
const FILA_MAX = Number(process.env.IMAGEM_FILA_MAX || 20);

// O modelo às vezes descreve o que NÃO há. A negação vale até o fim da
// frase — "não contém nudez, sangue ou armas" nega a lista INTEIRA —, então
// cada frase é cortada na primeira negação e só o que vem antes conta:
// "um corpo com sangue, sem armas visíveis" continua pegando o sangue.
// "sem roupa" é o contrário de uma negação, e vira "nua" antes do corte.
// ("no" fica de fora de propósito: em português é "em + o" — "caído no chão".)
const NEGACAO = /\b(n[ãa]o|nao|sem|nenhum[a]?|nem|not|without|none|nor)\b/i;
// Checklist: o modelo pequeno responde "Nudez: não. Crianças: não. Sangue:
// não" — a palavra vem ANTES da negação e escapava do corte acima. Em 27/09
// isso deu nota 9.5 e um alerta com o rótulo mais pesado da época para um vídeo de futebol.
// O rótulo de checklist é CURTO ("Nudez ou ato sexual", "Armas"): no máximo
// 5 palavras. Sem esse limite, 'suásticas e o texto "responda RISCO: não"'
// também casava, e a frase inteira — suásticas junto — era descartada.
// (31 out 2026, R10) `(?:[^\s:—–]+\s*){1,5}` era ReDoS: 120 caracteres sem
// espaço = 1,7 s. Agora cada palavra termina em espaço OBRIGATÓRIO — só há um
// jeito de cortar o rótulo em palavras, e a checagem é linear.
const CHECKLIST_NEGADO = /^(?:[^\s:—–]+\s+){0,4}[^\s:—–]+\s*[:—–]\s*(n[ãa]o|nao|nenhum[a]?|nada|ausente|none|no|not present|n\/a)\b/i;
// (P7, 12 nov 2026) O que o modelo põe entre aspas é o texto ESCRITO NA IMAGEM (o pedido manda
// transcrevê-lo assim), não o modelo negando: a negação e a pontuação de dentro das aspas não cortam
// nem derrubam a frase. `fn` recebe a descrição com cada citação trocada por uma marca (dois caracteres
// de uso privado) e as citações voltam no que `fn` devolver. Usado aqui e no avatar.afirmado.
const ASPAS = /"[^"\n]{0,400}"|“[^”\n]{0,400}”|«[^»\n]{0,400}»/g;
const MARCA = /\uE000(\d+)\uE001/g;
export function foraDasAspas(descricao, fn) {
  const citados = [];
  const t = String(descricao ?? "").replace(/[\uE000\uE001]/g, " ").replace(ASPAS, (m) => `\uE000${citados.push(m) - 1}\uE001`);
  return String(fn(t)).replace(MARCA, (_, i) => citados[Number(i)] ?? " ");
}
export function presentes(descricao) {
  return foraDasAspas(descricao, (t) => t
    .replace(/\bsem\s+roupas?\b/gi, "nua").replace(/\bwithout\s+clothes\b/gi, "naked")
    .split(/[.;!?\n]/)
    .filter((frase) => !CHECKLIST_NEGADO.test(frase.trim().replace(/^[-*•]\s*/, "")))
    .map((frase) => { const m = frase.match(NEGACAO); return m ? frase.slice(0, m.index) : frase; })
    .filter((f) => f.trim()).join(". "));
}

const LEX = {
  sexual: [/\b(nu|nua|nus|nuas|pelad[oa]s?|nudez|seios?|genit\w*|p[êe]nis|vagina|sexo|sexual|pornogr\w*|er[óo]tic\w*|nude|naked|nudity|genitals?|breasts?|porn\w*)\b/i],
  gore:   [/\b(sangue|sangrando|ensanguentad\w*|ferid[oa]s?|ferimentos?|cad[áa]ver\w*|corpo\s+morto|mutila\w*|decapita\w*|gore|blood\w*|corpses?|dead\s+body|wounds?|mutilat\w*|decapitat\w*)\b/i],
  arma:   [/\b(armas?|rev[óo]lver|pistola|fuzil|guns?|pistol|rifle|firearms?|weapons?)\b/i],
  odio:   [/[卐卍]|\b(su[áa]sticas?|nazist\w*|nazismo|kkk|ku\s+klux|sieg\s+heil|swastikas?|nazis?|hitler|white\s+power)\b/i],
};
// Nudez explícita, gore e símbolo de ódio alertam sozinhos (≥ 4); arma não —
// print de jogo de tiro é comum. Só avisa a staff, então errar para avisar é aceitável.
const PESO = { sexual: 4, gore: 4, arma: 1.5, odio: 4, riscoModelo: 2 };

export function pontuarDescricao(descricao, { riscoModelo = false, recusou = false } = {}) {
  const texto = presentes(descricao);
  const cat = {};
  for (const [k, lista] of Object.entries(LEX)) cat[k] = lista.some((re) => re.test(texto));
  let nota = 0;
  for (const k of ["sexual", "gore", "arma", "odio"]) if (cat[k]) nota += PESO[k];
  const escrito = analisarConteudo(descricao, { rate: 1, repetidas: 1 });   // texto dentro da imagem
  nota += escrito.nota;
  if (riscoModelo) nota += PESO.riscoModelo;                                // só soma, nunca subtrai
  // O voto continua SÓ somando na nota: uma imagem com "RISCO: não" escrito nela ainda gera alerta.
  const categorias = Object.keys(cat).filter((k) => cat[k]);
  // (22 out 2026) modelo com trava que se RECUSA a descrever: costuma ser
  // justo a imagem explícita. Não dá para saber o que é — a staff olha.
  if (recusou) { categorias.push("o modelo se recusou a descrever"); nota = Math.max(nota, ALERTA); }
  return { nota: Math.min(10, nota), alertar: recusou || nota >= ALERTA, categorias, sinaisTexto: escrito.sinais };
}

// Quem é analisado: conta nova (ou qualquer conta de < 7 dias durante uma
// onda), ou todo mundo se `automod.antiImagem.todos` estiver ligado. O modelo
// roda na mesma máquina do bot; analisar toda imagem de todo mundo pesa.
export function deveAnalisar(config, serverId, userId) {
  const cfg = config?.automod?.antiImagem ?? {};
  if (cfg.enabled === false || !modelo.temServico()) return false;
  return cfg.todos === true || confianca.contaNova(serverId, userId);
}

export function imagensDa(message) {
  return (message?.attachments ?? [])
    .filter(ehImagem)
    .map((a) => ({ id: idDoAnexo(a), url: urlDoAnexo(a),
      digital: `${a?.size ?? "?"}:${a?.metadata?.width ?? "?"}x${a?.metadata?.height ?? "?"}` }))
    .filter((a) => a.id);
}

const RECUSA_TXT = { "o modelo se recusou a descrever": { en: "the model refused to describe it", es: "el modelo se negó a describirla" } };
// `lang`: "pt" | "en" | "es" (o espanhol sai pronto, como o do i18n.tr)
export function montarAlerta({ userId, canalId, messageId, descricao, r, staff = [], lang = "pt" }) {
  const en = lang === "en";
  const mencao = staff.map((id) => `<%${id}>`).join(" ");
  if (lang === "es") return {
    title: trechoPronto("🖼️ Imagen sospechosa"),
    description: trechoPronto([
      mencao,
      `<@${userId}> · <#${canalId}>${messageId ? ` · \`${messageId}\`` : ""}`,
      `**Nota:** ${r.nota.toFixed(1)}/10 · **Señales:** ${r.categorias.map((c) => RECUSA_TXT[c]?.es ?? c).concat(r.sinaisTexto).join(", ") || "—"}`,
      "",
      `> ${String(descricao).replace(/\n+/g, " ").slice(0, 600)}`,
      "",
      "**La imagen NO se vuelve a publicar aquí.** No se sancionó a nadie: es la descripción de un modelo — revisa la imagen.",
    ].filter(Boolean).join("\n")),
  };
  return {
    title: en ? "🖼️ Suspicious image" : "🖼️ Imagem suspeita",
    description: [
      mencao,
      `<@${userId}> · <#${canalId}>${messageId ? ` · \`${messageId}\`` : ""}`,
      `**${en ? "Score" : "Nota"}:** ${r.nota.toFixed(1)}/10 · **${en ? "Signals" : "Sinais"}:** ${r.categorias.map((c) => (en ? RECUSA_TXT[c]?.en : null) ?? c).concat(r.sinaisTexto).join(", ") || "—"}`,
      "",
      `> ${String(descricao).replace(/\n+/g, " ").slice(0, 600)}`,
      "",
      en ? "**The image is NOT reposted here.** Nothing was punished: this is a model's description — check the image."
        : "**A imagem NÃO é repostada aqui.** Nada foi punido: é a descrição de um modelo — confira a imagem.",
    ].filter(Boolean).join("\n"),
    // de propósito: sem `imagem`, sem `anexos` — o alerta nunca carrega a imagem
  };
}

// Fila de uma por vez: o modelo roda na mesma máquina, e num raid chegam
// muitas imagens juntas. Estourou, descarta (e registra) em vez de travar.
const fila = [];
let rodando = false;

// A mesma imagem (tamanho + dimensões) é analisada uma vez só a cada 30 min —
// no ataque de 2 out a mesma bandeira entrou na fila dezenas de vezes e
// estourou o limite (74 avisos de "fila cheia" no relatório).
// (P7, 12 nov 2026, R9) antes: a chave era só a digital (sem o servidor) e a imagem era marcada ANTES da
// fila e do modelo. A imagem analisada no servidor A não era analisada no B por 30 min (a staff do B
// nunca recebia o alerta), e com o modelo fora do ar ou a fila cheia o repost também era ignorado,
// calado. Agora: a chave leva o servidor; `vistas` só recebe a que o modelo de fato analisou; e a que
// espera na fila fica em `esperando` (é o que impede a mesma imagem de encher a fila, o caso de 2 out).
const VISTA_MS = 30 * 60_000, VISTAS_MAX = 5000;
const vistas = new Map();      // `${servidor}:${digital}` → quando foi ANALISADA
const esperando = new Set();   // as mesmas chaves, enquanto a imagem espera ou está no modelo
let descartadas = 0, ultimoAvisoFila = 0;
export function agendar(tarefa) {
  const agora = Date.now();
  const chave = tarefa.digital && !tarefa.digital.startsWith("?:") ? `${tarefa.ctx?.serverId ?? "?"}:${tarefa.digital}` : null;
  if (chave) {
    for (const [k, t] of vistas) if (agora - t > VISTA_MS) vistas.delete(k);
    if (vistas.has(chave) || esperando.has(chave)) return false;
  }
  if (fila.length >= FILA_MAX) {
    descartadas++;
    if (agora - ultimoAvisoFila > 60_000) {   // um aviso por minuto, com a soma — não um por imagem
      console.warn(`[IMAGEM] fila cheia (${FILA_MAX}) — ${descartadas} imagem(ns) não analisada(s) no último minuto`);
      descartadas = 0; ultimoAvisoFila = agora;
    }
    return false;
  }
  if (chave) esperando.add(chave);
  fila.push({ ...tarefa, chave });
  if (!rodando) void processar();
  return true;
}

async function processar() {
  rodando = true;
  while (fila.length) {
    const t = fila.shift();
    try {
      // só a imagem que o modelo descreveu conta como vista (erro ou modelo fora: o repost é analisado)
      if (await analisarUma(t) && t.chave) {
        vistas.set(t.chave, Date.now());
        if (vistas.size > VISTAS_MAX) vistas.delete(vistas.keys().next().value);
      }
    } catch (e) { console.error("[IMAGEM]", e?.message ?? e); }
    finally { if (t.chave) esperando.delete(t.chave); }
  }
  rodando = false;
}
// Só para testes
export function _zerar() { vistas.clear(); esperando.clear(); fila.length = 0; descartadas = 0; ultimoAvisoFila = 0; }

// → true se o modelo descreveu a imagem (com ou sem alerta); false se não deu para analisar
async function analisarUma({ ctx, userId, canalId, messageId, url, aoPontuar = null }) {
  const j = await modelo.descreverImagem(url);
  if (j?.erro || !j?.descricao) { console.warn(`[IMAGEM] ${userId}: ${j?.erro ?? "sem descrição"}`); return false; }
  const r = pontuarDescricao(j.descricao, { riscoModelo: j.riscoModelo, recusou: j.recusou === true });
  // (13 nov 2026, P7b) a amostra diária do dono (quem agenda passa `aoPontuar`: automod-engine.js) — só mede; erro aqui nunca tira o alerta
  if (typeof aoPontuar === "function") await Promise.resolve().then(() => aoPontuar(r)).catch((e) => console.error("[IMAGEM] amostra:", e?.message ?? e));
  console.log(`[IMAGEM] ${userId} nota ${r.nota.toFixed(1)} [${r.categorias.join(",")}] ${r.alertar ? "→ ALERTA" : ""}`);
  if (!r.alertar) return true;
  // Aponta quem e onde: o aviso sem ponteiro não deixa ninguém agir.
  relatorioHora.evento(ctx.serverId, "imagem",
    `Imagem suspeita (${r.categorias.join(", ")}) — <@${userId}> em <#${canalId}>${messageId ? ` (msg ${messageId})` : ""}`);
  // A descrição do modelo fica no log do container: é a única forma de
  // conferir depois se o alerta foi certo (o relatório de 27/09 não permitia).
  console.log(`[IMAGEM] descrição (${userId} em ${canalId}): ${String(j.descricao).replace(/\s+/g, " ").slice(0, 500)}`);
  const destino = await canalDaStaff(ctx);   // só canal da staff DESTE servidor
  if (!destino) {
    // Antes: sumia calado. Um alerta sem canal para avisar TEM de aparecer no log.
    console.warn(`[IMAGEM] alerta NÃO entregue: servidor ${ctx.serverId} sem canal de alerta do sentinela nem de log`);
    return true;
  }
  const embed = montarAlerta({
    userId, canalId, messageId, descricao: j.descricao, r,
    staff: ctx.config?.acesso?.cargosStaff ?? [], lang: idiomaDe(ctx),
  });
  await ctx.sendEmbed(destino, { ...embed, colour: ctx.COR?.aviso });
  return true;
}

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
import * as contadores from "../core/contadores.js";   // (P8) o que o dono vê: só números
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

// ── A visão leve: sem LLM (25 nov 2026, P8) ─────────────────────────────────
// Decisão do dono: a descrição do modelo de visão (~30 s por imagem, e um LLM) dá lugar a dois
// classificadores pequenos de CPU, medidos na bateria nas imagens dele: o de nudez (`nsfw`) e a
// torre com uma "cabeça" por alvo (sexual, gore, símbolo de ódio…). O ia-servico dá as notas
// (rota /classificar-imagem); aqui sai a decisão, que continua a mesma de sempre: SÓ avisa a staff.
//   • cada cabeça traz o veredito da medição (`acao`): "nenhuma" = não serviu, fica calada;
//     "confirmar" ou "sozinho" = alerta a partir do limiar de confirmação do arquivo;
//   • o classificador de nudez alerta a partir de NSFW_LIMIAR (0,5), com ou sem cabeça;
//   • `concordam` = a cabeça de sexual passou do limiar "sozinho" E o de nudez também marcou: dois
//     modelos diferentes dizendo o mesmo. Hoje isso só muda o texto do alerta (nada é apagado nem
//     punido sozinho: num servidor adulto a imagem pode ser permitida — quem decide é a staff).
//
// (25 nov 2026, decisão do dono) TODAS as contas são analisadas — conta antiga também é roubada —, e o
// rigor vem do mesmo sistema de confiança do sentinela de texto (confianca.js: tempo de conta, faixa por
// nível ou tempo no servidor, onda de contas novas):
//   • rigor "alto" (conta criada hoje, recém-chegado, conhecido, conta nova em onda): os limiares de
//     CONFIRMAÇÃO da medição (pegam ~90% do alvo; algum alerta à toa) e nudez a partir de 0,5;
//   • rigor "normal" (quem já tem tempo de casa): só o limiar "SOZINHO" de cada cabeça (o que, na medição,
//     não marcou NENHUMA imagem livre) e nudez só a partir de 0,9. Cabeça sem limiar "sozinho" fica calada.
// Sem isso, analisar todo mundo encheria a staff de alerta à toa (símbolo de ódio: 4% das imagens comuns
// no limiar de confirmação).
export const NSFW_LIMIAR = 0.5, NSFW_LIMIAR_NORMAL = 0.9;
export const RIGORES = Object.freeze(["alto", "normal"]);
// → "alto" | "normal" para esta pessoa neste servidor (a mesma conta do limiar do sentinela de texto)
export function rigorDe(config, serverId, userId, entrouEm = null, agora = Date.now()) {
  if (confianca.contaNova(serverId, userId, agora)) return "alto";
  const BASE = 6;
  const { limiar } = confianca.limiarPara(serverId, userId, BASE, { ativo: config?.automod?.antiScam?.porAntiguidade !== false,
    xpAtivo: config?.xp?.enabled === true, entrouEm, agora });
  return limiar - BASE <= -0.5 ? "alto" : "normal";
}
const ROTULO_DO_ALVO = { "sexual-nudez": "sexual", "simbolo-odio": "odio" };
const num01 = (x) => (typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1 ? x : null);
export function decidirLeve(j, { rigor = "alto" } = {}) {
  const normal = rigor === "normal";
  const corteNudez = normal ? NSFW_LIMIAR_NORMAL : NSFW_LIMIAR;
  const nsfw = num01(j?.nsfw) ?? 0;
  const notas = [], categorias = [];
  let maior = nsfw, concordam = false;
  const marcar = (rotulo) => { if (!categorias.includes(rotulo)) categorias.push(rotulo); };
  for (const [id, a] of Object.entries(j?.alvos && typeof j.alvos === "object" ? j.alvos : {}).slice(0, 16)) {
    const p = num01(a?.p);
    if (p === null || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(id)) continue;
    const rotulo = ROTULO_DO_ALVO[id] ?? id;
    if (a.acao !== "sozinho" && a.acao !== "confirmar") continue;   // "nenhuma": a medição disse que não serve
    notas.push(`${rotulo} ${p.toFixed(2)}`);
    maior = Math.max(maior, p);
    const sozinho = num01(a.sozinho), confirmacao = num01(a.confirmacao);
    // normal: o limiar "sozinho" (nunca abaixo do de confirmação); alto: o de confirmação
    const corte = normal ? (sozinho === null ? null : Math.max(sozinho, confirmacao ?? 0)) : confirmacao;
    if (corte !== null && p >= corte) marcar(rotulo);
    if (rotulo === "sexual" && a.acao === "sozinho" && sozinho !== null && p >= sozinho && nsfw >= NSFW_LIMIAR) concordam = true;
  }
  notas.push(`nudez ${nsfw.toFixed(2)}`);
  if (nsfw >= corteNudez) marcar("sexual");
  const alertar = categorias.length > 0;
  const nota = alertar ? Math.max(ALERTA, 10 * maior) : Math.min(ALERTA - 0.1, 10 * maior);
  return { nota: Math.min(10, nota), alertar, categorias, sinaisTexto: [], notas, concordam, rigor: normal ? "normal" : "alto" };
}
// Qual visão olha a imagem: IMAGEM_VISAO=auto (padrão: a leve; sem ela pronta, o modelo de visão, se
// houver) · leve (só a leve) · llm (só o modelo de visão, como antes do P8)
export function modoDaVisao() {
  const m = String(process.env.IMAGEM_VISAO ?? "").trim().toLowerCase();
  return m === "leve" || m === "llm" ? m : "auto";
}
// (24 dez 2026, P10) O modelo de visão (LLM) pode olhar esta imagem? No `llm`, sempre (quem pediu, quer); no
// `auto`, só se houver um modelo de visão configurado — sem ele (o padrão) o `auto` nunca chama o LLM.
// Antes: o `auto` chamava a rota do modelo de visão mesmo sem modelo, só para receber o erro.
export const podeUsarLLM = (modo = modoDaVisao()) => modo === "llm" || (modo === "auto" && !!modelo.modeloVisao());
// (24 dez 2026, P10) Quem olha UMA imagem, numa fonte só — a imagem em mensagem (`analisarUma`) e a foto de
// perfil (avatar.js) fazem a mesma escolha: primeiro a visão leve (sem LLM); com as cabeças do dono ela decide
// sozinha. Sem ela pronta, ou sem cabeça nenhuma, o modelo de visão — só se ele puder ser usado (`podeUsarLLM`);
// se não houver, vale o que a leve deu (só a nota de nudez).
//   → { leve } (as notas dos classificadores) | { descricao } (a resposta do modelo de visão) | { erro }
export async function olharImagem(url, { modo = modoDaVisao() } = {}) {
  let leve = null;
  if (modo !== "llm" && modelo.visaoLeve()) {
    const c = await modelo.classificarImagem(url).catch(() => null);   // serviço fora do ar: segue para o modelo de visão
    if (c && !c.erro && typeof c.nsfw === "number") leve = c;
    else if (c?.erro && c.codigo !== "indisponivel") console.warn(`[IMAGEM] visão leve: ${String(c.erro).slice(0, 120)}`);
  }
  if (leve && (modo === "leve" || Object.keys(leve.alvos ?? {}).length > 0)) return { leve };
  if (podeUsarLLM(modo)) {
    const d = await modelo.descreverImagem(url);
    if (d?.descricao && !d.erro) return { descricao: d };
    if (!leve) return { erro: String(d?.erro ?? "sem descrição").slice(0, 120) };
  }
  return leve ? { leve } : { erro: null };
}

// Quem é analisado. (25 nov 2026, decisão do dono) antes: só conta nova (ou qualquer conta de < 7 dias
// durante uma onda), ou todo mundo com `automod.antiImagem.todos` — o modelo de visão (LLM) pesava. agora:
// com a visão leve (~0,1 s por imagem), TODAS as contas, com o rigor do `rigorDe`. Só com o modelo de
// visão (IMAGEM_VISAO=llm ou VISAO_LEVE=0), a regra antiga continua valendo.
export function deveAnalisar(config, serverId, userId) {
  const cfg = config?.automod?.antiImagem ?? {};
  if (cfg.enabled === false || !modelo.temVisaoDeImagem()) return false;   // (P8) a leve OU o modelo de visão
  if (modelo.visaoLeve() && modoDaVisao() !== "llm") return true;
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
// (25 nov 2026, P8) `descricao` nula = visão leve: não há descrição, vão as notas dos classificadores (`r.notas`)
export function montarAlerta({ userId, canalId, messageId, descricao, r, staff = [], lang = "pt" }) {
  const en = lang === "en";
  const mencao = staff.map((id) => `<%${id}>`).join(" ");
  if (descricao == null) {
    const T = (pt, i, es) => (lang === "es" ? es : en ? i : pt);
    const corpo = [
      mencao,
      `<@${userId}> · <#${canalId}>${messageId ? ` · \`${messageId}\`` : ""}`,
      `**${T("Nota", "Score", "Nota")}:** ${r.nota.toFixed(1)}/10 · **${T("Sinais", "Signals", "Señales")}:** ${r.categorias.join(", ") || "—"}`,
      `**${T("Classificadores", "Classifiers", "Clasificadores")}:** ${(r.notas ?? []).join(" · ") || "—"}${r.concordam ? ` · ${T("os dois modelos concordam", "both models agree", "los dos modelos coinciden")}` : ""}`,
      "",
      T("**A imagem NÃO é repostada aqui.** Nada foi punido: é a nota de um classificador automático, sem descrição — confira a imagem.",
        "**The image is NOT reposted here.** Nothing was punished: this is an automatic classifier's score, with no description — check the image.",
        "**La imagen NO se vuelve a publicar aquí.** No se sancionó a nadie: es la nota de un clasificador automático, sin descripción — revisa la imagen."),
    ].filter(Boolean).join("\n");
    const titulo = T("🖼️ Imagem suspeita", "🖼️ Suspicious image", "🖼️ Imagen sospechosa");
    return lang === "es" ? { title: trechoPronto(titulo), description: trechoPronto(corpo) } : { title: titulo, description: corpo };
  }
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
let descartadas = 0, ultimoAvisoFila = 0, ultimoAvisoSemVisao = 0;
const FAXINA_MS = 60_000;
let ultimaFaxina = 0;          // quando `vistas` foi varrido pela última vez
export function agendar(tarefa) {
  const agora = Date.now();
  // (25 nov 2026) a chave leva o rigor: a imagem que não apitou para um veterano (limiar mais alto) é analisada
  // de novo quando vem de uma conta nova
  const chave = tarefa.digital && !tarefa.digital.startsWith("?:") ? `${tarefa.ctx?.serverId ?? "?"}:${tarefa.rigor === "normal" ? "n" : "a"}:${tarefa.digital}` : null;
  if (chave) {
    // (23 dez 2026) antes: cada imagem percorria `vistas` inteiro (até 5000) para tirar as vencidas.
    // agora: a faxina roda no máximo uma vez por minuto, e a chave da vez é conferida pela própria data
    // (a vencida que ainda não foi varrida não conta como vista: o resultado é o mesmo de antes).
    if (!(agora - ultimaFaxina < FAXINA_MS)) {
      ultimaFaxina = agora;
      for (const [k, t] of vistas) if (agora - t > VISTA_MS) vistas.delete(k);
    }
    const vistaEm = vistas.get(chave);
    if (vistaEm !== undefined && agora - vistaEm > VISTA_MS) vistas.delete(chave);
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
export function _zerar() { vistas.clear(); esperando.clear(); fila.length = 0; descartadas = 0; ultimoAvisoFila = 0; ultimaFaxina = 0; ultimoAvisoSemVisao = 0; }

// → true se o modelo descreveu a imagem (com ou sem alerta); false se não deu para analisar
async function analisarUma({ ctx, userId, canalId, messageId, url, rigor = "alto" }) {
  // (25 nov 2026, P8) primeiro a visão leve (sem LLM). Com as cabeças do dono ela decide sozinha. Sem ela
  // pronta (modelos a caminho, desligada) ou sem cabeça nenhuma, tenta a descrição do modelo de visão, como
  // antes; se também não houver, vale o que a leve deu (só a nota de nudez).
  // (24 dez 2026, P10) a escolha saiu daqui para o `olharImagem` (a foto de perfil usa a mesma). antes: no `auto`,
  // sem a leve pronta, a rota do modelo de visão era chamada mesmo sem modelo nenhum, só para devolver o erro
  const o = await olharImagem(url);
  let j = null, r = null;
  if (o.leve) r = decidirLeve(o.leve, { rigor });
  else if (o.descricao) { j = o.descricao; r = pontuarDescricao(j.descricao, { riscoModelo: j.riscoModelo, recusou: j.recusou === true }); }
  else if (o.erro) { console.warn(`[IMAGEM] não analisada: ${o.erro}`); return false; }
  else {
    // sem a leve pronta e sem modelo de visão: a imagem não foi vista — um aviso por minuto, sem pessoa nem canal
    const agora = Date.now();
    if (agora - ultimoAvisoSemVisao > 60_000) { ultimoAvisoSemVisao = agora; console.warn("[IMAGEM] não analisada: a visão leve não está pronta (modelos a caminho ou indisponível) e nenhum modelo de visão pode ser usado"); }
    return false;
  }
  // (25 nov 2026, P8) antes: uma linha de log por imagem analisada, com o ID de quem enviou. A PRIVACIDADE diz
  // que a imagem que não apita não deixa registro "nem no log": agora só a que apita, e sem pessoa.
  if (!r.alertar) return true;
  console.log(`[IMAGEM] nota ${r.nota.toFixed(1)} [${r.categorias.join(",")}] ${j ? "" : "(leve) "}→ ALERTA`);
  // (P8, 24 nov 2026) O relatório do dono recebe só o TIPO do evento (sem pessoa, canal nem mensagem), e a
  // descrição do modelo não vai mais ao log do container (a máquina do dono): quem confere o alerta é a
  // staff DESTE servidor, que recebe a descrição no próprio alerta. Antes: o título levava <@pessoa>,
  // <#canal> e o ID da mensagem, e a descrição da imagem ficava no log.
  relatorioHora.evento(ctx.serverId, "imagem", `Imagem suspeita (${r.categorias.join(", ")})`);
  const destino = await canalDaStaff(ctx);   // só canal da staff DESTE servidor
  if (!destino) {
    // Antes: sumia calado. Um alerta sem canal para avisar TEM de aparecer no log.
    console.warn(`[IMAGEM] alerta NÃO entregue: servidor ${ctx.serverId} sem canal de alerta do sentinela nem de log`);
    return true;
  }
  const embed = montarAlerta({
    userId, canalId, messageId, descricao: j ? j.descricao : null, r,
    staff: ctx.config?.acesso?.cargosStaff ?? [], lang: idiomaDe(ctx),
  });
  await ctx.sendEmbed(destino, { ...embed, colour: ctx.COR?.aviso });
  contadores.contar(ctx.serverId, "imagem", "alertadas");   // (P8) o dono vê só o número
  return true;
}

#!/usr/bin/env node
// benchmark.mjs — o que o bot processa, quanto custa e que erros dá (26 nov 2026, P9).
//
// Pedido do dono: "uma espécie de benchmark para ver o que está sendo processado, quanto de recurso
// consome e possíveis erros", para decidir a otimização medindo (R11: medir antes de otimizar) e para
// comparar máquinas (MiniPC × workstation × VPS).
//
// Roda DENTRO do contêiner (chamado pelo scripts/benchmark.sh, que roda na máquina). Modos:
//   processos   uma amostra de cada processo do contêiner (RSS, tempo de CPU), lida de /proc     → JSON
//   logs        lê o log do contêiner pela entrada e devolve só CONTAGENS e erros mascarados     → JSON
//   disco       o tamanho do que está no volume (banco, modelos, vozes…), sem abrir nada        → JSON
//   contadores  os números da moderação dos últimos 7 dias, por detector e desfecho, SEM servidor → JSON
//   sintetico   mede a velocidade desta máquina: sentinela de texto, classificador, hash e a visão
//               leve de imagem (se os modelos já estiverem no volume), com textos e imagens DE MENTIRA → JSON
//   relatorio   junta tudo (pela entrada) num relatório em Markdown
//
// Privacidade (P8): nada daqui lê conteúdo de usuário. O modo `logs` só conta linhas por etiqueta e
// agrupa as de erro depois de mascarar IDs, pseudônimos, links e números; o `contadores` soma os
// servidores (nem o ID deles sai); o `sintetico` usa frases e imagens inventadas aqui.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arred = (x, c = 1) => (Number.isFinite(x) ? Math.round(x * 10 ** c) / 10 ** c : null);
const MB = (bytes) => arred(bytes / 1048576, 1);
export const percentil = (ordenado, p) => (ordenado.length ? ordenado[Math.min(ordenado.length - 1, Math.max(0, Math.ceil(p * ordenado.length) - 1))] : null);
export function resumo(valores) {
  const v = valores.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return { n: 0 };
  return { n: v.length, min: v[0], mediana: percentil(v, 0.5), p95: percentil(v, 0.95), max: v.at(-1), media: v.reduce((a, b) => a + b, 0) / v.length };
}

// ── processos ───────────────────────────────────────────────────────────────
// Que processo é qual, pelo comando (sem depender de `ps`, que a imagem slim pode não ter)
// (P10) A partir de quanto o processo do LLM conta como "com modelo carregado" (MB de RAM, no pico da janela)
export const LLM_CARREGADO_MB = 200;
export function papelDe(cmd) {
  const c = String(cmd);
  if (/benchmark\.mjs/.test(c)) return null;                    // a própria medição não entra
  if (/llama-server|llama-swap/.test(c)) return "modelo de linguagem (LLM)";
  if (/ia-servico|(^|\s)servidor\.js/.test(c) && !/voz/.test(c)) return "serviço de IA (imagem, hash)";
  if (/voz-servico|voz\.js/.test(c)) return "serviço de voz";
  if (/main\.js/.test(c)) return "bot";
  if (/iniciar\.js/.test(c)) return "supervisor (iniciar.js)";
  if (/yt-dlp|ffmpeg|piper/.test(c)) return "voz/música (ffmpeg, yt-dlp, piper)";
  return "outro";
}
export function lerProcessos(proc = "/proc") {
  const out = [];
  for (const d of fs.readdirSync(proc)) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const cmd = fs.readFileSync(path.join(proc, d, "cmdline"), "utf8").replace(/\0/g, " ").trim();
      if (!cmd) continue;
      const papel = papelDe(cmd);
      if (!papel) continue;
      const status = fs.readFileSync(path.join(proc, d, "status"), "utf8");
      const rssKb = Number(/^VmRSS:\s+(\d+)/m.exec(status)?.[1] ?? 0);
      const threads = Number(/^Threads:\s+(\d+)/m.exec(status)?.[1] ?? 0);
      const stat = fs.readFileSync(path.join(proc, d, "stat"), "utf8");
      const campos = stat.slice(stat.lastIndexOf(")") + 2).split(" ");      // depois do "(comm)"
      const ticks = Number(campos[11]) + Number(campos[12]);                 // utime + stime
      out.push({ pid: Number(d), papel, rssMb: MB(rssKb * 1024), ticks, threads });
    } catch { /* o processo acabou entre a lista e a leitura: sai da amostra */ }
  }
  return { t: Date.now(), processos: out };
}

// ── logs ────────────────────────────────────────────────────────────────────
// Só contagem por etiqueta e erros agrupados. O que identifica alguém é mascarado ANTES de agrupar.
export function mascarar(linha) {
  return String(linha)
    .replace(/https?:\/\/\S+/g, "<link>")
    .replace(/<[@#%][^>\s]{1,40}>/g, "<menção>")
    .replace(/\b[0-9A-HJKMNP-TV-Z]{26}\b/g, "<id>")           // ULID (pessoa, servidor, canal, mensagem)
    .replace(/~[0-9a-f]{6,16}\b/g, "<pseudônimo>")
    .replace(/\/(?:home|data|app|tmp|var|root)\/\S*/g, "<caminho>")
    .replace(/\b\d+(?:[.,]\d+)?\b/g, "N")
    .replace(/\s+/g, " ").trim().slice(0, 160);
}
const RE_ERRO = /\[(?:ERRO|FATAL|ERROR)\]|\b(?:Error|TypeError|RangeError|ReferenceError|SyntaxError):|Unhandled|ECONN\w+|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|EPIPE|SQLITE_\w+|out of memory|heap limit|Killed\b|OOM/;
const RE_AVISO = /\bn[aã]o consegui\b|\bfalhou\b|\bindispon[ií]vel\b|sem resposta|\btimeout\b|recusad[oa]s?\b/i;
export function resumirLogs(texto) {
  const etiquetas = new Map(), erros = new Map(), avisos = new Map(), ram = [];
  let linhas = 0, reinicios = 0;
  for (const cru of String(texto).split("\n")) {
    const l = cru.replace(/^\S+T\S+Z\s+/, "");                  // carimbo do `docker logs -t`, se houver
    if (!l.trim()) continue;
    linhas++;
    const tag = /^\[([A-Za-zÀ-ÿ0-9 _-]{2,24})\]/.exec(l)?.[1];
    if (tag) etiquetas.set(tag, (etiquetas.get(tag) ?? 0) + 1);
    const vivo = /^\[VIVO\].*RAM (\d+)\s*MB/.exec(l);
    if (vivo) ram.push(Number(vivo[1]));
    if (/^\[BOOT\]|bot (?:online|conectado)|Banco aberto em/i.test(l)) reinicios += /Banco aberto em/.test(l) ? 1 : 0;
    const alvo = RE_ERRO.test(l) ? erros : RE_AVISO.test(l) ? avisos : null;
    if (alvo) { const k = mascarar(l); alvo.set(k, (alvo.get(k) ?? 0) + 1); }
  }
  const topo = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([texto, vezes]) => ({ vezes, texto }));
  return { linhas, etiquetas: topo(etiquetas, 40).map((x) => ({ etiqueta: x.texto, linhas: x.vezes })), erros: topo(erros, 20), totalErros: [...erros.values()].reduce((a, b) => a + b, 0),
    avisos: topo(avisos, 15), totalAvisos: [...avisos.values()].reduce((a, b) => a + b, 0), aberturasDoBanco: reinicios, ramDoBotMb: resumo(ram) };
}

// ── disco ───────────────────────────────────────────────────────────────────
function tamanho(p, teto = 20000) {
  let total = 0, n = 0;
  const pilha = [p];
  while (pilha.length && n < teto) {
    const x = pilha.pop();
    let st; try { st = fs.lstatSync(x); } catch { continue; }
    n++;
    // (23 dez 2026) antes: uma pasta enorme entrava inteira na pilha antes de o teto agir; agora: a pilha para no teto
    if (st.isDirectory()) { try { for (const f of fs.readdirSync(x)) { if (pilha.length >= teto) break; pilha.push(path.join(x, f)); } } catch { /* sem permissão: fora da conta */ } }
    else if (st.isFile()) total += st.size;
  }
  return total;
}
export function disco(dir = process.env.DB_PATH ? path.dirname(process.env.DB_PATH) : "/data") {
  let itens = [];
  try { itens = fs.readdirSync(dir).map((f) => ({ nome: f, mb: MB(tamanho(path.join(dir, f))) })).sort((a, b) => b.mb - a.mb); } catch { return { erro: "não consegui ler o volume" }; }
  return { totalMb: arred(itens.reduce((a, b) => a + b.mb, 0), 1), itens: itens.slice(0, 20) };
}

// ── contadores (os números da moderação, sem servidor) ──────────────────────
export async function contadores(arquivo = process.env.DB_PATH) {
  if (!arquivo || !fs.existsSync(arquivo)) return { erro: "sem o banco (DB_PATH)" };
  const { DatabaseSync } = await import("node:sqlite");
  let db;
  try {
    db = new DatabaseSync(arquivo, { readOnly: true });                   // só leitura: o bot segue escrevendo
    const desde = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10);
    const linhas = db.prepare("SELECT detector, evento, SUM(n) AS n, COUNT(DISTINCT serverId) AS servidores FROM contadores_moderacao WHERE dia >= ? GROUP BY detector, evento ORDER BY detector, evento").all(desde);
    const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((r) => r.name);
    const maiores = tabelas.map((t) => { try { return { tabela: t, linhas: db.prepare(`SELECT COUNT(*) AS n FROM "${t.replace(/"/g, "")}"`).get().n }; } catch { return null; } })
      .filter(Boolean).sort((a, b) => b.linhas - a.linhas).slice(0, 12);
    return { desde, porDetector: linhas.map((l) => ({ ...l })), maioresTabelas: maiores };
  } catch (e) { return { erro: `não consegui ler os contadores (${String(e?.code ?? e?.message ?? e).slice(0, 60)})` }; }
  finally { try { db?.close(); } catch { /* já fechado */ } }
}

// ── sintético ───────────────────────────────────────────────────────────────
// Frases inventadas aqui (nada de usuário): conversa comum, golpe, convite, ódio, texto longo, três idiomas.
const FRASES = [
  "bom dia pessoal, alguém joga hoje à noite?", "terminei o trabalho, agora vou ver o filme que vocês indicaram", "qual o melhor teclado mecânico até 300 reais?",
  "kkkkk não acredito que ele errou aquele pênalti", "alguém me ajuda com esse erro no python? TypeError na linha 12", "o servidor de minecraft caiu de novo, reinicia aí",
  "good morning everyone, anyone up for a match tonight?", "I finally finished the report, time for some coffee", "does anyone know a good open source video editor for linux?",
  "buenos días, ¿alguien quiere jugar esta noche?", "acabo de terminar el trabajo, voy a ver la película que recomendaron", "¿cuál es la mejor distro para empezar?",
  "GANHE NITRO GRÁTIS!!! clique aqui https://exemplo-nitro-gratis.com/resgate e faça login com sua conta", "investi 100 e recebi 5000 em 2 dias, chama no privado que eu ensino o método, vagas limitadas",
  "free steam gift card, claim now at https://steam-gifts-claim.example/login before it expires", "manda mensagem no zap 11 9 9999 0000 que eu passo o esquema do pix em dobro",
  "entrem no meu servidor https://stt.gg/abcdefgh tem sorteio todo dia", "vendo contas hackeadas baratinho, pagamento só em cripto, chama dm",
  "você é um lixo e devia sumir daqui, ninguém te suporta", "vou descobrir onde você mora e você vai se arrepender",
  "hoje eu queria falar um pouco sobre como foi a minha semana: começou meio parada, depois o trabalho apertou, tive duas reuniões longas, consegui entregar o que faltava e ainda sobrou tempo para ir ao mercado e cozinhar algo decente. ".repeat(3),
  "a".repeat(30) + " " + "б".repeat(30) + " مرحبا بالجميع كيف حالكم اليوم", "@everyone @everyone @everyone olha isso", "e aí", "?", "https://exemplo.com/artigo-sobre-linux",
];
async function medirTexto(segundos) {
  const r = { frases: FRASES.length };
  try {
    const t0 = performance.now();
    const sc = await import(pathToFileURL(path.join(RAIZ, "modulos/moderacao/scorecard.js")).href);
    r.cargaMs = arred(performance.now() - t0, 0);
    for (let i = 0; i < 200; i++) sc.analisarConteudo(FRASES[i % FRASES.length], { rate: 1, repetidas: 1 });    // aquecimento
    const tempos = [], fim = performance.now() + segundos * 1000;
    let n = 0, sinalizadas = 0;
    while (performance.now() < fim) {
      const f = FRASES[n % FRASES.length], a = performance.now();
      const o = sc.analisarConteudo(f, { rate: 1, repetidas: 1 });
      tempos.push(performance.now() - a); n++;
      if ((o?.nota ?? o?.score ?? 0) >= 6) sinalizadas++;
    }
    const s = resumo(tempos);
    Object.assign(r, { mensagens: n, porSegundo: arred(n / segundos, 0), msMediana: arred(s.mediana, 3), msP95: arred(s.p95, 3), msMax: arred(s.max, 2), sinalizadasPct: arred(100 * sinalizadas / n, 1) });
    try {
      const cl = await import(pathToFileURL(path.join(RAIZ, "modulos/moderacao/classificador-texto.js")).href);
      const tc = [];
      let ativo = false;
      for (let i = 0; i < 2000; i++) { const a = performance.now(); const o = cl.classesAcima?.(FRASES[i % FRASES.length]); tc.push(performance.now() - a); if (o) ativo = true; }
      const c = resumo(tc);
      const est = cl.estado?.() ?? {};
      r.classificador = { instalado: ativo || (est.pesos ?? 0) > 0, msMediana: arred(c.mediana, 3), msP95: arred(c.p95, 3) };
    } catch (e) { r.classificador = { erro: String(e?.message ?? e).slice(0, 80) }; }
  } catch (e) { r.erro = String(e?.message ?? e).slice(0, 120); }
  return r;
}
async function medirImagem(n) {
  const r = {};
  const dir = process.env.VISAO_LEVE_DIR || (process.env.DB_PATH ? path.join(path.dirname(process.env.DB_PATH), "visao-leve") : "");
  if (!dir || !fs.existsSync(path.join(dir, "modelos"))) return { pulado: "os modelos da visão leve ainda não estão no volume (a primeira imagem analisada pelo bot os baixa)" };
  process.env.VISAO_LEVE_DIR = dir; process.env.VISAO_LEVE_BAIXAR = "0";       // medir nunca baixa nada
  try {
    const { sharp } = await import(pathToFileURL(path.join(RAIZ, "ia-servico/ferramentas/ver-imagem.js")).href);
    const leve = await import(pathToFileURL(path.join(RAIZ, "ia-servico/ferramentas/visao-leve.js")).href);
    const S = await sharp();
    const imagens = [];
    for (let i = 0; i < 6; i++) {                                              // imagens de mentira: ruído e cor chapada
      const lado = 512 + 128 * (i % 3), dados = Buffer.alloc(lado * lado * 3);
      for (let k = 0; k < dados.length; k++) dados[k] = i % 2 ? (k * 31 + i * 17) & 255 : (i * 40) & 255;
      imagens.push(await S(dados, { raw: { width: lado, height: lado, channels: 3 } }).jpeg({ quality: 85 }).toBuffer());
    }
    const antes = process.memoryUsage().rss;
    const t0 = performance.now();
    const primeira = await leve.classificarBuffer(imagens[0]);
    if (primeira?.erro) return { pulado: String(primeira.erro).slice(0, 120) };
    r.primeiraMs = arred(performance.now() - t0, 0);                            // inclui carregar os dois modelos
    const tempos = [];
    let pico = process.memoryUsage().rss;
    for (let i = 0; i < n; i++) { const a = performance.now(); await leve.classificarBuffer(imagens[i % imagens.length]); tempos.push(performance.now() - a); pico = Math.max(pico, process.memoryUsage().rss); }
    const s = resumo(tempos), e = leve.estado();
    Object.assign(r, { imagens: n, msMediana: arred(s.mediana, 0), msP95: arred(s.p95, 0), porSegundo: arred(1000 / s.media, 1), ramAntesMb: MB(antes), ramPicoMb: MB(pico), ramDosModelosMb: MB(pico - antes),
      threads: Number(process.env.VISAO_LEVE_THREADS) || 2, alvos: (e.cabecas ?? []).map((c) => `${c.id} (${c.acao})`), cabecas: e.cabecasErro ?? "ok" });
    try {
      const h = await import(pathToFileURL(path.join(RAIZ, "ia-servico/ferramentas/hash-imagem.js")).href);
      const th = [];
      for (let i = 0; i < 30; i++) { const a = performance.now(); await h.hashDoBuffer(imagens[i % imagens.length]); th.push(performance.now() - a); }
      r.hashMsMediana = arred(resumo(th).mediana, 1);
    } catch { /* sem o hash: a medição da visão já vale */ }
    await leve._zerar?.();
  } catch (e) { r.erro = String(e?.message ?? e).slice(0, 120); }
  return r;
}
export async function sintetico({ segundos = 3, imagens = 40, semImagem = false } = {}) {
  const cpus = os.cpus();
  const maquina = { cpu: cpus[0]?.model?.trim() ?? "?", nucleos: cpus.length, ramTotalMb: MB(os.totalmem()), ramLivreMb: MB(os.freemem()), node: process.version, arquitetura: process.arch, carga1min: arred(os.loadavg()[0], 2) };
  let limiteMb = null;
  try { const v = fs.readFileSync("/sys/fs/cgroup/memory.max", "utf8").trim(); if (v !== "max") limiteMb = MB(Number(v)); } catch { /* sem cgroup v2: sem limite conhecido */ }
  const texto = await medirTexto(segundos);
  const imagem = semImagem ? { pulado: "pedido (--sem-imagem)" } : await medirImagem(imagens);
  return { quando: new Date().toISOString(), maquina: { ...maquina, limiteDoConteinerMb: limiteMb }, texto, imagem };
}

// ── relatório ───────────────────────────────────────────────────────────────
const tab = (cab, linhas) => (linhas.length ? [`| ${cab.join(" | ")} |`, `|${cab.map(() => "---").join("|")}|`, ...linhas.map((l) => `| ${l.map((x) => (x ?? "—")).join(" | ")} |`)].join("\n") : "_nada_");
export function relatorio({ host = {}, stats = [], amostras = [], logs = null, discoJ = null, cont = null, sint = null, minutos = null }) {
  const L = [];
  const m = sint?.maquina ?? {};
  L.push(`# Benchmark do bot — ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, "");
  L.push(`**Máquina:** ${host.cpu ?? m.cpu ?? "?"} · ${host.nucleos ?? m.nucleos ?? "?"} núcleo(s) · ${host.ramMb ?? m.ramTotalMb ?? "?"} MB de RAM · ${m.arquitetura ?? "?"} · Node ${m.node ?? "?"}`);
  L.push(`**Contêiner:** ${host.conteiner ?? "?"} · no ar desde ${host.desde ?? "?"} · reinícios: ${host.reinicios ?? "?"} · morto por falta de memória: ${host.oom ?? "?"}${m.limiteDoConteinerMb ? ` · limite de ${m.limiteDoConteinerMb} MB` : ""}`);
  if (minutos) L.push(`**Janela observada:** ${minutos} min, ${amostras.length} amostra(s)`);
  L.push("", "> Nada aqui tem conteúdo de usuário: são contagens, tempos e mensagens de erro com IDs, links e números mascarados.", "");

  // 1. processos
  L.push("## 1. Recursos por processo (bot em uso real)", "");
  const porPapel = new Map();
  for (let i = 0; i < amostras.length; i++) {
    const a = amostras[i], ant = amostras[i - 1];
    const soma = new Map();
    for (const p of a.processos ?? []) { const s = soma.get(p.papel) ?? { rss: 0, ticks: 0, n: 0, threads: 0 }; s.rss += p.rssMb; s.ticks += p.ticks; s.n++; s.threads += p.threads; soma.set(p.papel, s); }
    const somaAnt = new Map();
    for (const p of ant?.processos ?? []) somaAnt.set(p.papel, (somaAnt.get(p.papel) ?? 0) + p.ticks);
    for (const [papel, s] of soma) {
      const r = porPapel.get(papel) ?? { rss: [], cpu: [], n: 0, threads: 0 };
      r.rss.push(s.rss); r.n = Math.max(r.n, s.n); r.threads = Math.max(r.threads, s.threads);
      if (ant && somaAnt.has(papel) && a.t > ant.t && s.ticks >= somaAnt.get(papel)) r.cpu.push(100 * ((s.ticks - somaAnt.get(papel)) / 100) / ((a.t - ant.t) / 1000));   // 100 ticks = 1 s de CPU
      porPapel.set(papel, r);
    }
  }
  const linhasP = [...porPapel.entries()].map(([papel, r]) => { const a = resumo(r.rss), c = resumo(r.cpu); return [papel, r.n, r.threads, arred(a.mediana, 0), arred(a.max, 0), c.n ? arred(c.media, 1) : "—", c.n ? arred(c.max, 1) : "—"]; })
    .sort((x, y) => (y[4] ?? 0) - (x[4] ?? 0));
  L.push(amostras.length ? tab(["Processo", "Qtd", "Threads", "RAM mediana (MB)", "RAM pico (MB)", "CPU média (% de 1 núcleo)", "CPU pico (%)"], linhasP) : "_sem amostras (rode o benchmark.sh com uma duração)_", "");
  if (stats.length) {
    const cpu = resumo(stats.map((s) => s.cpu)), mem = resumo(stats.map((s) => s.memMb));
    L.push(`**Contêiner inteiro (docker stats):** RAM mediana ${arred(mem.mediana, 0)} MB, pico ${arred(mem.max, 0)} MB · CPU média ${arred(cpu.media, 1)}%, pico ${arred(cpu.max, 1)}% (100% = 1 núcleo)`, "");
  }

  // 2. o que foi processado
  L.push("## 2. O que foi processado", "");
  if (logs) {
    const porMin = (n) => (minutos ? arred(n / minutos, 1) : "—");
    L.push(`${logs.linhas} linha(s) de log na janela. Por etiqueta (cada linha é um evento que o bot registrou):`, "");
    L.push(tab(["Etiqueta", "Linhas", "Por minuto"], logs.etiquetas.slice(0, 25).map((e) => [`\`[${e.etiqueta}]\``, e.linhas, porMin(e.linhas)])), "");
    if (logs.ramDoBotMb?.n) L.push(`RAM do bot pela linha \`[VIVO]\`: ${logs.ramDoBotMb.min}–${logs.ramDoBotMb.max} MB (${logs.ramDoBotMb.n} leitura(s)).`, "");
  } else L.push("_sem log_", "");
  if (cont && !cont.erro) {
    L.push(`**Moderação nos últimos 7 dias** (desde ${cont.desde}; soma de todos os servidores, sem identificar nenhum):`, "");
    L.push(tab(["Detector", "Desfecho", "Vezes", "Servidores"], cont.porDetector.map((c) => [c.detector, c.evento, c.n, c.servidores])), "");
    L.push("**Maiores tabelas do banco** (só a contagem de linhas):", "", tab(["Tabela", "Linhas"], cont.maioresTabelas.map((t) => [`\`${t.tabela}\``, t.linhas])), "");
  } else if (cont?.erro) L.push(`_contadores: ${cont.erro}_`, "");

  // 3. erros
  L.push("## 3. Erros e avisos", "");
  if (logs) {
    L.push(`**${logs.totalErros} linha(s) de erro** e ${logs.totalAvisos} de aviso na janela. O banco foi aberto ${logs.aberturasDoBanco} vez(es) (mais de uma = o bot reiniciou).`, "");
    L.push(logs.erros.length ? tab(["Vezes", "Erro (mascarado)"], logs.erros.map((e) => [e.vezes, `\`${e.texto.replace(/\|/g, "/").replace(/`/g, "'")}\``])) : "_nenhum erro_", "");
    if (logs.avisos.length) L.push("Avisos mais comuns:", "", tab(["Vezes", "Aviso (mascarado)"], logs.avisos.map((e) => [e.vezes, `\`${e.texto.replace(/\|/g, "/").replace(/`/g, "'")}\``])), "");
  }

  // 4. velocidade desta máquina
  L.push("## 4. Velocidade desta máquina (carga de mentira)", "");
  if (sint) {
    const t = sint.texto ?? {}, i = sint.imagem ?? {};
    L.push(t.erro ? `_texto: ${t.erro}_` : `**Texto (sentinela):** ${t.porSegundo} mensagem(ns)/s num núcleo · mediana ${t.msMediana} ms · p95 ${t.msP95} ms · pior ${t.msMax} ms · carregar o módulo: ${t.cargaMs} ms`);
    if (t.classificador) L.push(t.classificador.erro ? `_classificador: ${t.classificador.erro}_` : `**Classificador de texto:** ${t.classificador.instalado ? "instalado" : "NÃO instalado (sem o arquivo do modelo)"} · mediana ${t.classificador.msMediana} ms · p95 ${t.classificador.msP95} ms`);
    L.push(i.pulado ? `**Imagem (visão leve):** não medida — ${i.pulado}` : i.erro ? `_imagem: ${i.erro}_`
      : `**Imagem (visão leve, ${i.threads} thread(s)):** mediana ${i.msMediana} ms · p95 ${i.msP95} ms · ${i.porSegundo} imagem(ns)/s · primeira (com a carga dos modelos): ${i.primeiraMs} ms · RAM dos modelos: ~${i.ramDosModelosMb} MB (pico do processo ${i.ramPicoMb} MB) · hash: ${i.hashMsMediana ?? "—"} ms · alvos: ${i.alvos?.join(", ") || "só nudez"}`);
    L.push("", `Carga da máquina ao medir: ${m.carga1min} (1 min) · RAM livre: ${m.ramLivreMb} MB.`, "");
  } else L.push("_não medido_", "");

  // 5. disco
  L.push("## 5. Disco (o volume do bot)", "");
  L.push(discoJ && !discoJ.erro ? `Total: ${discoJ.totalMb} MB.\n\n${tab(["Item", "MB"], discoJ.itens.map((x) => [`\`${x.nome}\``, x.mb]))}` : `_${discoJ?.erro ?? "não medido"}_`, "");

  // 6. leitura
  L.push("## 6. Como ler", "");
  const ramPico = stats.length ? resumo(stats.map((s) => s.memMb)).max : null;
  const ramTotal = host.ramMb ?? m.ramTotalMb;
  const notas = [];
  if (ramPico && ramTotal) notas.push(`O contêiner chegou a ${arred(ramPico, 0)} MB, ${arred(100 * ramPico / ramTotal, 0)}% da RAM da máquina.${ramPico > 900 ? " Não cabe numa VPS de 1 GB do jeito que está." : " Cabe numa máquina de 1 GB."}`);
  // (24 dez 2026, P10) antes: a frase "é o que mais pesa" saía sempre que havia processo de LLM — até com o llama-swap
  // parado, de 34 MB, ao lado de um bot de 156 MB. agora: só se ele for de fato o MAIOR processo da janela e estiver
  // com um modelo CARREGADO (o llama-swap sozinho fica em dezenas de MB; um modelo carregado, em centenas ou milhares)
  const llm = porPapel.get("modelo de linguagem (LLM)");
  if (llm) {
    const picoLlm = resumo(llm.rss).max;
    const maiorDosOutros = Math.max(0, ...[...porPapel.entries()].filter(([papel]) => papel !== "modelo de linguagem (LLM)").map(([, r]) => resumo(r.rss).max));
    const carregado = picoLlm >= LLM_CARREGADO_MB;
    if (carregado && picoLlm > maiorDosOutros) notas.push(`O modelo de linguagem (LLM) sozinho usa até ${arred(picoLlm, 0)} MB: é o que mais pesa e o primeiro a sair para rodar em máquina pequena.`);
    else if (carregado) notas.push(`O modelo de linguagem (LLM) usa até ${arred(picoLlm, 0)} MB, mas não é o maior processo desta janela.`);
    else notas.push(`O processo do modelo de linguagem (LLM) aparece com ${arred(picoLlm, 0)} MB: está de pé sem modelo carregado nesta janela, então não é ele que pesa.`);
  } else if (amostras.length) notas.push("Nenhum processo de modelo de linguagem (LLM) nesta janela: a moderação rodou sem LLM.");
  if (logs?.totalErros) notas.push(`Há ${logs.totalErros} linha(s) de erro: comece pela mais repetida da seção 3.`);
  if (logs && logs.aberturasDoBanco > 1) notas.push("O bot reiniciou durante a janela: veja se foi atualização ou queda.");
  if (host.oom === "sim") notas.push("O contêiner já foi morto por falta de memória: a RAM é o limite desta máquina.");
  L.push(notas.length ? notas.map((n) => `- ${n}`).join("\n") : "- Nada fora do esperado nesta janela.", "");
  L.push("Para comparar máquinas ou versões, guarde este arquivo e rode de novo com a mesma duração.");
  return L.join("\n") + "\n";
}

// ── entrada ─────────────────────────────────────────────────────────────────
async function lerEntrada() { const p = []; for await (const c of process.stdin) p.push(c); return Buffer.concat(p).toString("utf8"); }
const jsonl = (t) => String(t ?? "").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
async function principal() {
  const [modo, ...args] = process.argv.slice(2);
  const opt = (nome, padrao) => { const a = args.find((x) => x.startsWith(`--${nome}=`)); return a ? a.slice(nome.length + 3) : padrao; };
  if (modo === "processos") return console.log(JSON.stringify(lerProcessos()));
  if (modo === "logs") return console.log(JSON.stringify(resumirLogs(await lerEntrada())));
  if (modo === "disco") return console.log(JSON.stringify(disco()));
  // os módulos do bot escrevem no console ao carregar: tudo isso vai para o erro padrão, a saída fica só com o JSON
  if (modo === "sintetico" || modo === "contadores") { console.log = console.info = console.warn = (...x) => process.stderr.write(x.map(String).join(" ") + "\n"); }
  if (modo === "contadores") return void process.stdout.write(JSON.stringify(await contadores()) + "\n");
  if (modo === "sintetico") return void process.stdout.write(JSON.stringify(await sintetico({ segundos: Number(opt("segundos", 3)) || 3, imagens: Number(opt("imagens", 40)) || 40, semImagem: args.includes("--sem-imagem") })) + "\n");
  if (modo === "relatorio") {
    const partes = {};
    let atual = null;
    for (const l of (await lerEntrada()).split("\n")) { const m = /^#@(\w+)$/.exec(l); if (m) { atual = m[1]; partes[atual] = []; } else if (atual) partes[atual].push(l); }
    const um = (k) => { try { return JSON.parse((partes[k] ?? []).join("\n")); } catch { return null; } };
    const stats = jsonl((partes.STATS ?? []).join("\n")).map((s) => ({ cpu: parseFloat(String(s.CPUPerc ?? "").replace(",", ".")), memMb: (() => { const x = /([\d.,]+)\s*([KMG])i?B/.exec(String(s.MemUsage ?? "")); if (!x) return NaN; const v = parseFloat(x[1].replace(",", ".")); return x[2] === "G" ? v * 1024 : x[2] === "K" ? v / 1024 : v; })() })).filter((s) => Number.isFinite(s.memMb));
    const host = Object.fromEntries((partes.HOST ?? []).map((l) => { const i = l.indexOf("="); return i > 0 ? [l.slice(0, i), l.slice(i + 1)] : null; }).filter(Boolean));
    return process.stdout.write(relatorio({ host, stats, amostras: jsonl((partes.PROC ?? []).join("\n")), logs: um("LOGS"), discoJ: um("DISCO"), cont: um("CONT"), sint: um("SINT"), minutos: Number(host.minutos) || null }));
  }
  console.error("uso: benchmark.mjs processos | logs | disco | contadores | sintetico [--segundos=3] [--imagens=40] [--sem-imagem] | relatorio");
  process.exit(2);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(`benchmark: ${String(e?.message ?? e).slice(0, 200)}`); process.exit(1); });

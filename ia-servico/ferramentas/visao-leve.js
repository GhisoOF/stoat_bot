// visao-leve.js — a moderação de imagem SEM LLM (25 nov 2026, P8).
//
// Decisão do dono (24–25 nov 2026): trocar a descrição do modelo de visão (um LLM, ~30 s por
// imagem) por classificadores pequenos, só de CPU, medidos na bateria (`./iniciar.sh visao-leve`):
//   • nsfw-vit  — nudez (normal × nsfw), o Falconsai/nsfw_image_detection em ONNX int8;
//   • clip-b32  — a torre de imagem do CLIP ViT-B/32 + uma "cabeça" linear por alvo (sexual, gore,
//     símbolo de ódio…), treinada pelo dono nas imagens DELE e exportada num JSON de pesos.
// Na medição (MiniPC, 2 threads): ~90 ms e ~35 ms por imagem, pico de ~520 MB com os dois.
//
// Este arquivo só dá as NOTAS; quem decide é o bot (modulos/moderacao/imagem.js), como antes.
//
// R10 (seguro para quem mantém): os modelos e o runtime (onnxruntime-node) NÃO entram na imagem
// Docker nem no package.json — são baixados uma vez para o volume (/data/visao-leve), com commit
// fixo + SHA256 (modelos) e versão fixa + SHA512 do npm (runtime). É a MESMA lista e o MESMO
// download conferido do scripts/medir-classificadores.mjs (uma fonte só). Hash que não confere:
// o arquivo é descartado e a visão leve fica indisponível (o bot cai no que tinha antes).
// R11 (recursos mínimos): carrega no primeiro uso e descarrega depois de VISAO_LEVE_TTL_S parado.
//
// As cabeças (cabecas-imagem.json) são do dono: saem das imagens dele, então ficam SÓ no volume,
// nunca no repositório. Sem o arquivo, a visão leve dá só a nota de nudez.

import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { hostPermitido, baixarLimitado, sharp, FORMATOS, MAX_PIXELS } from "./ver-imagem.js";
import { CANDIDATOS, RUNTIME, baixar, conferir, arquivoDoModelo, preparar } from "../../scripts/medir-classificadores.mjs";

const modeloDe = (id) => CANDIDATOS.find((c) => c.id === id);
// O que o scripts/medir-classificadores.mjs não diz: como a imagem entra e o que a saída é
// (o mesmo que a bateria usou para medir — src/visao-leve.mjs, BASE).
export const NUDEZ = { ...modeloDe("nsfw-vit"), ajuste: "fill", indiceNsfw: 1 };
export const TORRE = { ...modeloDe("clip-b32"), ajuste: "cover", saida: "image_embeds" };

const inteiro = (nome, padrao, min, max) => {
  const n = Number(process.env[nome]);
  return Number.isInteger(n) && n >= min && n <= max ? n : padrao;
};
export const dir = () => String(process.env.VISAO_LEVE_DIR ?? "").trim();
export const arquivoDasCabecas = () => String(process.env.VISAO_LEVE_CABECAS ?? "").trim() || (dir() ? join(dir(), "..", "cabecas-imagem.json") : "");
export const ligada = () => !!dir() && !/^(0|off|false|nao|não|no)$/i.test(String(process.env.VISAO_LEVE ?? "1").trim());
const THREADS = () => inteiro("VISAO_LEVE_THREADS", 2, 1, 64);
const TTL_MS = () => inteiro("VISAO_LEVE_TTL_S", 600, 1, 86_400) * 1000;
const BAIXAR = () => !/^(0|off|false|nao|não|no)$/i.test(String(process.env.VISAO_LEVE_BAIXAR ?? "1").trim());
const NOVA_TENTATIVA_MS = 10 * 60_000;

// ── as cabeças (o arquivo que a bateria exporta) ────────────────────────────
export const CABECAS_MAX_BYTES = 2 * 1024 * 1024, CABECAS_MAX = 16;
const ACOES = new Set(["sozinho", "confirmar", "nenhuma"]);
const limiarOk = (l) => l === null || l === undefined || (typeof l === "number" && Number.isFinite(l) && l >= 0 && l <= 1);
// → { cabecas: [{ id, acao, vies, pesos: Float32Array, sozinho, confirmacao }], treinadoEm } | { erro }
// Validação estrita: o arquivo vem de fora do código. Torre diferente da que roda aqui = recusado
// (os pesos só valem para os vetores daquela torre, daquele arquivo).
export function lerCabecas(texto) {
  let j;
  try { j = JSON.parse(String(texto)); } catch { return { erro: "o arquivo das cabeças não é JSON" }; }
  if (!j || typeof j !== "object" || j.formato !== 1 || j.tipo !== "cabecas-imagem") return { erro: "o arquivo das cabeças não é do formato 1 (cabecas-imagem)" };
  const t = j.torre ?? {};
  if (t.id !== TORRE.id || t.sha256 !== TORRE.sha256) return { erro: `as cabeças são de outra torre (${String(t.id).slice(0, 40)}): treine de novo com a ${TORRE.id} desta versão` };
  const dim = t.dimensao;
  if (!Number.isInteger(dim) || dim < 1 || dim > 4096 || t.normalizado !== true) return { erro: "dimensão da torre inválida no arquivo das cabeças" };
  const nomes = Object.keys(j.cabecas && typeof j.cabecas === "object" && !Array.isArray(j.cabecas) ? j.cabecas : {});
  if (nomes.length > CABECAS_MAX) return { erro: `cabeças demais (${nomes.length} > ${CABECAS_MAX})` };
  const cabecas = [];
  for (const id of nomes) {
    const c = j.cabecas[id];
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(id)) return { erro: "nome de alvo inválido no arquivo das cabeças" };
    if (!c || !ACOES.has(c.acao) || typeof c.vies !== "number" || !Number.isFinite(c.vies)) return { erro: `cabeça ${id}: ação ou viés inválido` };
    if (!Array.isArray(c.pesos) || c.pesos.length !== dim || !c.pesos.every((x) => typeof x === "number" && Number.isFinite(x))) return { erro: `cabeça ${id}: pesos inválidos (esperava ${dim} números)` };
    if (!limiarOk(c.limiares?.sozinho) || !limiarOk(c.limiares?.confirmacao)) return { erro: `cabeça ${id}: limiar fora de 0–1` };
    cabecas.push({ id, acao: c.acao, vies: c.vies, pesos: Float32Array.from(c.pesos), sozinho: c.limiares?.sozinho ?? null, confirmacao: c.limiares?.confirmacao ?? null });
  }
  return { cabecas, dimensao: dim, treinadoEm: typeof j.treinadoEm === "string" ? j.treinadoEm.slice(0, 40) : null };
}
// A conta documentada no arquivo: p = sigmoide(viés + Σ pesos·v), com v normalizado (L2 = 1)
export function pontuar(cabeca, v) {
  let s = cabeca.vies;
  const w = cabeca.pesos;
  for (let i = 0; i < w.length; i++) s += w[i] * v[i];
  return 1 / (1 + Math.exp(-s));
}
export function normalizar(valores) {
  let n = 0;
  for (const x of valores) n += x * x;
  n = Math.sqrt(n) || 1;
  const o = new Float32Array(valores.length);
  for (let i = 0; i < valores.length; i++) o[i] = valores[i] / n;
  return o;
}
const softmax = (v) => { const m = Math.max(...v); const e = v.map((x) => Math.exp(x - m)); const s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
const arred = (x) => Math.round(x * 10_000) / 10_000;

// ── o estado (um por processo) ──────────────────────────────────────────────
// fase: "parado" (nunca usado) · "baixando" · "pronto" · "erro"
const E = { fase: "parado", motivo: null, desde: 0, ort: null, sessoes: null, ultimoUso: 0, timer: null, baixando: null,
  cabecas: null, cabecasMtime: -1, cabecasErro: null, conferido: false };
// Trocas para os testes (runtime, sharp e download de mentira)
const D = { carregarRuntime: null, baixar: null, conferir: null, sharp: null };
export function _trocar(d = {}) { Object.assign(D, d); }
export async function _zerar() {
  await descarregar();
  Object.assign(E, { fase: "parado", motivo: null, desde: 0, ort: null, baixando: null, cabecas: null, cabecasMtime: -1, cabecasErro: null, conferido: false });
  Object.assign(D, { carregarRuntime: null, baixar: null, conferir: null, sharp: null });
}

function carregarRuntime(d) {
  if (D.carregarRuntime) return D.carregarRuntime(d);
  return createRequire(join(d, "node_modules", "_.js"))("onnxruntime-node");
}
const runtimePresente = (d) => RUNTIME.every((p) => existsSync(join(d, "node_modules", p.nome, "package.json")));
async function arquivosConferem(d) {
  const confere = D.conferir ?? conferir;
  for (const c of [NUDEZ, TORRE]) if (!(await confere(arquivoDoModelo(d, c), c.sha256))) return false;
  return D.carregarRuntime ? true : runtimePresente(d);
}
// O download (uma vez, em segundo plano): quem pediu a imagem não espera por ~300 MB
function comecarDownload(d) {
  if (E.baixando) return;
  E.fase = "baixando"; E.desde = Date.now(); E.motivo = null;
  console.log("[VISAO-LEVE] baixando os modelos e o runtime para o volume (uma vez, ~300 MB; versão fixa, hash conferido)");
  E.baixando = Promise.resolve().then(() => (D.baixar ?? baixar)(d))
    .then(() => { E.fase = "parado"; E.conferido = false; console.log("[VISAO-LEVE] download conferido — a próxima imagem já usa"); })
    .catch((e) => { E.fase = "erro"; E.motivo = "o download falhou ou o hash não conferiu"; E.desde = Date.now(); console.warn("[VISAO-LEVE] download:", e?.message ?? e); })
    .finally(() => { E.baixando = null; });
}
async function descarregar() {
  if (E.timer) { clearTimeout(E.timer); E.timer = null; }
  const s = E.sessoes; E.sessoes = null;
  for (const x of Object.values(s ?? {})) { try { await x?.release?.(); } catch { /* sessão já liberada: nada a fazer */ } }
}
function armarDescarga() {
  if (E.timer) clearTimeout(E.timer);
  E.timer = setTimeout(() => { E.timer = null; if (Date.now() - E.ultimoUso >= TTL_MS() - 50) void descarregar().then(() => console.log("[VISAO-LEVE] parada: modelos descarregados")); else armarDescarga(); }, TTL_MS());
  E.timer.unref?.();
}
// → as sessões prontas, ou { erro } (indisponível agora)
async function garantir() {
  const d = dir();
  if (!ligada()) return { erro: "a visão leve está desligada (VISAO_LEVE=0 ou sem VISAO_LEVE_DIR)" };
  if (E.sessoes) return E.sessoes;
  if (E.fase === "baixando") return { erro: "os modelos da visão leve ainda estão sendo baixados" };
  if (E.fase === "erro" && Date.now() - E.desde < NOVA_TENTATIVA_MS) return { erro: `visão leve indisponível: ${E.motivo}` };
  if (!E.conferido) {
    if (!(await arquivosConferem(d))) {
      if (!BAIXAR()) { E.fase = "erro"; E.desde = Date.now(); E.motivo = "modelos ausentes e o download está desligado (VISAO_LEVE_BAIXAR=0)"; return { erro: `visão leve indisponível: ${E.motivo}` }; }
      comecarDownload(d);
      return { erro: "os modelos da visão leve ainda estão sendo baixados" };
    }
    E.conferido = true;
  }
  try {
    E.ort ??= await carregarRuntime(d);
    const abrir = (c) => E.ort.InferenceSession.create(arquivoDoModelo(d, c), { executionProviders: ["cpu"], intraOpNumThreads: THREADS(), interOpNumThreads: 1, graphOptimizationLevel: "all" });
    E.sessoes = { nudez: await abrir(NUDEZ), torre: await abrir(TORRE) };
    E.fase = "pronto"; E.motivo = null;
    console.log(`[VISAO-LEVE] modelos carregados (${THREADS()} thread(s))`);
    return E.sessoes;
  } catch (e) {
    E.sessoes = null; E.fase = "erro"; E.desde = Date.now(); E.motivo = "não consegui carregar os modelos";
    console.warn("[VISAO-LEVE] carga:", e?.message ?? e);
    return { erro: `visão leve indisponível: ${E.motivo}` };
  }
}
// As cabeças são relidas quando o arquivo muda (trocar o arquivo não pede reinício)
function cabecasAtuais() {
  const arq = arquivoDasCabecas();
  let st = null;
  try { st = arq ? statSync(arq) : null; } catch { /* sem o arquivo: segue sem cabeças (só a nota de nudez) */ }
  if (!st?.isFile()) { E.cabecas = null; E.cabecasMtime = -1; E.cabecasErro = arq ? "sem o arquivo das cabeças" : null; return []; }
  if (st.mtimeMs === E.cabecasMtime) return E.cabecas ?? [];
  E.cabecasMtime = st.mtimeMs;
  const r = st.size > CABECAS_MAX_BYTES ? { erro: "arquivo das cabeças grande demais" } : lerCabecas((() => { try { return readFileSync(arq, "utf8"); } catch { return ""; } })());
  if (r.erro) { E.cabecas = null; E.cabecasErro = r.erro; console.warn(`[VISAO-LEVE] cabeças recusadas: ${r.erro} — só a nota de nudez`); return []; }
  E.cabecas = r.cabecas; E.cabecasErro = null;
  console.log(`[VISAO-LEVE] cabeças: ${r.cabecas.map((c) => `${c.id} (${c.acao})`).join(", ") || "nenhuma"}`);
  return E.cabecas;
}

// Os bytes → RGB no tamanho do modelo (o ViT: esticada; o CLIP: lado menor + recorte central)
async function decodificar(s, buffer, c) {
  const { data, info } = await s(buffer, { limitInputPixels: MAX_PIXELS, animated: false }).rotate()
    .flatten({ background: "#111111" }).removeAlpha().resize(c.lado, c.lado, { fit: c.ajuste === "cover" ? "cover" : "fill" }).raw().toBuffer({ resolveWithObject: true });
  if (info.width !== c.lado || info.height !== c.lado || info.channels !== 3) throw new Error("redução inesperada da imagem");
  return { largura: info.width, altura: info.height, dados: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}
async function rodar(sessao, c, img) {
  const tensor = new E.ort.Tensor("float32", preparar(img, c), [1, 3, c.lado, c.lado]);
  const saida = await sessao.run({ [sessao.inputNames[0]]: tensor });
  const nomes = sessao.outputNames;
  const nome = (c.saida && nomes.includes(c.saida) ? c.saida : null) ?? nomes.find((n) => /image_embeds|pooler_output|logits/.test(n)) ?? nomes[0];
  const t = saida[nome];
  if (!t?.data || (t.dims && t.dims.length > 2)) throw new Error(`${c.id}: saída inesperada`);
  const valores = Array.from(t.data);
  if (!valores.every(Number.isFinite)) throw new Error(`${c.id}: valor não finito`);
  return valores;
}

// Uma imagem por vez: os dois modelos disputam os mesmos núcleos
let fila = Promise.resolve();
const naVez = (fn) => { const p = fila.then(fn, fn); fila = p.catch(() => {}); return p; };

// → { nsfw, alvos: { <id>: { p, acao, sozinho, confirmacao } }, ms } | { erro, codigo }
export function classificarBuffer(buffer) {
  return naVez(async () => {
    const sessoes = await garantir();
    if (sessoes.erro) return { erro: sessoes.erro, codigo: "indisponivel" };
    const s = D.sharp ?? await sharp();
    const meta = await s(buffer, { limitInputPixels: MAX_PIXELS }).metadata().catch(() => null);
    if (!meta || !FORMATOS.has(meta.format)) return { erro: `formato de imagem não aceito (${meta?.format ?? "desconhecido"})` };
    const t0 = Date.now();
    E.ultimoUso = t0; armarDescarga();
    const logits = await rodar(sessoes.nudez, NUDEZ, await decodificar(s, buffer, NUDEZ));
    if (logits.length !== 2) throw new Error("nsfw-vit: esperava 2 saídas");
    const nsfw = softmax(logits)[NUDEZ.indiceNsfw];
    const cabecas = cabecasAtuais();
    const alvos = {};
    if (cabecas.length) {
      const v = normalizar(await rodar(sessoes.torre, TORRE, await decodificar(s, buffer, TORRE)));
      for (const c of cabecas) {
        if (c.pesos.length !== v.length) return { erro: "as cabeças não batem com a torre", codigo: "indisponivel" };
        alvos[c.id] = { p: arred(pontuar(c, v)), acao: c.acao, sozinho: c.sozinho, confirmacao: c.confirmacao };
      }
    }
    return { nsfw: arred(nsfw), alvos, ms: Date.now() - t0 };
  });
}

export async function classificarImagem({ url }) {
  const v = hostPermitido(String(url ?? ""));
  if (!v.ok) return { erro: v.motivo };
  if (!ligada()) return { erro: "a visão leve está desligada", codigo: "indisponivel" };
  try {
    // sem os modelos prontos, nem baixa a imagem
    const pronto = await garantir();
    if (pronto.erro) return { erro: pronto.erro, codigo: "indisponivel" };
    return await classificarBuffer(await baixarLimitado(url));
  } catch (e) {
    console.warn("[VISAO-LEVE]", e?.message ?? e);   // o detalhe fica no log do serviço
    return { erro: "não consegui classificar a imagem" };
  }
}

// Para o diagnóstico (sem caminho, sem detalhe de erro)
export function estado() {
  if (!ligada()) return { ligada: false };
  cabecasAtuais();
  return { ligada: true, fase: E.sessoes ? "pronto" : E.fase, motivo: E.motivo, carregada: !!E.sessoes,
    cabecas: (E.cabecas ?? []).map((c) => ({ id: c.id, acao: c.acao })), cabecasErro: E.cabecasErro };
}

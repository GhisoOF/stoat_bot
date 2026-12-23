
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require_ = createRequire(import.meta.url);

// (31 out 2026, P1, R10) Os programas de fora (Piper, ffmpeg) recebem só o ambiente
// de que precisam para rodar — nada de BOT_TOKEN, VOZ_CHAVE ou SPOTIFY_SECRET.
// (Era a mesma lista do modulos/ai/servicos.js, que saiu com o chat IA no P4; aqui sem
// importar o bot, o serviço roda também sozinho noutra máquina.)
export function ambienteMinimo() {
  const env = {};
  for (const k of ["PATH", "HOME", "LANG", "LC_ALL", "TMPDIR", "LD_LIBRARY_PATH", "ESPEAK_DATA_PATH"]) if (process.env[k] != null) env[k] = process.env[k];
  return env;
}

function rodarPiper(bin, args, texto, timeoutMs) {
  return new Promise((res, rej) => {
    const p = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"], env: ambienteMinimo() });
    let saida = "", erros = "";
    let terminou = false;

    const t = setTimeout(() => {
      if (terminou) return;
      terminou = true;
      try { p.kill("SIGKILL"); } catch {}
      rej(new Error(`o Piper não respondeu em ${timeoutMs / 1000}s`));
    }, timeoutMs);

    // (23 dez 2026) antes: guardava tudo o que o Piper escrevesse, sem teto; agora: até TETO_SAIDA
    // de cada (o áudio vai para arquivo; daqui só se lê o fim do stderr quando falha)
    const TETO_SAIDA = 64_000;
    p.stdout.on("data", (d) => { if (saida.length < TETO_SAIDA) saida += d; });
    p.stderr.on("data", (d) => { erros = (erros + d).slice(-TETO_SAIDA); });

    p.on("error", (e) => {
      if (terminou) return;
      terminou = true; clearTimeout(t);
      rej(new Error(e.code === "ENOENT" ? `binário não encontrado: ${bin}` : e.message));
    });

    p.on("close", (codigo) => {
      if (terminou) return;
      terminou = true; clearTimeout(t);
      if (codigo === 0) return res({ saida, erros });
      const e = new Error(`o Piper saiu com código ${codigo}`);
      e.stderr = erros;
      rej(e);
    });

    p.stdin.on("error", () => { /* processo pode ter morrido antes */ });
    p.stdin.write(texto);
    p.stdin.end();          // ← o fechamento é o que faz o Piper trabalhar
  });
}

const PIPER      = process.env.PIPER_BIN || path.join(os.homedir(), ".local/share/piper/piper");
const VOZES_DIR  = process.env.PIPER_VOZES || path.join(os.homedir(), ".local/share/piper/vozes");
const VOZ_PADRAO = process.env.PIPER_VOZ || "pt_BR-faber-medium";
const MAX_CHARS  = Number(process.env.TTS_MAX_CHARS || 400);
const TIMEOUT_MS = Number(process.env.TTS_TIMEOUT_MS || 30_000);
const TMP        = path.join(os.tmpdir(), "voz-servico");

fs.mkdirSync(TMP, { recursive: true });

const caminhoVoz = (nome) => path.join(VOZES_DIR, `${nome}.onnx`);

export function vozesDisponiveis() {
  try {
    return fs.readdirSync(VOZES_DIR)
      .filter((f) => f.endsWith(".onnx"))
      .map((f) => f.replace(/\.onnx$/, ""));
  } catch { return []; }
}

// (31 out 2026, P1, R11) O diagnóstico roda o Piper de verdade — então roda SÓ no boot
// e quando alguém pede o estado (`diagnostico({ forcar: true })`); o resto usa o
// resultado guardado. Antes cada fala rodava o Piper DUAS vezes (o teste e a fala), e
// o arquivo de teste tinha nome fixo: duas calls ao mesmo tempo apagavam o WAV uma da
// outra e a fala falhava com "WAV vazio".
let diagGuardado = null;
export async function diagnostico({ forcar = false } = {}) {
  if (diagGuardado && !forcar) return diagGuardado;
  const d = await diagnosticar();
  diagGuardado = d;
  return d;
}

async function diagnosticar() {
  if (!fs.existsSync(PIPER)) {
    return { ok: false, erro: `binário do Piper não encontrado em ${PIPER}`, vozes: [] };
  }
  const vozes = vozesDisponiveis();
  if (!vozes.length) {
    return { ok: false, erro: `nenhuma voz .onnx em ${VOZES_DIR}`, vozes: [] };
  }
  const vozAtual = vozes.includes(VOZ_PADRAO) ? VOZ_PADRAO : vozes[0];

  if (!fs.existsSync(`${caminhoVoz(vozAtual)}.json`)) {
    return { ok: false, erro: `falta ${vozAtual}.onnx.json ao lado do .onnx (o Piper precisa dos dois)`, vozes };
  }
  try {
    const prova = path.join(TMP, `prova-${crypto.randomUUID()}.wav`);
    await rodarPiper(PIPER, ["--model", caminhoVoz(vozAtual), "--output_file", prova],
      "teste", 15_000);
    const bytes = fs.existsSync(prova) ? fs.statSync(prova).size : 0;
    try { fs.unlinkSync(prova); } catch {}
    if (bytes < 100) return { ok: false, erro: "o Piper rodou mas gerou um WAV vazio", vozes };
  } catch (e) {
    const detalhe = (e?.stderr || "").toString().trim().split("\n").slice(-2).join(" | ")
      || e?.message || String(e);
    return { ok: false, erro: `a síntese de teste falhou: ${detalhe}`, vozes };
  }

  return { ok: true, binario: PIPER, vozesDir: VOZES_DIR, vozAtual, vozes, maxChars: MAX_CHARS };
}

export function prepararTexto(bruto) {
  let t = String(bruto ?? "")
    .replace(/```[\s\S]*?```/g, " bloco de código ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/https?:\/\/\S+/gi, " link ")
    .replace(/<@[^>]+>/g, " alguém ")
    .replace(/<#[^>]+>/g, " um canal ")
    .replace(/<%[^>]+>/g, " um cargo ")
    .replace(/:[a-z0-9_+-]{2,64}:/gi, " ")
    .replace(/[*_~|>#]/g, "")
    // emojis viram silêncio em vez de leitura literal do nome
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length > MAX_CHARS) t = t.slice(0, MAX_CHARS) + "…";
  return t;
}

/**
 * Sintetiza texto em um arquivo WAV e devolve o caminho.
 * Quem chama é responsável por apagar (ou usar `limparAntigos`).
 */
export async function sintetizar(texto, vozNome = null) {
  const diag = await diagnostico();
  if (!diag.ok) throw new Error(`Piper indisponível: ${diag.erro}`);

  const limpo = prepararTexto(texto);
  if (!limpo) throw new Error("nada para falar depois de limpar o texto");

  const voz = vozNome && diag.vozes.includes(vozNome) ? vozNome : diag.vozAtual;
  const modelo = caminhoVoz(voz);
  const saida = path.join(TMP, `${crypto.randomUUID()}.wav`);

  try {
    await rodarPiper(PIPER, ["--model", modelo, "--output_file", saida], limpo, TIMEOUT_MS);
  } catch (e) {
    const detalhe = (e?.stderr || "").toString().trim().split("\n").slice(-4).join(" | ")
      || e?.message || String(e);
    let dica = "";
    if (/espeak|phonem/i.test(detalhe)) {
      dica = " → falta o espeak-ng (o Piper usa ele para converter texto em fonemas). Debian/Ubuntu: sudo apt install espeak-ng · Gentoo: sudo emerge app-accessibility/espeak-ng";
    } else if (/onnx|model|load/i.test(detalhe)) {
      dica = " → o modelo da voz pode estar corrompido ou faltando o .onnx.json ao lado. Rode: bash scripts/instalar-piper.sh";
    } else if (/permission|denied/i.test(detalhe)) {
      dica = " → sem permissão de execução ou de escrita em /tmp/voz-servico";
    } else if (/ENOENT/i.test(detalhe)) {
      dica = " → binário do Piper não encontrado no caminho configurado (PIPER_BIN)";
    }
    throw new Error(`Piper falhou: ${detalhe}${dica}`);
  }

  if (!fs.existsSync(saida) || fs.statSync(saida).size < 100) {
    throw new Error("o Piper terminou sem erro mas não produziu áudio utilizável — confira se o arquivo .onnx.json está ao lado do .onnx");
  }
  return { arquivo: saida, voz, texto: limpo, bytes: fs.statSync(saida).size };
}

export function limparAntigos(idadeMs = 5 * 60_000) {
  try {
    const agora = Date.now();
    for (const f of fs.readdirSync(TMP)) {
      const p = path.join(TMP, f);
      try {
        if (agora - fs.statSync(p).mtimeMs > idadeMs) fs.unlinkSync(p);
      } catch {}
    }
  } catch {}
}

setInterval(() => limparAntigos(), 5 * 60_000).unref?.();

const tom = (k) => `aresample=48000,asetrate=${Math.round(48000 * k)},aresample=48000,atempo=${(1 / k).toFixed(4)}`;

// Desloca o tom levando os formantes junto — o que separa "voz de mulher"
// de "homem acelerado".
export const cadeiaTom = (t) =>
  `rubberband=pitch=${t}:formant=shifted`;

export const EFEITOS = {
  nenhum: null,

  glados: `highpass=f=220,lowpass=f=6200,` +
          `aphaser=type=t:speed=1.1:decay=0.5:delay=2.0,` +
          `aecho=0.85:0.75:38:0.30,` +
          `acompressor=threshold=0.10:ratio=6:attack=5:release=140,` +
          `equalizer=f=1800:t=q:w=1.5:g=2.5,volume=1.3`,

  robo: `highpass=f=200,lowpass=f=5000,` +
        `flanger=delay=4:depth=3:speed=1.1,` +
        `acompressor=threshold=0.12:ratio=6,volume=1.25`,

  radio: `highpass=f=400,lowpass=f=3400,acompressor=threshold=0.1:ratio=6,volume=1.4`,

  sedutora: `atempo=0.94,` +
            `equalizer=f=200:t=q:w=1.0:g=-3,` +
            `equalizer=f=900:t=q:w=1.2:g=2,` +
            `equalizer=f=5000:t=q:w=2.0:g=2.5,` +
            `aexciter=amount=2,` +
            `acompressor=threshold=0.10:ratio=5:attack=25:release=250,` +
            `aecho=0.9:0.35:18:0.12,volume=1.15`,

  // Clareza e brilho, sem alterar o tom.
  suave: `equalizer=f=260:t=q:w=1.2:g=-2,equalizer=f=4000:t=q:w=2:g=2,volume=1.1`,

  sussurro: `highpass=f=500,lowpass=f=7500,acompressor=threshold=0.08:ratio=8,volume=0.9`,
};

function ffmpegBin() {
  try { return require_("ffmpeg-static"); } catch { return "ffmpeg"; }
}

/**
 * Aplica um efeito a um WAV. Devolve o caminho do novo arquivo.
 * Se o efeito falhar por qualquer motivo, devolve o ORIGINAL — perder o
 * efeito é irritante, perder a fala é pior.
 */
export async function aplicarEfeito(arquivo, nome, tom = null) {
  const partes = [];
  const t = Number(tom);
  if (Number.isFinite(t) && t > 0 && Math.abs(t - 1) > 0.001) {
    partes.push(cadeiaTom(Math.min(2, Math.max(0.5, t))));
  }
  if (nome && EFEITOS[nome]) partes.push(EFEITOS[nome]);
  if (!partes.length) return arquivo;
  const cadeia = partes.join(",");

  const saida = arquivo.replace(/\.wav$/, "") + `-fx.wav`;
  try {
    await new Promise((res, rej) => {
      const p = spawn(ffmpegBin(), [
        "-hide_banner", "-loglevel", "error",
        "-i", arquivo, "-af", cadeia,
        "-ar", "48000", "-ac", "1", "-y", saida,
      ], { env: ambienteMinimo() });
      let err = "";
      p.stderr.on("data", (d) => { err += d; });
      p.on("error", rej);
      p.on("close", (c) => (c === 0 ? res() : rej(new Error(err.trim().slice(0, 200) || `ffmpeg saiu com ${c}`))));
      setTimeout(() => { try { p.kill("SIGKILL"); } catch {} rej(new Error("efeito demorou demais")); }, 20_000);
    });
    if (fs.existsSync(saida) && fs.statSync(saida).size > 100) {
      try { fs.unlinkSync(arquivo); } catch {}
      return saida;
    }
    return arquivo;
  } catch (e) {
    console.error(`[VOZ] efeito "${nome ?? ""}"/tom ${tom ?? 1} falhou (falando sem ele): ${e.message}`);
    try { fs.unlinkSync(saida); } catch {}
    return arquivo;
  }
}

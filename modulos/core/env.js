// env.js — nomes amigáveis do .env → variáveis internas.
// Importado logo no início (main.js, iniciar.js), é idempotente.
//
//   DONO       → SUPER_ADMINS        (ID do perfil do dono)
//   IA         → 0/1                 (liga/desliga a IA da moderação)
//   IA_MODO    → local                (llama.cpp embutido). O modo online foi
//                REMOVIDO em 31 out 2026 (R9: nada da moderação nem das imagens
//                sai da máquina). Sem GPU, use IA=0.
//   MODELO     → -hf do llama (local): o juiz da moderação
//   MODELO_MODERACAO → o juiz, se for outro modelo (vence o MODELO)
//   MODELO_VISAO → LLM_MODEL_VISAO    (liga a visão das imagens)
//
// (2 nov 2026, P4) O chat IA saiu: a IA ficou SÓ na moderação (modulos/moderacao/
// modelo.js). SERVIDOR/CHAT_SERVIDORES, CHAT_PADRAO, CONVERSA, IMAGEM, PROMPT, a
// busca (SEARXNG_*, BUSCA_*), o GitHub da IA e o gerador de imagem (SD_*) não
// existem mais: se ainda estiverem no .env, o boot avisa no log (VARIAVEIS_QUE_SAIRAM).
//
// Modelos por papel: LLM_MODEL_JUIZ (o juiz; sem ele, o LLM_MODEL) e
// LLM_MODEL_VISAO. Os antigos LLM_MODEL_LEVE/CODIGO/LOGICA/DECISAO/RELATORIO valem
// como sinônimo do LLM_MODEL, e o LLM_MODEL_MODERACAO (moderação de imagem) do
// LLM_MODEL_VISAO (o boot avisa no log; nada quebra).
//
// (24 dez 2026, P10) O modelo de linguagem (LLM) é OPCIONAL e fica DESLIGADO por padrão: a moderação
// roda sem ele (os temas pela nota, as imagens e a foto de perfil pela visão leve). No modo local ele só
// sobe para quem pede um modelo de propósito — MODELO, MODELO_MODERACAO ou MODELO_VISAO (`llmLocalPedidoPor`);
// fora dele, para quem aponta o LLM_URL. Antes: IA_MODO=local bastava, e sem MODELO o boot baixava o
// MODELO_LOCAL_PADRAO (~2 GB) e subia o llama-swap.
//
// Os nomes internos continuam valendo e têm prioridade se definidos.

const e = process.env;
const DESLIGADO = new Set(["0", "false", "nao", "não", "off", "no"]);

if (e.DONO && !e.SUPER_ADMINS) e.SUPER_ADMINS = e.DONO;

// Os nomes de modelo que saíram (P2) e para quem eles vão
export const MODELOS_ANTIGOS = { LLM_MODEL_LEVE: "LLM_MODEL", LLM_MODEL_DECISAO: "LLM_MODEL", LLM_MODEL_LOGICA: "LLM_MODEL",
  LLM_MODEL_CODIGO: "LLM_MODEL", LLM_MODEL_RELATORIO: "LLM_MODEL", LLM_MODEL_MODERACAO: "LLM_MODEL_VISAO" };
// (o LLM_MODEL_MODERACAO era o modelo da moderação de IMAGEM — por padrão o da visão;
// no modo local os nomes são os do llama-swap, que o iniciar.js define: ali não se copia)
export function modelosAntigos(env = e) {
  for (const [antigo, novo] of Object.entries(MODELOS_ANTIGOS)) {
    const v = (env[antigo] ?? "").trim();
    if (novo === "LLM_MODEL_VISAO" && String(env.IA_MODO ?? "").trim().toLowerCase() === "local") continue;
    if (v && !(env[novo] ?? "").trim()) env[novo] = v;
  }
  return Object.keys(MODELOS_ANTIGOS).filter((k) => (env[k] ?? "").trim());
}
modelosAntigos();

export function iaLigada() {
  return !DESLIGADO.has((e.IA ?? "1").trim().toLowerCase());
}

export function modoIA() {
  const m = (e.IA_MODO || "").trim().toLowerCase();
  return m === "local" ? m : "";
}

// Liga/desliga lido do jeito que o .env escreve ("0", "off", "false", "não"…).
// Antes, seis lugares testavam `!== "0"` e IMAGEM=off deixava a imagem ligada.
export function ligado(nome, padrao = true) {
  const v = (e[nome] ?? "").trim().toLowerCase();
  if (!v) return padrao;
  return !DESLIGADO.has(v);
}

// Número do .env: vazio → padrão; inválido ou fora da faixa → erro (o boot para,
// Regra do Reparo). Antes, `Number("30/min")` virava NaN e desligava tetos calado.
export function numero(nome, padrao, { min = -Infinity, max = Infinity, inteiro = false } = {}) {
  const bruto = (e[nome] ?? "").trim();
  if (!bruto) return padrao;
  const n = Number(bruto);
  if (!Number.isFinite(n) || n < min || n > max || (inteiro && !Number.isInteger(n))) {
    throw new Error(`.env: ${nome}=${JSON.stringify(bruto)} é inválido (esperado ${inteiro ? "inteiro" : "número"} entre ${min} e ${max})`);
  }
  return n;
}

// (12 nov 2026, P7) Os números do .env num lugar só (Representação): nome → [padrão, faixa]. Antes, 30
// deles eram lidos com `Number(variável || padrão)` espalhado pelos módulos: valor inválido virava
// NaN e o teto sumia calado (REDE_MAX_BYTES=5MB lia a resposta inteira; BANGLOBAL_IMPORT_MS=6h disparava
// o timer a cada 1 ms). Agora o `problemasDoEnv()` confere TODOS no boot (valor inválido para o boot com
// a lista do que corrigir) e quem lê usa `numeroDoEnv(nome)`: o mesmo padrão e a mesma faixa, sem cópia.
// (As variáveis que já passam pelo `numero()` no módulo que as lê — RSS_*, WEBHOOK_*, TICKET_* —
// continuam lá: o módulo para o boot ao ser carregado.)
const MS = { min: 0, max: 2_147_483_647, inteiro: true };            // setTimeout não aceita mais que isto
const MS_POSITIVO = { ...MS, min: 1000 };
export const NUMEROS = {
  // main.js
  INATIVIDADE_MS: [600_000, { ...MS, min: 60_000 }],
  HEARTBEAT_MS: [300_000, { ...MS, min: 10_000 }],
  LOGIN_MAX_TENTATIVAS: [10, { min: 1, max: 1000, inteiro: true }],
  // as portas dos serviços embutidos (iniciar.js) — valem para quem sobe E para quem chama
  LLAMA_PORTA: [8082, { min: 1024, max: 65535, inteiro: true }],
  IA_PORTA: [8090, { min: 1024, max: 65535, inteiro: true }],
  VOZ_PORTA: [8091, { min: 1024, max: 65535, inteiro: true }],
  // core
  REDE_MAX_BYTES: [5 * 1024 * 1024, { min: 1024, max: 1_073_741_824, inteiro: true }],
  LOG_MIDIA_MAX_BYTES: [10 * 1024 * 1024, { min: 0, max: 1_073_741_824, inteiro: true }],
  PAGINAS_DIAS: [7, { min: 0.01, max: 365 }],
  DIAS_APOS_SAIDA: [30, { min: 1, max: 3650 }],
  SLOWMODE_ESPERA_MAX_S: [30, { min: 0, max: 3600 }],
  CANAIS_CONFERIR_S: [10, { min: 0, max: 3600 }],
  STATS_JANELA_MIN: [15, { min: 1, max: 1440 }],
  MEMBROS_CACHE_MS: [10 * 60_000, MS],
  // ban global
  BANGLOBAL_BOT_CACHE_MS: [30 * 60_000, MS],
  BANGLOBAL_DISCOVER_MS: [6 * 3600_000, { ...MS, min: 60_000 }],
  BANGLOBAL_IMPORT_MS: [6 * 3600_000, { ...MS, min: 60_000 }],
  BANGLOBAL_IMPORT_BOOT_MS: [60_000, MS],
  BANGLOBAL_ESPACO_MS: [3000, MS],
  BANGLOBAL_PROPAGAR_ESPERA_MS: [1500, { ...MS, max: 600_000 }],
  // moderação
  AUTOMOD_CONFIRMAR_HORAS: [24, { min: 0.01, max: 672 }],
  LIMPAR_TUDO_MAX: [5000, { min: 1, max: 100_000, inteiro: true }],
  LIMPAR_BUSCA_MAX: [500, { min: 100, max: 5000, inteiro: true }],
  BLOCKLIST_MAX_MB: [200, { min: 1, max: 10_000 }],
  IMAGEM_FILA_MAX: [20, { min: 1, max: 1000, inteiro: true }],
  RAID_JANELA_MS: [15 * 60_000, MS_POSITIVO],
  RAID_MIN_CONTAS: [3, { min: 2, max: 1000, inteiro: true }],
  RAID_DURACAO_MS: [30 * 60_000, MS_POSITIVO],
  QUARENTENA_MS: [30 * 60_000, MS],
  SENTINELA_JANELA_MS: [10 * 60_000, MS_POSITIVO],
  SENTINELA_MIN_SINAIS: [3, { min: 1, max: 100, inteiro: true }],
  SENTINELA_RECARGA_MS: [30 * 60_000, MS],
  SENTINELA_DANO_JANELA_MS: [12 * 3600_000, MS_POSITIVO],
  SENTINELA_DANO_LIMIAR: [4, { min: 0.5, max: 100 }],
  SENTINELA_DANO_RECARGA_MS: [6 * 3600_000, MS],
  // ferramentas
  TTS_COOLDOWN_MS: [0, MS],
  TTS_MAX_CHARS: [400, { min: 1, max: 2000, inteiro: true }],
  TTS_TIMEOUT_MS: [40_000, { ...MS, min: 1000, max: 600_000 }],
};
// O valor de um número da tabela. Inválido → o PADRÃO (nunca NaN, nunca um teto desligado): quem para
// o boot é o `problemasDoEnv()`; um script ou teste que carrega o módulo direto fica com o padrão.
export function numeroDoEnv(nome) {
  const [padrao, faixa] = NUMEROS[nome];
  try { return numero(nome, padrao, faixa); } catch { return padrao; }
}
function problemasDosNumeros() {
  const p = [];
  for (const [nome, [padrao, faixa]] of Object.entries(NUMEROS)) {
    try { numero(nome, padrao, faixa); } catch (err) { p.push(err.message.replace(/^\.env: /, "")); }
  }
  return p;
}

// (3 nov 2026, P5) O classificador de texto (moderacao/classificador-texto.js): um sinal na nota do
// sentinela, lido do arquivo que a bateria gera. Vazio = ligado (sem o arquivo, não faz nada);
// CLASSIFICADOR_TEXTO=0 desliga um modelo ruim sem mexer no arquivo.
export const classificadorTextoLigado = () => ligado("CLASSIFICADOR_TEXTO", true);
// (3 nov 2026, P5, integração) Onde está o arquivo do modelo, se o dono quiser apontar: um caminho
// ABSOLUTO qualquer (conferido no boot, problemasDoArquivoDoClassificador; a bateria usa
// /dados/classificador-texto.json). Vazio ou só espaços = não definido: procura na pasta do
// DB_PATH (/data) e depois no código (classificador-texto.js, caminhosDoModelo). O arquivo não
// precisa existir no boot: ausente, o bot segue sem o sinal, com uma linha no log.
export const arquivoDoClassificador = (env = e) => String(env.CLASSIFICADOR_TEXTO_ARQUIVO ?? "").trim() || null;
function problemasDoArquivoDoClassificador() {
  const v = arquivoDoClassificador();
  if (v === null) return [];
  // (sem ecoar o valor: é um caminho da máquina — R10)
  if (v.length > 1024 || /[\u0000-\u001f\u007f]/.test(v) || !v.startsWith("/")) {
    return ["CLASSIFICADOR_TEXTO_ARQUIVO é inválido (use um caminho absoluto, ex.: /data/classificador-texto.json)"];
  }
  return [];
}

// (2 nov 2026, P4.4) A porta INTERNA dos avisos da bateria (moderacao/bateria-avisos.js): só
// 127.0.0.1, dentro do container, nunca publicada. Vazio = 8097; 0 desliga. A conferência
// (porta de sistema, colisão com as outras portas do bot) fica no problemasDoEnv.
export const PORTA_AVISOS_PADRAO = 8097;
export const portaDosAvisos = () => numero("BATERIA_AVISO_PORTA", PORTA_AVISOS_PADRAO, { min: 0, max: 65535, inteiro: true });
// As outras portas que o bot e os serviços dele abrem (os padrões de iniciar.js e webhooks.js)
const PORTAS_DO_BOT = { WEBHOOK_PORTA: 8095, IA_PORTA: NUMEROS.IA_PORTA[0], VOZ_PORTA: NUMEROS.VOZ_PORTA[0], LLAMA_PORTA: NUMEROS.LLAMA_PORTA[0] };
function problemasDaPortaDosAvisos() {
  let porta;
  try { porta = portaDosAvisos(); } catch (err) { return [err.message.replace(/^\.env: /, "")]; }
  if (!porta) return [];
  if (porta < 1024) return [`BATERIA_AVISO_PORTA=${porta} é inválido (0 desliga; senão, de 1024 a 65535)`];
  return Object.entries(PORTAS_DO_BOT).filter(([v, padrao]) => porta === Number(String(e[v] ?? "").trim() || padrao))
    .map(([v]) => `BATERIA_AVISO_PORTA=${porta} é a mesma porta de ${v} (escolha outra)`);
}

// Conferência do .env no boot (main.js e iniciar.js). Devolve a lista de
// problemas; quem chama para o boot se ela não estiver vazia.
// (P7) todo liga/desliga: antes VOZ_ATIVA=true passava aqui e a voz ficava desligada (o iniciar.js só
// aceitava "1"), e IA_EMBUTIDA=off / LOG_ANONIMO=off queriam dizer LIGADO (`!== "0"`)
export const BOOLEANOS = ["IA", "VOZ_ATIVA", "CLASSIFICADOR_TEXTO", "IA_EMBUTIDA", "LOG_ANONIMO", "MSG_LOG", "AUTOMOD_DEBUG", "XP_DEBUG"];
const VALIDOS = new Set([...DESLIGADO, "1", "true", "sim", "on", "yes", "si", "sí"]);
export function problemasDoEnv() {
  const p = [];
  const modo = (e.IA_MODO || "").trim().toLowerCase();
  if (modo === "online") p.push("IA_MODO=online foi removido (31 out 2026): use IA_MODO=local, ou IA=0 sem GPU");
  else if (modo && modo !== "local") p.push(`IA_MODO=${JSON.stringify(e.IA_MODO)} é inválido (use local, ou deixe vazio)`);
  for (const b of BOOLEANOS) {
    const v = (e[b] ?? "").trim().toLowerCase();
    if (v && !VALIDOS.has(v)) p.push(`${b}=${JSON.stringify(e[b])} é inválido (use 0 ou 1)`);
  }
  p.push(...problemasDosNumeros());
  p.push(...problemasDaPortaDosAvisos());
  p.push(...problemasDoArquivoDoClassificador());
  return p;
}

// Avisos que não param o boot: um ID errado numa lista só faz aquela entrada não
// valer para ninguém (falha fechada), então basta avisar no log.
const LISTAS_DE_ID = ["SUPER_ADMINS", "TTS_SERVIDORES", "RSS_SERVIDORES", "WEBHOOK_SERVIDORES"];
// (2 nov 2026, P4) as variáveis do chat IA, da busca, do GitHub da IA e do gerador de
// imagem: não fazem mais nada. Não param o boot (nada quebra sem elas), mas o log
// avisa — quem hospeda tira do .env. "X_*" = toda variável que começa com "X_".
export const VARIAVEIS_QUE_SAIRAM = ["SERVIDOR", "CHAT_*", "CONVERSA", "PROMPT", "PERSONA_MAX_CHARS", "SOBRE_CRIADOR",
  "PENSAR", "PENSAR_DECISOES", "CACHE_CANAL_MSGS", "FICHA_MAX_SERVIDORES", "COMENTARIO_*",
  "MEMORIA_AGENTE", "MEMORIA_DEBOUNCE_MS", "MEMORIA_MAX_LOTE", "MEMORIA_MAX_TOKENS", "MEMORIA_MIN_CHARS",
  // (GITHUB_* por nome: GITHUB_TOKEN, GITHUB_SHA… existem fora do bot, no CI e no shell)
  "SEARXNG_*", "BUSCA_*", "GITHUB_REPO", "GITHUB_REPO_ROTULO", "GITHUB_BRANCH", "GITHUB_TIMEOUT_MS", "CODIGO_*", "RSS_FEEDS", "CALC_TIMEOUT_MS", "FERRAMENTAS_OFF",
  "MAX_VOLTAS_FERRAMENTA", "NUM_CTX", "MAX_TOKENS", "CONTINUAR_MAX", "LLM_CTX", "LLM_PING_MS", "LLM_FILA_FUNDO",
  "IMAGEM", "IMAGEM_CFG", "IMAGEM_GERACAO_TIMEOUT_MS", "IMAGEM_LADO_GERACAO", "IMAGEM_LIBERAR_GPU", "IMAGEM_OFFLOAD",
  "IMAGEM_PASSOS", "IMAGEM_PASSOS_MAX", "IMAGEM_POR_DIA", "IMAGEM_SAMPLER", "IMAGEM_TETO_ARQUIVO", "IMAGEM_TE_GPU", "SD_*"];
export function variaveisQueSairam(env = e) {
  const casa = (k) => VARIAVEIS_QUE_SAIRAM.some((r) => (r.endsWith("*") ? k.startsWith(r.slice(0, -1)) : k === r));
  return Object.keys(env).filter((k) => casa(k) && String(env[k] ?? "").trim()).sort();
}
export function avisosDoEnv() {
  const p = [];
  for (const v of LISTAS_DE_ID) {
    const itens = (e[v] || "").split(",").map((x) => x.trim()).filter(Boolean);
    const ruins = itens.filter((x) => x !== "*" && !/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(x));
    if (ruins.length) p.push(`${v}: ${ruins.length} item(ns) não é ID do Stoat (26 caracteres) nem "*" — ignorado(s)`);
  }
  for (const k of modelosAntigos()) p.push(`${k} saiu (P2): vale como ${MODELOS_ANTIGOS[k]} — troque o nome no .env`);
  const sairam = variaveisQueSairam();
  if (sairam.length) p.push(`${sairam.join(", ")}: saiu com o chat IA (P4) e não faz mais nada — pode tirar do .env`);
  return p;
}

// Modelo padrão do modo local: pequeno o bastante para CPU, bom o bastante
// para julgar. Formato -hf do llama.cpp: usuario/repositorio:quantizacao.
// (P10) Só vale como o JUIZ de quem pediu algum modelo (ex.: só o MODELO_VISAO): sem pedido nenhum, nada sobe.
export const MODELO_LOCAL_PADRAO = "bartowski/Qwen2.5-3B-Instruct-GGUF:Q4_K_M";

// (24 dez 2026, P10) As variáveis que PEDEM o modelo de linguagem no modo local. Vazias (o padrão): o
// llama-swap não sobe, nada é baixado e o LLM_URL não é preenchido — a moderação roda sem LLM.
export const VARIAVEIS_DO_LLM_LOCAL = Object.freeze(["MODELO", "MODELO_MODERACAO", "MODELO_VISAO", "LLM_MODEL_VISAO"]);
export const llmLocalPedidoPor = (env = e) => VARIAVEIS_DO_LLM_LOCAL.filter((k) => String(env[k] ?? "").trim());
const urlLocalDoLLM = () => `http://127.0.0.1:${numeroDoEnv("LLAMA_PORTA")}`;
// Quem ligou o LLM neste boot: só os NOMES das variáveis (nunca o valor), para o log do boot e o `&debug`.
// Vazio = a moderação roda sem modelo de linguagem. (O LLM_URL que o próprio boot preencheu não conta.)
export function llmLigadoPor(env = e) {
  if (!iaLigada()) return [];
  const nomes = modoIA() === "local" ? llmLocalPedidoPor(env) : [];
  const url = String(env.LLM_URL ?? "").trim().replace(/\/$/, "");
  if (url && !(nomes.length && url === urlLocalDoLLM())) nomes.push("LLM_URL");
  return nomes;
}

if (iaLigada()) {
  if (modoIA() === "local") {
    // O llama-server embutido (iniciar.js) escuta em LLAMA_PORTA (8082) — (P7) a mesma porta para quem
    // sobe e para quem chama: antes LLAMA_PORTA=18082 mudava o serviço e o bot seguia chamando a 8082
    // (P10) antes: sempre. agora: só quando um modelo foi pedido — sem isso não há servidor de modelos
    // para chamar, e o bot sabe (modelo.temJuiz) que roda sem LLM
    if (!e.LLM_URL && llmLocalPedidoPor().length) e.LLM_URL = urlLocalDoLLM();
  }
  // A visão (a rota /moderar-imagem do ia-servico) só existe quando LLM_MODEL_VISAO existe
  // (no modo local com llama-swap o iniciar.js já define "visao").
  if (e.MODELO_VISAO && !e.LLM_MODEL_VISAO) e.LLM_MODEL_VISAO = e.MODELO_VISAO;

  // Só moderação (o antigo modo enxuto, CONVERSA=0, virou o único): o modelo sai da memória
  // depois de 5 min parado (os pedidos são esporádicos). (P4, revisão) O LLAMA_CTX não é mais
  // baixado para 4096 aqui: vale o padrão do iniciar.js (8192) — a visão precisa de contexto
  // para a imagem, e o juiz que quiser menos usa o LLAMA_CTX_MODERACAO.
  if (!e.IA_TTL) e.IA_TTL = "300";
}

// "Este servidor está na lista?" para as variáveis de lista (TTS_SERVIDORES,
// RSS_SERVIDORES…): ids separados por vírgula, "*" = todos. Lido na hora —
// antes cada módulo tinha a sua cópia desta conta.
// `vazio` (P7): o que a lista VAZIA quer dizer — false = ninguém (TTS), true = todos (RSS, webhooks).
export function servidorNaLista(variavel, serverId, { vazio = false } = {}) {
  const lista = (process.env[variavel] || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!lista.length) return vazio === true;
  return lista.includes("*") || (!!serverId && lista.includes(serverId));
}

// (P7, C10) O endereço padrão dos serviços embutidos sai da MESMA porta que o iniciar.js dá a eles.
export const urlPadraoDaIA = () => `http://127.0.0.1:${numeroDoEnv("IA_PORTA")}`;
export const urlPadraoDaVoz = () => `http://127.0.0.1:${numeroDoEnv("VOZ_PORTA")}`;

// (P7, C2) A conferência do boot do bot: token e .env, ANTES de qualquer outra coisa (o main.js a chama
// pelo core/boot-env.js, o primeiro import depois deste). Devolve a lista; vazia = pode subir.
export function problemasDoBot(env = e) {
  const p = [];
  const token = String(env.BOT_TOKEN ?? "").trim();
  if (!token || token === "cole_seu_token_aqui") p.push("BOT_TOKEN não definido (Portainer/Dockge: no bloco `environment` da stack, e RECRIE o container; local: um .env no diretório de onde você chama o node)");
  return [...p, ...problemasDoEnv()];
}

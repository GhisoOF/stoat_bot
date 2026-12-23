
// Tira acentos, baixa a caixa e unifica separadores.
function normalizar(txt) {
  return String(txt ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Nome legível a partir do ID IANA: "America/Sao_Paulo" → "Sao Paulo".
export function cidadeDoFuso(zona) {
  const parte = String(zona).split("/").pop() ?? zona;
  return parte.replace(/_/g, " ");
}

const APELIDOS = {
  "sp": "America/Sao_Paulo",
  "sampa": "America/Sao_Paulo",
  "brasilia": "America/Sao_Paulo",
  "brasil": "America/Sao_Paulo",
  "rio": "America/Sao_Paulo",
  "rio de janeiro": "America/Sao_Paulo",
  "nova york": "America/New_York",
  "nova iorque": "America/New_York",
  "ny": "America/New_York",
  "nyc": "America/New_York",
  "eua": "America/New_York",
  "la": "America/Los_Angeles",
  "california": "America/Los_Angeles",
  "espanha": "Europe/Madrid",
  "portugal": "Europe/Lisbon",
  "lisboa": "Europe/Lisbon",
  "japao": "Asia/Tokyo",
  "toquio": "Asia/Tokyo",
  "japan": "Asia/Tokyo",
  "alemanha": "Europe/Berlin",
  "berlim": "Europe/Berlin",
  "franca": "Europe/Paris",
  "inglaterra": "Europe/London",
  "reino unido": "Europe/London",
  "londres": "Europe/London",
  "italia": "Europe/Rome",
  "roma": "Europe/Rome",
  "mexico": "America/Mexico_City",
  "cidade do mexico": "America/Mexico_City",
  "argentina": "America/Argentina/Buenos_Aires",
  "buenos aires": "America/Argentina/Buenos_Aires",
  "chile": "America/Santiago",
  "china": "Asia/Shanghai",
  "pequim": "Asia/Shanghai",
  "xangai": "Asia/Shanghai",
  "india": "Asia/Kolkata",
  "australia": "Australia/Sydney",
  "sidney": "Australia/Sydney",
  "canada": "America/Toronto",
  "utc": "UTC",
  "gmt": "UTC",
  // Estados e capitais do Brasil (1 out 2026: "que horas são em Goiás?" não
  // achava nada e o modelo chutou "dezessete horas"). A maior parte segue o
  // horário de Brasília; o Norte e o Centro-Oeste têm fusos próprios.
  "goias": "America/Sao_Paulo", "goiania": "America/Sao_Paulo",
  "distrito federal": "America/Sao_Paulo", "df": "America/Sao_Paulo",
  "sao paulo": "America/Sao_Paulo", "minas gerais": "America/Sao_Paulo", "minas": "America/Sao_Paulo", "belo horizonte": "America/Sao_Paulo", "bh": "America/Sao_Paulo",
  "espirito santo": "America/Sao_Paulo", "vitoria": "America/Sao_Paulo",
  "parana": "America/Sao_Paulo", "curitiba": "America/Sao_Paulo",
  "santa catarina": "America/Sao_Paulo", "florianopolis": "America/Sao_Paulo",
  "rio grande do sul": "America/Sao_Paulo", "porto alegre": "America/Sao_Paulo",
  "bahia": "America/Bahia", "salvador": "America/Bahia",
  "pernambuco": "America/Recife", "recife": "America/Recife",
  "paraiba": "America/Fortaleza", "joao pessoa": "America/Fortaleza",
  "ceara": "America/Fortaleza", "fortaleza": "America/Fortaleza",
  "rio grande do norte": "America/Fortaleza", "natal": "America/Fortaleza",
  "piaui": "America/Fortaleza", "teresina": "America/Fortaleza",
  "alagoas": "America/Maceio", "maceio": "America/Maceio",
  "sergipe": "America/Maceio", "aracaju": "America/Maceio",
  "maranhao": "America/Fortaleza", "sao luis": "America/Fortaleza",
  "para": "America/Belem", "belem": "America/Belem",
  "amapa": "America/Belem", "macapa": "America/Belem",
  "tocantins": "America/Araguaina", "palmas": "America/Araguaina",
  "amazonas": "America/Manaus", "manaus": "America/Manaus",
  "roraima": "America/Boa_Vista", "boa vista": "America/Boa_Vista",
  "rondonia": "America/Porto_Velho", "porto velho": "America/Porto_Velho",
  "mato grosso": "America/Cuiaba", "cuiaba": "America/Cuiaba",
  "mato grosso do sul": "America/Campo_Grande", "campo grande": "America/Campo_Grande",
  "acre": "America/Rio_Branco", "rio branco": "America/Rio_Branco",
  "fernando de noronha": "America/Noronha", "noronha": "America/Noronha",
  "madri": "Europe/Madrid", "madrid": "Europe/Madrid",
};

let _zonas = null;
function zonas() {
  if (!_zonas) {
    try { _zonas = Intl.supportedValuesOf("timeZone"); }
    catch { _zonas = ["UTC"]; }   // runtime sem ICU completo: ao menos não quebra
  }
  return _zonas;
}

// (12 nov 2026, P7 — R10) `&fuso 1,1,1,…` (2.000 caracteres) travava o laço de eventos por 0,5 s: cada
// pedaço entre `,` ou `/` chamava a busca de novo, e cada busca normalizava as ~420 zonas cinco vezes
// (~2 milhões de normalizações por mensagem, de qualquer membro). Agora:
//   • as zonas são normalizadas UMA vez (o índice abaixo);
//   • o termo vale até TERMO_MAX caracteres (nenhum nome de cidade ou ID IANA chega perto) e até
//     PEDACOS_MAX pedaços — o custo de uma busca é fixo, não cresce com o texto;
//   • os apelidos só por chave própria (`constructor` e `__proto__` achavam o protótipo do objeto).
export const TERMO_MAX = 60, PEDACOS_MAX = 6;
let _indice = null;
function indice() {
  _indice ??= zonas().map((z) => ({ z, id: normalizar(z), cidade: normalizar(cidadeDoFuso(z)) }));
  return _indice;
}
const SEM_FUSO = () => ({ exato: null, candidatos: [] });

function buscarUm(alvo) {
  // 1) apelido conhecido
  if (Object.hasOwn(APELIDOS, alvo)) return { exato: APELIDOS[alvo], candidatos: [] };
  const lista = indice();

  // 2) ID IANA digitado por inteiro ("America/Sao_Paulo")
  const idExato = lista.find((x) => x.id === alvo);
  if (idExato) return { exato: idExato.z, candidatos: [] };

  // 3) cidade idêntica ("sao paulo" → America/Sao_Paulo)
  const porCidade = lista.filter((x) => x.cidade === alvo).map((x) => x.z);
  if (porCidade.length === 1) return { exato: porCidade[0], candidatos: [] };
  if (porCidade.length > 1) return { exato: null, candidatos: porCidade };

  const começa = lista.filter((x) => x.cidade.startsWith(alvo)).map((x) => x.z);
  if (começa.length === 1) return { exato: começa[0], candidatos: [] };
  if (começa.length > 1) return { exato: null, candidatos: começa.slice(0, 10) };

  // 5) qualquer parte do ID contém o termo
  const contem = lista.filter((x) => x.id.includes(alvo)).map((x) => x.z);
  if (contem.length === 1) return { exato: contem[0], candidatos: [] };
  return { exato: null, candidatos: contem.slice(0, 10) };
}

export function buscarFuso(termo) {
  const bruto = String(termo ?? "");
  if (bruto.length > TERMO_MAX * 4) return SEM_FUSO();   // nem normaliza um texto enorme
  const alvo = normalizar(bruto);
  if (!alvo || alvo.length > TERMO_MAX) return SEM_FUSO();

  // "Madrid, Espanha" / "Lisboa/Portugal": o primeiro pedaço que for um fuso (o ID IANA inteiro,
  // "America/Sao_Paulo", cai na busca normal — vence antes)
  if (/[\/,]/.test(alvo) && !Object.hasOwn(APELIDOS, alvo) && !indice().some((x) => x.id === alvo)) {
    for (const pedaco of alvo.split(/[\/,]/).map((p) => p.trim()).filter(Boolean).slice(0, PEDACOS_MAX)) {
      const r = buscarUm(pedaco);
      if (r.exato) return r;
    }
  }
  return buscarUm(alvo);
}

/** Confere se um ID IANA é utilizável neste runtime. */
export function fusoValido(zona) {
  try { new Intl.DateTimeFormat("en", { timeZone: zona }); return true; }
  catch { return false; }
}

/**
 * Hora atual de um fuso, já formatada.
 * @returns {{hora, data, diaSemana, offset, offsetMin}}
 */
export function agoraEm(zona, { lang = "pt", formato24 = true, quando = new Date() } = {}) {
  const locale = lang === "en" ? "en-US" : lang === "es" ? "es-ES" : "pt-BR";
  const hora = new Intl.DateTimeFormat(locale, {
    timeZone: zona, hour: "2-digit", minute: "2-digit", hour12: !formato24,
  }).format(quando);
  const data = new Intl.DateTimeFormat(locale, {
    timeZone: zona, day: "2-digit", month: "2-digit",
  }).format(quando);
  const diaSemana = new Intl.DateTimeFormat(locale, {
    timeZone: zona, weekday: "short",
  }).format(quando).replace(/\.$/, "");

  // Offset em minutos, pelas partes do Intl (P2: sem reler texto do toLocaleString)
  const offsetMin = deslocamento(zona, quando);

  const sinal = offsetMin < 0 ? "-" : "+";
  const abs = Math.abs(offsetMin);
  const offset = `UTC${sinal}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;

  return { hora, data, diaSemana, offset, offsetMin };
}

/** Diferença legível entre dois fusos ("3h à frente", "mesma hora"). */
export function diferenca(zonaA, zonaB, lang = "pt", quando = new Date()) {
  const a = agoraEm(zonaA, { quando }).offsetMin;
  const b = agoraEm(zonaB, { quando }).offsetMin;
  const d = a - b;
  if (d === 0) return lang === "en" ? "same time" : lang === "es" ? "misma hora" : "mesma hora";
  const h = Math.floor(Math.abs(d) / 60);
  const m = Math.abs(d) % 60;
  const dur = m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  if (lang === "en") return d > 0 ? `${dur} ahead` : `${dur} behind`;
  if (lang === "es") return d > 0 ? `${dur} adelante` : `${dur} atrás`;
  return d > 0 ? `${dur} à frente` : `${dur} atrás`;
}

// ── P2 (31 out 2026): o fuso do servidor e a conversão de horário ────────────

// O fuso padrão de cada idioma do servidor (o `&fuso 21:30` sem cidade e o horário
// do telejornal do `&rss`). Português → Brasília (onde está a maior parte de quem
// fala português no Stoat); espanhol → Madrid (o dono do bot mora lá, e é o fuso
// da Espanha peninsular); inglês → UTC (não há um fuso "do inglês").
export const FUSO_DO_IDIOMA = { pt: "America/Sao_Paulo", es: "Europe/Madrid", en: "UTC" };

// O fuso do servidor: a cidade de referência do `&fuso` (se a staff montou a lista),
// senão o do idioma. `lang` é o idioma efetivo (idiomaDe) — quem chama sabe qual é.
export function fusoDoServidor(config, lang = "en") {
  const ref = config?.fusos?.principal;
  if (ref && fusoValido(ref)) return ref;
  return FUSO_DO_IDIOMA[lang] ?? "UTC";
}

// "21:30", "21h", "21h30", "9pm", "9:30 pm", "21.30" → { h, m }; o resto → null.
// Número solto ("21") não vale: seria confundido com outro argumento.
export function lerHorario(texto) {
  const s = String(texto ?? "").trim().toLowerCase().replace(/\s+/g, "");
  const m = s.match(/^(\d{1,2})(?:(?:[:.h](\d{2}))|h)?(am|pm)?$/);
  if (!m || (!m[2] && !m[3] && !s.includes("h"))) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (m[3]) { if (h < 1 || h > 12) return null; h = (h % 12) + (m[3] === "pm" ? 12 : 0); }
  if (h > 23 || min > 59) return null;
  return { h, m: min };
}

// O deslocamento (minutos) de um fuso num instante, pelas partes do Intl (sem
// reler texto formatado, que muda de runtime para runtime).
export function deslocamento(zona, quando = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: zona, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(quando).filter((x) => x.type !== "literal").map((x) => [x.type, Number(x.value)]));
  const comoUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
  return Math.round((comoUtc - Math.floor(quando.getTime() / 1000) * 1000) / 60000);
}

// O dia (AAAA-MM-DD) de um instante num fuso — "o telejornal de hoje já saiu?"
export function diaEm(zona, quando = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" }).format(quando);
}

// O instante (ms) em que é `h:m` no fuso, no dia que `base` tem nesse fuso.
export function instanteEm({ h, m }, zona, base = new Date()) {
  const [a, mes, d] = diaEm(zona, base).split("-").map(Number);
  const local = Date.UTC(a, mes - 1, d, h, m);
  let t = local - deslocamento(zona, new Date(local)) * 60000;
  t = local - deslocamento(zona, new Date(t)) * 60000;   // segunda volta: acerta a virada do horário de verão
  return t;
}

// A próxima vez (estritamente depois de `agora`) em que é `h:m` no fuso.
export function proximoInstante(hm, zona, agora = Date.now()) {
  const t = instanteEm(hm, zona, new Date(agora));
  if (t > agora) return t;
  // (23 dez 2026) antes: `agora + 24 h` — na véspera da virada do horário de verão o dia tem 23 h, e
  // perto da meia-noite as 24 h caíam dois dias à frente (um dia inteiro sem telejornal). Agora: o
  // meio-dia de hoje no fuso + 24 h, que cai sempre dentro de amanhã.
  return instanteEm(hm, zona, new Date(instanteEm({ h: 12, m: 0 }, zona, new Date(agora)) + 24 * 3600_000));
}

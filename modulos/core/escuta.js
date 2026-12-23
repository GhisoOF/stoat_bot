// escuta.js — canal que o bot VÊ mas não OUVE (23 dez 2026).
//
// O caso: a staff libera um canal para o bot, ele consegue escrever lá (boas-vindas,
// RSS, log, resposta a webhook), mas não responde a comando nenhum naquele canal.
//
// A causa está no servidor de eventos do Stoat (medido na 0.16.5, numa instância local):
// a lista de canais que a conexão do bot ESCUTA é montada no `Ready`. Quando o canal é
// liberado mexendo na permissão DO CANAL (a permissão padrão dele, ou a de um cargo que
// o bot já tem), o Stoat não manda `ChannelCreate` e não inscreve a conexão no canal:
// a API passa a aceitar o envio do bot, mas nenhuma mensagem de lá chega a ele — nem o
// `&ping`. (Dar um CARGO ao bot ou mudar a permissão do SERVIDOR funciona: aí vem um
// `Bulk` com o `ChannelCreate`.) O defeito durava até o bot reiniciar.
//
// O conserto do lado do bot: saber em quais canais a conexão está inscrita (os do
// `Ready`, mais os `ChannelCreate`, menos os `ChannelDelete`) e, quando um canal de
// servidor que o bot VÊ pela API não está nessa lista, refazer a conexão do WebSocket —
// só a conexão, o processo continua de pé. O `Ready` novo traz o canal e a inscrição.
//
// Como o bot descobre, se nada chega pelo canal surdo:
//   • uma ronda: de tempos em tempos (CANAIS_CONFERIR_S), UM servidor que tenha canal
//     fora da lista é conferido com um pedido só (`GET /servers/:id?include_channels`,
//     que devolve apenas os canais que o bot vê). Servidor sem canal escondido não
//     gasta pedido nenhum;
//   • qualquer busca de canal que dê certo (`canalBuscado`) para um canal fora da lista;
//   • depois de uma mudança num servidor (cargo, canal, permissão, o bot entrou ou perdeu um
//     canal), esse servidor é reconferido algumas vezes nos minutos seguintes (`RECONFERIR_MS`):
//     quem está mexendo nas permissões costuma levar alguns passos até abrir o canal ao bot, e a
//     última mexida — a que libera — é justamente a que não manda evento nenhum.
//
// Freios: os pedidos de reconexão se agrupam, há um intervalo mínimo entre duas
// reconexões, e um canal que continua fora da lista depois de reconectar não é
// tentado de novo por um bom tempo (nunca vira laço de reconexão).

const AGRUPAR_MS = 2000;                 // espera para juntar vários canais numa reconexão só
const ENTRE_RECONEXOES_MS = 60_000;      // no máximo uma reconexão por minuto
const DESISTENCIA_MS = 30 * 60_000;      // canal que não voltou: só tenta de novo depois disto
const RECONFERIR_MS = [15_000, 75_000, 4 * 60_000, 12 * 60_000];   // depois de uma mudança no servidor

export function criarEscuta({
  client,
  verServidor,                           // async (serverId) → { ok, json: { channels: [{ _id }] } }
  intervaloMs = 0,                       // 0 = sem ronda
  agruparMs = AGRUPAR_MS,
  entreReconexoesMs = ENTRE_RECONEXOES_MS,
  desistenciaMs = DESISTENCIA_MS,
  reconferirMs = RECONFERIR_MS,
  agora = Date.now,
  registro = console,
} = {}) {
  const inscritos = new Set();           // canais que o servidor de eventos disse que a conexão escuta
  const pendentes = new Set();           // surdos à espera da próxima reconexão
  const tentados = new Map();            // canalId → ms da reconexão feita por causa dele
  const reconferir = new Map();          // serverId → [ms em que conferir de novo] (houve mudança nele)
  let aguardando = new Set();            // os canais da reconexão em curso
  let viuReady = false;                  // sem o 1º Ready não se sabe nada: não se faz nada
  let pedida = false;                    // a desconexão em curso foi pedida daqui
  let ultimaReconexao = 0;
  let relogioReconexao = null;
  let relogioRonda = null;
  let cursor = 0;

  // O que o servidor de eventos conta sobre os canais da conexão
  function anotar(ev) {
    switch (ev?.type) {
      case "Bulk":
        for (const item of ev.v ?? []) anotar(item);
        break;
      case "Ready":
        inscritos.clear();
        for (const c of ev.channels ?? []) if (c?._id) inscritos.add(c._id);
        viuReady = true;
        aoReady();
        break;
      case "ChannelCreate":
        if (ev._id) inscritos.add(ev._id);
        break;
      case "ServerCreate":
        for (const c of ev.channels ?? []) if (c?._id) inscritos.add(c._id);
        break;
      case "ChannelDelete":
        if (ev.id) inscritos.delete(ev.id);
        break;
    }
  }

  function aoReady() {
    if (!pedida) return;
    pedida = false;
    const voltaram = [...aguardando].filter((id) => inscritos.has(id));
    const faltam = [...aguardando].filter((id) => !inscritos.has(id));
    aguardando = new Set();
    for (const id of voltaram) tentados.delete(id);
    if (voltaram.length) registro.info(`[CANAL] reconectado: ${voltaram.length} canal(is) recém-liberado(s) agora são ouvidos (${voltaram.join(", ")})`);
    if (faltam.length) registro.warn(`[CANAL] ${faltam.length} canal(is) continuam fora da conexão depois de reconectar (${faltam.join(", ")}) — nova tentativa só em ${Math.round(desistenciaMs / 60_000)} min`);
  }

  // Fora da lista da conexão — e ainda não tentado há pouco
  function podeSerSurdo(id) {
    if (!viuReady || !id || inscritos.has(id)) return false;
    const quando = tentados.get(id);
    if (quando !== undefined && agora() - quando < desistenciaMs) return false;
    return true;
  }

  // Estes canais o bot VÊ (a API confirmou): se estão fora da lista, reconecta
  function pedir(ids) {
    for (const id of ids) if (podeSerSurdo(id)) pendentes.add(id);
    if (!pendentes.size) return false;
    if (relogioReconexao) return true;
    const espera = Math.max(agruparMs, ultimaReconexao + entreReconexoesMs - agora());
    relogioReconexao = setTimeout(reconectar, espera);
    relogioReconexao.unref?.();
    return true;
  }

  function reconectar() {
    relogioReconexao = null;
    const ids = [...pendentes].filter((id) => !inscritos.has(id));
    pendentes.clear();
    if (!ids.length) return false;
    // Só derruba o socket: o `autoReconnect` da stoat.js refaz a conexão sozinho. (Chamar
    // `client.connect()` com a conexão aberta deixa dois sockets vivos na 7.3.6.)
    if (typeof client?.events?.disconnect !== "function") return false;
    for (const id of ids) tentados.set(id, agora());
    aguardando = new Set(ids);
    ultimaReconexao = agora();
    pedida = true;
    registro.info(`[CANAL] ${ids.length} canal(is) liberado(s) ao bot sem aviso do Stoat (${ids.join(", ")}) — refazendo a conexão para passar a ouvi-lo(s)`);
    client.events.disconnect();
    return true;
  }

  // Uma busca de canal deu certo (o bot o vê): se a conexão não o escuta, reconecta.
  // Só canal de servidor — DM e grupo não passam por permissão de canal.
  function canalBuscado(canal) {
    const id = canal?.id;
    if (!id || !(canal.serverId ?? canal.server?.id)) return false;
    if (!podeSerSurdo(id)) return false;
    return pedir([id]);
  }

  const candidatosDe = (server) => [...(server?.channelIds ?? [])].filter(podeSerSurdo);

  // Um servidor: dos canais fora da lista, quais o bot já vê? Um pedido só; nenhum se não há candidato.
  async function conferirServidor(server) {
    const candidatos = candidatosDe(server);
    if (!candidatos.length) return { pedidos: 0, surdos: [] };
    let r;
    try { r = await verServidor(server.id); }
    catch (e) { return { pedidos: 1, surdos: [], erro: e?.message ?? String(e) }; }
    if (!r?.ok) return { pedidos: 1, surdos: [], erro: r?.erro ?? `HTTP ${r?.status}` };
    const visiveis = new Set((r.json?.channels ?? []).map((c) => (c && typeof c === "object" ? c._id : null)).filter(Boolean));
    const surdos = candidatos.filter((id) => visiveis.has(id));
    if (surdos.length) pedir(surdos);
    return { pedidos: 1, surdos };
  }

  // Houve mudança neste servidor (cargo, canal, permissão, o bot entrou ou perdeu um canal): ele é
  // reconferido algumas vezes nos próximos minutos. Uma mudança nova recomeça a contagem — as
  // conferências são do fim da mexida, não de cada passo dela.
  function priorizar(serverId) {
    if (!serverId) return;
    const t = agora();
    reconferir.set(serverId, reconferirMs.map((ms) => t + ms));
    if (reconferir.size > 500) reconferir.delete(reconferir.keys().next().value);   // teto: nunca cresce sem fim
  }

  // O servidor cuja reconferência venceu há mais tempo (e tira essa marca dele)
  function proximoVencido() {
    const t = agora();
    let melhor = null, quando = Infinity;
    for (const [sid, vezes] of reconferir) {
      if (vezes[0] <= t && vezes[0] < quando) { melhor = sid; quando = vezes[0]; }
    }
    if (melhor === null) return null;
    const vezes = reconferir.get(melhor).filter((v) => v > t);   // as já vencidas valem por UMA conferência
    if (vezes.length) reconferir.set(melhor, vezes); else reconferir.delete(melhor);
    return melhor;
  }

  // Um passo da ronda: o próximo servidor COM candidato (os de reconferência vencida primeiro)
  async function passo() {
    if (!viuReady || pedida) return null;
    const servidores = [...(client?.servers?.values?.() ?? [])];
    if (!servidores.length) return null;
    let escolhido = null;
    for (let sid = proximoVencido(); sid !== null && !escolhido; sid = proximoVencido()) {
      const s = servidores.find((x) => x?.id === sid);
      if (s && candidatosDe(s).length) escolhido = s;   // sem canal fora da lista: nada a perguntar
    }
    for (let i = 0; !escolhido && i < servidores.length; i++) {
      const s = servidores[(cursor + i) % servidores.length];
      if (candidatosDe(s).length) { escolhido = s; cursor = (cursor + i + 1) % servidores.length; }
    }
    if (!escolhido) return null;
    return conferirServidor(escolhido);
  }

  function iniciar() {
    if (!(intervaloMs > 0) || relogioRonda) return false;
    const rodar = async () => {
      try { await passo(); }
      catch (e) { registro.error("[CANAL] ronda dos canais:", e?.message ?? e); }
      relogioRonda = setTimeout(rodar, intervaloMs);
      relogioRonda.unref?.();
    };
    relogioRonda = setTimeout(rodar, intervaloMs);
    relogioRonda.unref?.();
    return true;
  }

  function parar() {
    clearTimeout(relogioRonda); relogioRonda = null;
    clearTimeout(relogioReconexao); relogioReconexao = null;
  }

  return {
    anotar, canalBuscado, conferirServidor, priorizar, passo, iniciar, parar,
    // a desconexão que está acontecendo foi pedida daqui? (o log do main.js não a chama de queda)
    reconexaoPedida: () => pedida,
    inscrito: (id) => inscritos.has(id),
    reconferenciasDe: (serverId) => (reconferir.get(serverId) ?? []).length,
  };
}

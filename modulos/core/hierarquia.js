// A hierarquia de cargos do Stoat, num lugar só (antes havia uma cópia no
// nivel.js e outra no debug). Regra do backend: rank MENOR = cargo mais ALTO;
// o bot só edita quem está abaixo do cargo mais alto dele, e só dá cargos que
// também estão abaixo (crates/delta/src/routes/servers/member_edit.rs).

import { tipoDoErro } from "./erros.js";

export const idsDeCargos = (membro) => (membro?.roles ?? []).map((r) => r?.id ?? r).filter(Boolean);

export function cargoDe(server, id) {
  try { return server?.roles?.get?.(id) ?? server?.roles?.[id] ?? null; } catch { return null; }
}

// rank de um cargo, ou null se o cargo não existe / não tem rank
export function rankDoCargo(server, id) {
  const r = cargoDe(server, id);
  return Number.isFinite(r?.rank) ? r.rank : null;
}

// o cargo mais alto de um membro (Infinity = sem cargo nenhum, o mais baixo)
export function rankDoMembro(server, membro) {
  const ranks = idsDeCargos(membro).map((id) => rankDoCargo(server, id)).filter((r) => r !== null);
  return ranks.length ? Math.min(...ranks) : Infinity;
}

// ── Quem PEDE também precisa estar acima (15 out 2026) ───────────────────────
// Até aqui só se conferia a hierarquia da Judy. Um moderador de cargo baixo
// (ou alguém com cargo de staff do &acesso, que ganha as permissões sem tê-las
// no Stoat) usava a Judy para dar a si mesmo — ou a quem entra — um cargo
// acima do dele (`&reactionrole add`, `&autorole`, a loja da economia), e para
// expulsar ou banir quem está acima dele. A regra é a mesma do Stoat: só se
// mexe no que está ABAIXO do seu cargo mais alto. Dono do servidor e dono do
// bot passam sempre.
async function membroDeQuemPede(server, message) {
  try { if (message?.member && (message.member.roles ?? null) !== null) return message.member; } catch {}
  return await server?.fetchMember?.(message?.authorId)?.catch?.(() => null) ?? null;
}
const passaSempre = (server, message, ctx) =>
  !!ctx?.ehSuperAdmin?.(message?.authorId) || (!!server?.ownerId && server.ownerId === message?.authorId);

// Pode dar/configurar este cargo? → { ok } ou { ok:false, pt, en }
export async function podeUsarCargo(server, message, roleId, ctx) {
  const lista = server?.roles;
  const conhecida = typeof lista?.get === "function" ? lista.size > 0 : (lista && Object.keys(lista).length > 0);
  if (conhecida && !cargoDe(server, roleId)) {
    return { ok: false, pt: "esse cargo não existe neste servidor", en: "that role doesn't exist on this server", es: "ese rol no existe en este servidor" };
  }
  if (passaSempre(server, message, ctx)) return { ok: true };
  const rankCargo = rankDoCargo(server, roleId);
  if (rankCargo === null) return { ok: true };   // sem a lista de cargos: o Stoat decide
  const membro = await membroDeQuemPede(server, message);
  if (!membro) return { ok: false, pt: "não consegui conferir os seus cargos — tente de novo", en: "I couldn't check your roles — try again", es: "no pude comprobar tus roles — inténtalo de nuevo" };
  if (rankDoMembro(server, membro) < rankCargo) return { ok: true };
  return { ok: false,
    pt: `<%${roleId}> está **no mesmo nível ou acima** do seu cargo mais alto — você só pode usar cargos abaixo do seu`,
    en: `<%${roleId}> is **at or above** your highest role — you can only use roles below yours`,
    es: `<%${roleId}> está **al mismo nivel o por encima** de tu rol más alto — solo puedes usar roles por debajo del tuyo` };
}

// O erro diz "não existe"? (o tipo NotFound do Stoat, em qualquer formato, ou o HTTP 404)
function naoEncontrado(e) {
  if (tipoDoErro(e) === "NotFound") return true;
  const status = e?.response?.status ?? e?.status ?? null;
  return status === 404 || /\bNotFound\b/.test(typeof e === "string" ? e : String(e?.message ?? ""));
}

// Pode agir (expulsar, banir, silenciar) sobre esta pessoa? → { ok } ou { ok:false, pt, en }
export async function podeAgirSobre(server, message, alvoId, ctx) {
  if (alvoId && server?.ownerId === alvoId && message?.authorId !== alvoId) {
    return { ok: false, pt: "ninguém age sobre o dono do servidor", en: "nobody can act on the server owner", es: "nadie puede actuar sobre el dueño del servidor" };
  }
  if (passaSempre(server, message, ctx)) return { ok: true };
  // (P7, C4 — R9) falha FECHADA: só "não é membro" (NotFound, ou a busca devolveu nada) segue. Antes
  // qualquer erro da busca (429 do balde /servers, timeout, 5xx) virava "não é membro" e o moderador de
  // cargo baixo passava na hierarquia contra um admin que estava fora do cache.
  let alvo = null;
  try { alvo = await server?.fetchMember?.(alvoId) ?? null; }
  catch (e) {
    if (!naoEncontrado(e)) {
      return { ok: false, pt: "não consegui conferir os cargos da pessoa — tente de novo", en: "I couldn't check that person's roles — try again", es: "no pude comprobar los roles de la persona — inténtalo de nuevo" };
    }
  }
  if (!alvo) return { ok: true };   // não é membro (ban por ID de quem já saiu)
  const autor = await membroDeQuemPede(server, message);
  if (!autor) return { ok: false, pt: "não consegui conferir os seus cargos — tente de novo", en: "I couldn't check your roles — try again", es: "no pude comprobar tus roles — inténtalo de nuevo" };
  if (rankDoMembro(server, autor) < rankDoMembro(server, alvo)) return { ok: true };
  return { ok: false,
    pt: `<@${alvoId}> tem um cargo **no mesmo nível ou acima** do seu`,
    en: `<@${alvoId}> has a role **at or above** yours`,
    es: `<@${alvoId}> tiene un rol **al mismo nivel o por encima** del tuyo` };
}

// ── Editar os cargos de alguém sem tropeçar em cargo apagado ─────────────────
// O backend recusa (InvalidRole) qualquer cargo que esteja SENDO ADICIONADO e
// não exista. A lista de cargos que a stoat.js guarda do membro pode ter um
// cargo que já foi apagado (o servidor apagou, o cache não soube): ao reenviar
// a lista inteira, esse id conta como "adicionado" e a edição toda morre.
// Foi o "Não consegui abrir o ticket: cargo inválido ou apagado" de 2 out 2026.
// Aqui: os cargos atuais passam pelo cache do SERVIDOR (que sabe o que existe),
// e um cargo recém-criado que o servidor ainda não enxerga ganha mais uma chance.
export function semCargosApagados(server, ids) {
  const lista = server?.roles;
  const conhecido = typeof lista?.get === "function" ? lista.size > 0 : (lista && Object.keys(lista).length > 0);
  if (!conhecido) return [...ids];   // sem a lista de cargos, não dá para julgar
  return ids.filter((id) => !!cargoDe(server, id));
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Uma coisa de cada vez por chave (12 nov 2026, P7) ────────────────────────
// A edição de cargos é "ler a lista → mandar a lista INTEIRA". Duas edições do mesmo membro ao mesmo
// tempo liam a mesma lista velha e a segunda apagava a primeira (clicar 🔔 e 🎉 em seguida deixava só o
// segundo cargo; o cargo do ticket sumia com uma reação; duas compras debitavam duas vezes).
// `emSerie(chave, fn)`: cada `fn` da mesma chave só começa quando a anterior terminou (deu certo ou não).
// A chave sai do Map quando a fila dela esvazia; quem está na frente e não volta em ESPERA_MAX_MS perde a
// vez (uma chamada pendurada não tranca a pessoa para sempre).
const filas = new Map();   // chave → a cauda da fila
const ESPERA_MAX_MS = 30_000;
export function emSerie(chave, fn) {
  const anterior = filas.get(chave);
  const vez = !anterior ? Promise.resolve() : new Promise((ok) => {
    const t = setTimeout(ok, ESPERA_MAX_MS); t.unref?.();
    anterior.then(() => { clearTimeout(t); ok(); });
  });
  const minha = vez.then(fn);
  const cauda = minha.then(() => {}, () => {});
  filas.set(chave, cauda);
  cauda.then(() => { if (filas.get(chave) === cauda) filas.delete(chave); });
  return minha;
}
export const _filasAbertas = () => filas.size;   // só testes

// A lista que a stoat.js guarda do membro só muda quando o evento do servidor chega — DEPOIS de a
// edição voltar. Por alguns segundos, a lista certa é a que nós mesmos acabamos de mandar: fica lembrada
// e vale enquanto o cache continuar SENDO o de antes da nossa edição — a mesma lista (o mesmo objeto: a
// stoat.js troca a lista inteira quando o evento chega) com o mesmo conteúdo. Se ele mudou, vale o cache.
const lembradas = new Map();   // "servidor:membro" → { ref, antes, depois, em }
const LEMBRA_MS = 15_000, MAX_LEMBRADAS = 500;
const idDoMembro = (membro) => { const i = membro?.id?.user ?? membro?.user?.id ?? membro?.id ?? null; return typeof i === "string" && i ? i : null; };
const chaveDoMembro = (server, membro) => { const u = idDoMembro(membro); return u && server?.id ? `${server.id}:${u}` : null; };
const mesmaLista = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
// os cargos do membro AGORA (com a nossa última edição, se o cache ainda não soube dela)
export function cargosAtuais(server, membro, agora = Date.now()) {
  const lidos = idsDeCargos(membro);
  const k = chaveDoMembro(server, membro);
  const l = k ? lembradas.get(k) : null;
  if (!l) return lidos;
  if (agora - l.em >= LEMBRA_MS || membro?.roles !== l.ref || !mesmaLista(lidos, l.antes)) { lembradas.delete(k); return lidos; }
  return [...l.depois];
}
function lembrar(server, membro, antes, depois) {
  const k = chaveDoMembro(server, membro);
  if (!k) return;
  lembradas.delete(k); lembradas.set(k, { ref: membro?.roles, antes, depois, em: Date.now() });
  if (lembradas.size > MAX_LEMBRADAS) lembradas.delete(lembradas.keys().next().value);
}
// espera as edições de cargo desse membro que estão em andamento (quem vai CONFERIR os cargos antes de agir)
export const esperarCargos = (server, membro) => { const k = chaveDoMembro(server, membro); return (k && filas.get(`cargos:${k}`)) || Promise.resolve(); };

// `calcular(atuais)` devolve a lista nova de cargos (ex.: atuais + 1, atuais − 1). Recebe SEMPRE a lista
// de depois da edição anterior do mesmo membro (fila por servidor:membro) — calcule a partir dela, nunca
// de uma lista lida antes de chamar.
export function editarCargos(server, membro, calcular, opcoes = {}) {
  const k = chaveDoMembro(server, membro);
  return k ? emSerie(`cargos:${k}`, () => editarAgora(server, membro, calcular, opcoes)) : editarAgora(server, membro, calcular, opcoes);
}
async function editarAgora(server, membro, calcular, { tentativas = 3, esperaMs = 600 } = {}) {
  for (let t = 1; ; t++) {
    const lidos = idsDeCargos(membro);
    const atuais = semCargosApagados(server, cargosAtuais(server, membro));
    try {
      const novos = [...new Set(calcular(atuais))];
      const r = await membro.edit({ roles: novos });
      lembrar(server, membro, lidos, novos);
      return r;
    } catch (e) {
      const corpo = typeof e === "string" ? e : (e?.message ?? JSON.stringify(e?.response?.data ?? e ?? ""));
      if (!/InvalidRole/.test(corpo) || t >= tentativas) throw e;
      await dormir(esperaMs * t);   // o cargo acabou de nascer e o servidor ainda não o vê
    }
  }
}

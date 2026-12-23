import dns from "node:dns";

const SERVIDORES = (process.env.DNS_FALLBACK ?? "1.1.1.1,8.8.8.8")
  .split(",").map((x) => x.trim()).filter(Boolean);

const lookupDoSistema = dns.lookup;
let instalado = false;

// O resolvedor do sistema consegue traduzir um nome conhecido?
export async function sistemaResolve(nome = "api.github.com", ms = 4000) {
  return new Promise((ok) => {
    const timer = setTimeout(() => ok(false), ms);
    try {
      lookupDoSistema(nome, (erro) => { clearTimeout(timer); ok(!erro); });
    } catch { clearTimeout(timer); ok(false); }
  });
}

export function instalarFallback() {
  if (instalado || !SERVIDORES.length) return false;

  const resolvedor = new dns.promises.Resolver();
  resolvedor.setServers(SERVIDORES);

  dns.lookup = (nome, opcoes, retorno) => {
    const cb = typeof opcoes === "function" ? opcoes : retorno;
    // (o dns.lookup também aceita a família direto, como número)
    const op = typeof opcoes === "function" ? {} : typeof opcoes === "number" ? { family: opcoes } : (opcoes ?? {});

    if (/^(localhost|127\.0\.0\.1|::1)$/i.test(nome)) {
      return op.all
        ? cb(null, [{ address: "127.0.0.1", family: 4 }])
        : cb(null, "127.0.0.1", 4);
    }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(nome)) {
      return op.all ? cb(null, [{ address: nome, family: 4 }]) : cb(null, nome, 4);
    }

    // (23 dez 2026) antes: só resolve4 (nome só-IPv6 não resolvia, e `family: 6` recebia IPv4);
    // agora: IPv4 primeiro e, sem resposta, IPv6 — respeitando a família pedida
    const so4 = op.family === 4 || op.family === "IPv4";
    const so6 = op.family === 6 || op.family === "IPv6";
    const semResposta = () => Object.assign(new Error("sem resposta"), { code: "EAI_AGAIN" });
    const buscar = async () => {
      if (!so6) {
        try {
          const ips = await resolvedor.resolve4(nome);
          if (ips?.length) return { ips, familia: 4 };
          if (so4) throw semResposta();
        } catch (e) {
          if (so4) throw e;   // sem IPv4 e a família não deixa tentar o IPv6
        }
      }
      const ips = await resolvedor.resolve6(nome);
      if (!ips?.length) throw semResposta();
      return { ips, familia: 6 };
    };

    buscar()
      .then(({ ips, familia }) => {
        if (op.all) cb(null, ips.map((address) => ({ address, family: familia })));
        else cb(null, ips[0], familia);
      })
      .catch((e) => {
        const codigo = e?.code === "ENOTFOUND" ? "ENOTFOUND" : (e?.code ?? "EAI_AGAIN");
        cb(Object.assign(new Error(`getaddrinfo ${codigo} ${nome}`), { code: codigo, hostname: nome }));
      });
  };

  instalado = true;
  return true;
}

export function estaInstalado() { return instalado; }
export function servidoresUsados() { return [...SERVIDORES]; }

export async function garantirDNS() {
  if (process.env.DNS_FALLBACK === "off") {
    return { trocou: false, motivo: "desligado por DNS_FALLBACK=off" };
  }
  if (await sistemaResolve()) {
    return { trocou: false, motivo: "o DNS do sistema está resolvendo" };
  }
  const trocou = instalarFallback();
  if (!trocou) return { trocou: false, motivo: "sem servidores de fallback configurados" };

  const funciona = await new Promise((ok) => {
    dns.lookup("api.github.com", (erro) => ok(!erro));
  });
  return {
    trocou: true, funciona, servidores: SERVIDORES,
    motivo: funciona
      ? `o resolvedor do sistema falhou; usando ${SERVIDORES.join(", ")} por dentro`
      : `o resolvedor do sistema falhou e o fallback também não respondeu`,
  };
}

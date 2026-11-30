#!/usr/bin/env bash
# ══════════════════════════════════════════════════════════
#  atualizar-minipc.sh — sobe a versão nova NO MINIPC, com backup do banco
#
#  Regra: o MiniPC nunca faz commit. Ele só puxa o que o PC enviou
#  (deploy-stoat.sh) e reconstrói o container.
#
#  Instalar (no MiniPC, uma vez):
#     cp /home/void/judy-repo/scripts/atualizar-minipc.sh ~/ && chmod +x ~/atualizar-minipc.sh
#
#  Usar:
#     ~/atualizar-minipc.sh                 → CI verde? + pull + build + backup + troca + log da subida
#     ~/atualizar-minipc.sh --sem-ci        → o mesmo, SEM conferir o CI do GitHub (só em emergência)
#     ~/atualizar-minipc.sh backup          → só o backup do banco
#     ~/atualizar-minipc.sh restaurar <arq> → volta o banco de um backup
#     ~/atualizar-minipc.sh lista           → os backups que existem
#
#  Variáveis: REPO (/home/void/judy-repo), CONTAINER (stoat-bot),
#  BACKUPS (/home/void/backups-judy), MANTER (quantos backups guardar, 15),
#  DIAS_BACKUP (backup mais velho que isso é apagado, 30 — privacidade: o
#  backup tem dado pessoal; o recém-feito fica sempre),
#  REALINHAR=1 (git reset --hard origin/main em vez de pull — descarta
#  mudanças locais do checkout; o .env não é versionado e fica),
#  CI_REPO (GhisoOF/stoat_bot), CI_ESPERA_S (quanto esperar o CI terminar, 900),
#  CI_PASSO_S (de quanto em quanto tempo perguntar, 30).
#
#  (13 nov 2026, P7b — decisão do dono: "deve ter os testes para garantir a qualidade do
#  código") Antes de tocar em qualquer coisa, confere que o CI do GitHub (testes, verificador
#  do build, npm audit) está VERDE para o commit que vai subir — a API pública de check-runs,
#  sem token. CI ainda rodando: espera até CI_ESPERA_S. Vermelho, pendente além do prazo, sem
#  checagem nenhuma ou API fora → NÃO atualiza e diz por quê (o bot segue de pé na versão de
#  antes). `--sem-ci` força, com aviso. Antes: subia o que estivesse no main, testado ou não.
#
#  (12 nov 2026, P7) A imagem nova é construída ANTES de parar o container: build que
#  falha (rede, SHA256, npm ci, verificar-build) não toca em nada — a produção segue de pé
#  na versão antiga, o checkout volta ao commit de antes e o script sai com erro. Depois
#  de parado, qualquer saída com erro religa o container (ou volta à imagem anterior).
#  Sem "Logged in" em 6 min = erro, nunca "no ar".
#
#  O backup é só do banco, da config e da chave dos pseudônimos do log
#  (stoat.db*, automod-config.json, log-segredo.key), com o
#  container PARADO — SQLite copiado com o bot escrevendo pode sair corrompido.
#  Os modelos de IA, as vozes e os caches que moram no mesmo volume (dezenas de
#  GB) ficam de fora: baixam de novo sozinhos. NUNCA apaga o banco: restaurar
#  guarda o atual antes e só troca esses arquivos.
# ══════════════════════════════════════════════════════════

set -euo pipefail
# (31 out 2026) sem pager: no ssh com TERM desconhecido (xterm-kitty) o `git log` abria o less
export GIT_PAGER=cat PAGER=cat

REPO="${REPO:-/home/void/judy-repo}"
CONTAINER="${CONTAINER:-stoat-bot}"
BACKUPS="${BACKUPS:-/home/void/backups-judy}"
MANTER="${MANTER:-15}"
DIAS_BACKUP="${DIAS_BACKUP:-30}"
# (P7b) `--sem-ci` em qualquer posição; o resto são a ação e o argumento dela, como antes
SEM_CI=0; ARGS=()
for a in "$@"; do
  if [ "$a" = "--sem-ci" ]; then SEM_CI=1; else ARGS+=("$a"); fi
done
set -- ${ARGS[@]+"${ARGS[@]}"}
ACAO="${1:-tudo}"
CI_REPO="${CI_REPO:-GhisoOF/stoat_bot}"
CI_ESPERA_S="${CI_ESPERA_S:-900}"
CI_PASSO_S="${CI_PASSO_S:-30}"

erro() { printf '\n\033[31m✗ %s\033[0m\n' "$1" >&2; exit 1; }
info() { printf '\033[36m→ %s\033[0m\n' "$1"; }
okay() { printf '\033[32m✓ %s\033[0m\n' "$1"; }
avis() { printf '\033[33m! %s\033[0m\n' "$1"; }

[ -d "$REPO/.git" ] || erro "não achei o checkout em $REPO (defina REPO=…)"
cd "$REPO"
mkdir -p "$BACKUPS"

# ── (P7) nunca sair com erro deixando a produção parada ──
# PARADO=1: este script parou o container. NO_AR=1: a versão nova subiu (daí em diante não se mexe).
# NAO_RELIGAR=1: o banco está no meio de uma troca (restaurar) — religar subiria o bot num banco pela metade.
PARADO=0; NO_AR=0; NAO_RELIGAR=0; COMMIT_ANTES=""; IMAGEM_ANTES=""; NOME_IMAGEM=""
religar() {
  avis "religando a versão anterior"
  # o container antigo ainda existe com a imagem antiga? é só ligar de novo
  if [ -n "$IMAGEM_ANTES" ] && [ "$(docker inspect "$CONTAINER" --format '{{.Image}}' 2>/dev/null || true)" = "$IMAGEM_ANTES" ]; then
    if docker start "$CONTAINER" >/dev/null 2>&1; then okay "container de volta (versão anterior)"; return 0; fi
  fi
  # o compose já trocou o container: a imagem anterior volta para o nome que o compose usa, e o código também
  if [ -n "$IMAGEM_ANTES" ] && [ -n "$NOME_IMAGEM" ]; then
    docker tag "$IMAGEM_ANTES" "$NOME_IMAGEM" >/dev/null 2>&1 || true
    if [ -n "$COMMIT_ANTES" ]; then git reset -q --hard "$COMMIT_ANTES" || true; fi
    if docker compose up -d --no-build >/dev/null 2>&1; then okay "container de volta com a imagem anterior ($(printf '%s' "$IMAGEM_ANTES" | cut -c8-19))"; return 0; fi
  fi
  if docker start "$CONTAINER" >/dev/null 2>&1; then okay "container de volta"; return 0; fi
  printf '\n\033[31m✗ NÃO consegui religar o container: a produção está PARADA. Tente: docker start %s\033[0m\n' "$CONTAINER" >&2
  return 1
}
ao_sair() {
  local codigo=$?
  trap - EXIT
  if [ "$codigo" -ne 0 ] && [ "$PARADO" = "1" ] && [ "$NO_AR" = "0" ] && [ "$NAO_RELIGAR" = "0" ]; then religar || true; fi
  exit "$codigo"
}
trap ao_sair EXIT

# (31 out 2026) o receptor de webhooks passou a ficar só em 127.0.0.1 por padrão.
# Quem recebe pela rede de casa ou pela ponte do Docker (Crafty) precisa dizer.
if [ "$ACAO" != "lista" ] && ! grep -qE '^WEBHOOK_BIND=' .env 2>/dev/null; then
  printf '\033[33m! WEBHOOK_BIND não está no .env: o receptor de webhooks fica só em 127.0.0.1 (o Funnel funciona).\n  Crafty pela ponte do Docker: WEBHOOK_BIND=172.17.0.1 (e o Funnel para http://172.17.0.1:8095) ou 0.0.0.0.\033[0m\n'
fi

# O volume do /data: pergunta ao container (o nome depende da pasta do
# compose — hoje judy-repo_stoat_data). Sem container, cai no nome padrão.
volume() {
  local v
  v="$(docker inspect "$CONTAINER" --format '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' 2>/dev/null || true)"
  [ -n "$v" ] || v="$(basename "$REPO")_stoat_data"
  docker volume inspect "$v" >/dev/null 2>&1 || erro "o volume $v não existe — confira com: docker volume ls"
  printf '%s' "$v"
}

fazer_backup() {
  local vol arq
  vol="$(volume)"
  arq="$BACKUPS/stoat-data-$(date '+%Y%m%d-%H%M%S').tgz"
  info "parando o container $CONTAINER para copiar o banco com segurança"
  # (P4, revisão) pelo NOME, sem o compose: antes do pull o compose é o antigo, que exigia
  # variáveis que o dono já pode ter tirado do .env (SEARXNG_SECRET) — e o script morria aqui
  PARADO=1
  docker stop "$CONTAINER" >/dev/null 2>&1 || avis "o container $CONTAINER não estava de pé"
  info "copiando o volume $vol"
  # (31 out 2026) só o banco e a config: o volume inteiro tem os modelos (dezenas de GB)
  docker run --rm -v "$vol":/data:ro -v "$BACKUPS":/b alpine \
    sh -c "cd /data && tar czf '/b/$(basename "$arq")' \$(ls -d stoat.db* automod-config.json log-segredo.key 2>/dev/null)" \
    || erro "o backup falhou — NADA foi atualizado"
  # (P2.4) `grep -q` sai no primeiro achado, o tar leva SIGPIPE e o `pipefail` dava "não tem o stoat.db"
  tar tzf "$arq" | grep 'stoat\.db$' >/dev/null || erro "o backup não tem o stoat.db: $arq — NADA foi atualizado"
  okay "backup: $arq ($(du -h "$arq" | cut -f1))"
  # guarda só os MANTER mais novos, e nenhum mais velho que DIAS_BACKUP dias
  # (26 nov 2026) antes: backup antigo que não dava para apagar (pasta criada pelo Docker como root)
  # cancelava a atualização inteira e religava a versão anterior. agora: só avisa — o backup novo já existe.
  ls -1t "$BACKUPS"/stoat-data-*.tgz 2>/dev/null | tail -n +"$((MANTER + 1))" | xargs -r rm -f 2>/dev/null \
    || avis "não consegui apagar backups antigos em $BACKUPS (permissão?) — a atualização segue. Conserte: sudo chown -R \"\$USER\" $BACKUPS"
  find "$BACKUPS" -maxdepth 1 -name 'stoat-data-*.tgz' -mtime +"$((DIAS_BACKUP - 1))" ! -path "$arq" -print -delete \
    | sed 's|^|  apagado (mais de '"$DIAS_BACKUP"' dias): |' || true
  ULTIMO_BACKUP="$arq"
}

case "$ACAO" in
  lista)
    ls -lht "$BACKUPS"/stoat-data-*.tgz 2>/dev/null || echo "(nenhum backup em $BACKUPS)"
    exit 0 ;;

  backup)
    fazer_backup
    docker start "$CONTAINER" >/dev/null || erro "o container não voltou depois do backup"
    NO_AR=1; okay "container de volta"
    exit 0 ;;

  restaurar)
    ARQ="${2:-}"
    [ -f "$ARQ" ] || erro "uso: $0 restaurar <arquivo.tgz>   (veja: $0 lista)"
    # (P7) o nome entra numa linha de shell dentro do container: só letras, números, ponto, traço e sublinhado
    case "$(basename "$ARQ")" in *[!A-Za-z0-9._-]*) erro "nome de arquivo inesperado: $(basename "$ARQ")" ;; esac
    tar tzf "$ARQ" | grep 'stoat\.db$' >/dev/null || erro "$ARQ não tem stoat.db"
    printf '\033[33mO banco atual será SUBSTITUÍDO por %s (o atual vai para um backup antes). Continuar? [s/N] \033[0m' "$(basename "$ARQ")"
    read -r R; case "$R" in s|S|y|Y) ;; *) info "cancelado"; exit 0 ;; esac
    MANTER=100000 DIAS_BACKUP=100000 fazer_backup   # o atual, por garantia (sem podar: o arquivo a restaurar pode ser antigo)
    VOL="$(volume)"
    NAO_RELIGAR=1   # daqui em diante o banco está sendo trocado: se falhar, NÃO sobe o bot num banco pela metade
    docker run --rm -v "$VOL":/data -v "$(cd "$(dirname "$ARQ")" && pwd)":/b alpine \
      sh -c "rm -f /data/stoat.db /data/stoat.db-wal /data/stoat.db-shm /data/automod-config.json && tar xzf /b/$(basename "$ARQ") -C /data" \
      || erro "a restauração falhou — o container ficou PARADO de propósito; o banco de antes está em $ULTIMO_BACKUP (restaure-o e depois: docker start $CONTAINER)"
    okay "banco restaurado de $(basename "$ARQ")"
    avis "se o código também tem de voltar: git log --oneline -10  →  git reset --hard <commit>  (e depois docker compose up -d --build)"
    docker start "$CONTAINER" >/dev/null || erro "o banco foi restaurado, mas o container não ligou: docker start $CONTAINER"
    NO_AR=1; okay "container de volta"
    exit 0 ;;

  tudo) ;;
  *) erro "ação desconhecida: $ACAO (use: tudo | backup | restaurar <arq> | lista)" ;;
esac

# ── 1. O que vai entrar ──
info "buscando o que há de novo no GitHub"
git fetch -q origin
NOVOS="$(git rev-list --count HEAD..origin/main)"
if [ "$NOVOS" = "0" ]; then
  avis "nada novo no origin/main ($(git rev-parse --short HEAD)) — reconstruindo mesmo assim"
else
  info "$NOVOS commit(s) novo(s):"
  git log --oneline -20 HEAD..origin/main
fi
if [ "${REALINHAR:-0}" != "1" ] && [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  git status --short --untracked-files=no
  erro "o checkout tem mudanças locais (o pull ia travar). Rode com REALINHAR=1 para descartá-las — o .env fica"
fi

# ── 1b. O CI do GitHub está verde para o commit que vai subir? (P7b) ──
# Nada foi tocado até aqui: qualquer saída com erro deixa o bot de pé na versão de antes.
# A resposta da API é lida com grep (o MiniPC não precisa de jq nem de node): cada check-run traz
# "status" (queued | in_progress | completed) e "conclusion" (success, failure, cancelled…; null enquanto roda).
# → 0 verde · 1 vermelho · 2 ainda rodando · 3 nenhuma checagem · 4 a API não respondeu. O motivo fica em CI_MOTIVO.
CI_MOTIVO=""
estado_do_ci() {
  local sha="$1" resp total pendentes ruins
  if ! resp="$(curl -fsS --max-time 20 -H 'Accept: application/vnd.github+json' \
        "https://api.github.com/repos/$CI_REPO/commits/$sha/check-runs?per_page=100" 2>/dev/null)"; then
    CI_MOTIVO="a API do GitHub não respondeu (sem rede, sem curl, limite de pedidos ou commit que ela não conhece)"; return 4
  fi
  total="$(printf '%s' "$resp" | grep -oE '"total_count": *[0-9]+' | grep -oE '[0-9]+$' | sort -n | tail -n 1 || true)"
  if [ -z "$total" ]; then CI_MOTIVO="a API do GitHub respondeu algo que não é a lista de checagens"; return 4; fi
  if [ "$total" = "0" ]; then CI_MOTIVO="o GitHub ainda não tem checagem nenhuma para este commit"; return 3; fi
  pendentes="$(printf '%s' "$resp" | grep -oE '"status": *"[a-z_]+"' | grep -cvE '"completed"' || true)"
  ruins="$(printf '%s' "$resp" | grep -oE '"conclusion": *("[a-z_]+"|null)' | grep -vE 'null$|"(success|neutral|skipped)"' | sort | uniq -c | tr -s ' \n' ' ' || true)"
  if [ -n "${ruins// /}" ]; then CI_MOTIVO="checagem(ns) que não passaram:$ruins"; return 1; fi
  if [ "${pendentes:-0}" != "0" ]; then CI_MOTIVO="$pendentes checagem(ns) ainda rodando"; return 2; fi
  CI_MOTIVO="$total checagem(ns), todas verdes"; return 0
}
conferir_ci() {
  local sha="$1" fim codigo falhas=0
  case "$sha" in *[!0-9a-f]*|"") erro "não consegui ler o commit do origin/main — NADA foi tocado" ;; esac
  [ "${#sha}" = 40 ] || erro "não consegui ler o commit do origin/main — NADA foi tocado"
  info "conferindo o CI do GitHub para $(printf '%s' "$sha" | cut -c1-7) (até $((CI_ESPERA_S / 60)) min)"
  fim=$(( $(date +%s) + CI_ESPERA_S ))
  while :; do
    codigo=0; estado_do_ci "$sha" || codigo=$?
    case "$codigo" in
      0) okay "CI verde: $CI_MOTIVO"; return 0 ;;
      1) erro "o CI do GitHub está VERMELHO para $(printf '%s' "$sha" | cut -c1-7) — $CI_MOTIVO. NADA foi tocado: o bot continua de pé na versão de antes. Veja: https://github.com/$CI_REPO/actions" ;;
      4) falhas=$((falhas + 1))
         [ "$falhas" -lt 3 ] || erro "não consegui conferir o CI do GitHub — $CI_MOTIVO. NADA foi tocado: o bot continua de pé na versão de antes. (Em emergência: $0 --sem-ci)" ;;
      *) falhas=0 ;;
    esac
    if [ "$(date +%s)" -ge "$fim" ]; then
      erro "o CI do GitHub não ficou verde em $((CI_ESPERA_S / 60)) min — $CI_MOTIVO. NADA foi tocado: o bot continua de pé na versão de antes. Veja: https://github.com/$CI_REPO/actions (e rode de novo quando terminar)"
    fi
    printf '   … %s; esperando\n' "$CI_MOTIVO"
    sleep "$CI_PASSO_S"
  done
}
if [ "$SEM_CI" = "1" ]; then
  printf '\033[33m\n╔════════════════════════════════════════════════════════╗\033[0m\n'
  printf '\033[33m║  --sem-ci — o CI do GitHub NÃO foi conferido           ║\033[0m\n'
  printf '\033[33m╚════════════════════════════════════════════════════════╝\033[0m\n'
else
  conferir_ci "$(git rev-parse origin/main 2>/dev/null || true)"
fi

# ── 2. Código novo (o container continua de pé) ──
COMMIT_ANTES="$(git rev-parse HEAD)"
IMAGEM_ANTES="$(docker inspect "$CONTAINER" --format '{{.Image}}' 2>/dev/null || true)"
NOME_IMAGEM="$(docker inspect "$CONTAINER" --format '{{.Config.Image}}' 2>/dev/null || true)"
if [ "${REALINHAR:-0}" = "1" ]; then
  git reset -q --hard origin/main
else
  git pull -q --ff-only || erro "git pull falhou — NADA foi tocado: o bot continua de pé na versão de antes"
fi
okay "código em $(git log -1 --format='%h %s' | cut -c1-80)"

# ── 3. Construir a imagem nova, ainda com a versão antiga no ar ──
info "docker compose build (pode levar alguns minutos; o bot continua de pé)"
if ! docker compose build; then
  git reset -q --hard "$COMMIT_ANTES" || avis "não consegui voltar o checkout para $COMMIT_ANTES"
  erro "o build falhou — NADA foi tocado: o bot continua de pé na versão de antes, e o checkout voltou para $(printf '%s' "$COMMIT_ANTES" | cut -c1-7)"
fi
okay "imagem nova construída"

# ── 4. Backup do banco (com o container parado) ──
fazer_backup

# ── 5. Subir a imagem nova ──
info "docker compose up -d --no-build --remove-orphans"
INICIO="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
# (P4) --remove-orphans: o container do SearXNG (a busca do chat IA, que saiu) para e some
# se falhar, o `ao_sair` religa a versão anterior
docker compose up -d --no-build --remove-orphans || erro "a subida da imagem nova falhou — banco salvo em $ULTIMO_BACKUP"

# ── 6. A subida: o bot leva ~3 min (confere/baixa modelos antes) ──
# Daqui em diante a versão nova está rodando e pode ter migrado o banco: nada de religar a antiga
# sozinho. Se não subir, o script sai com ERRO e diz como voltar (banco + código).
NO_AR=1
ESPERA_S="${ESPERA_S:-360}"; PASSO_S="${PASSO_S:-10}"
info "acompanhando a subida (até $((ESPERA_S / 60)) min; Ctrl+C só para de olhar — o bot continua)"
FIM=$(( $(date +%s) + ESPERA_S ))
VISTO=""
LOGOU=0
voltar_atras() {
  info "voltar atrás:  ~/atualizar-minipc.sh restaurar $ULTIMO_BACKUP   (banco)"
  info "               git reset --hard $(printf '%s' "$COMMIT_ANTES" | cut -c1-7) && docker compose up -d --build   (código)"
}
while [ "$(date +%s)" -lt "$FIM" ]; do
  LOG="$(docker logs --since "$INICIO" "$CONTAINER" 2>&1 || true)"
  NOVO="$(printf '%s' "$LOG" | grep -E '\[DB\] P4|\[DB\] Banco aberto|Logged in as' | tail -8 || true)"
  if [ "$NOVO" != "$VISTO" ]; then printf '%s\n' "$NOVO" | sed 's/^/   /'; VISTO="$NOVO"; fi
  # o login é o fim da subida (o banco abre e migra antes dele)
  if grep -q 'Logged in as' <<<"$LOG"; then
    LOGOU=1
    sleep "${PAUSA_FINAL_S:-5}"
    break
  fi
  if [ "$(docker inspect "$CONTAINER" --format '{{.State.Running}}' 2>/dev/null)" != "true" ]; then
    docker logs --tail 40 "$CONTAINER" 2>&1 | sed 's/^/   /'
    voltar_atras
    erro "o container parou — veja o log acima. Banco salvo em $ULTIMO_BACKUP"
  fi
  sleep "$PASSO_S"
done

# (P7) antes: sem o "Logged in" em 6 min o laço acabava e o script dizia "✓ no ar" assim mesmo
# (um container em laço de reinício passava)
if [ "$LOGOU" != "1" ] || [ "$(docker inspect "$CONTAINER" --format '{{.State.Running}}' 2>/dev/null)" != "true" ]; then
  docker logs --tail 40 "$CONTAINER" 2>&1 | sed 's/^/   /'
  voltar_atras
  erro "o bot NÃO entrou em $((ESPERA_S / 60)) min (sem \"Logged in\" no log) — NÃO está no ar. Banco salvo em $ULTIMO_BACKUP"
fi

echo
okay "no ar: $(docker inspect "$CONTAINER" --format 'desde {{.State.StartedAt}} · reinícios {{.RestartCount}}')"
info "backup desta subida: $ULTIMO_BACKUP"
info "voltar atrás (banco):  ~/atualizar-minipc.sh restaurar $ULTIMO_BACKUP"
info "ver o log ao vivo:     docker logs -f $CONTAINER"

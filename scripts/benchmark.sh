#!/usr/bin/env bash
# benchmark.sh — mede o bot em uso real e a velocidade da máquina (26 nov 2026, P9).
#
# Roda NA MÁQUINA (não dentro do contêiner). Observa o contêiner por alguns minutos e escreve um
# relatório em Markdown: recursos por processo, o que foi processado, erros, velocidade e disco.
#
#   ./scripts/benchmark.sh              → observa 10 minutos
#   ./scripts/benchmark.sh 60           → observa 60 minutos (bom para pegar o uso de verdade)
#   ./scripts/benchmark.sh 0            → sem observar: só a velocidade da máquina, o disco e o log de 24 h
#
# Variáveis: CONTAINER (padrão stoat-bot) · INTERVALO_S (10) · SAIDA (pasta do relatório, padrão ~/benchmarks)
#            SEM_IMAGEM=1 (não mede a visão leve: ela carrega os modelos uma segunda vez, ~500 MB por instantes)
#            LOG_DESDE (janela do log quando a duração é 0, padrão 24h)
#
# Nada de usuário entra no relatório: o log vira contagem por etiqueta e erros com IDs, links e
# números mascarados (quem faz isso é o scripts/benchmark.mjs, dentro do contêiner).
set -euo pipefail

MINUTOS="${1:-10}"
CONTAINER="${CONTAINER:-stoat-bot}"
INTERVALO_S="${INTERVALO_S:-10}"
SAIDA="${SAIDA:-$HOME/benchmarks}"
LOG_DESDE="${LOG_DESDE:-24h}"

erro() { printf '\033[31m✗ %s\033[0m\n' "$1" >&2; exit 1; }
passo() { printf '\033[36m→ %s\033[0m\n' "$1"; }
okay() { printf '\033[32m✓ %s\033[0m\n' "$1"; }

case "$MINUTOS" in ''|*[!0-9]*) erro "duração inválida: '$MINUTOS' (minutos, número inteiro; 0 = sem observar)";; esac
case "$INTERVALO_S" in ''|*[!0-9]*|0) erro "INTERVALO_S inválido: '$INTERVALO_S'";; esac
command -v docker >/dev/null 2>&1 || erro "docker não encontrado nesta máquina"
[ -n "$(docker ps --filter "name=^${CONTAINER}\$" --format '{{.Names}}')" ] || erro "o contêiner $CONTAINER não está rodando"
no() { docker exec "$CONTAINER" node scripts/benchmark.mjs "$@"; }
no processos >/dev/null 2>&1 || erro "esta versão do bot ainda não tem o scripts/benchmark.mjs (atualize o bot primeiro)"

CARIMBO="$(date +%Y%m%d-%H%M%S)"
DIR="$(mktemp -d)"
trap 'rm -rf "$DIR"' EXIT
mkdir -p "$SAIDA"
ARQ="$SAIDA/benchmark-$CARIMBO.md"
INICIO="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
: > "$DIR/stats"; : > "$DIR/proc"

if [ "$MINUTOS" -gt 0 ]; then
  passo "observando $CONTAINER por $MINUTOS min (uma amostra a cada ${INTERVALO_S}s) — use o bot normalmente; Ctrl+C encerra antes e o relatório sai mesmo assim"
  FIM=$(( $(date +%s) + MINUTOS * 60 ))
  trap 'FIM=0' INT
  while [ "$(date +%s)" -lt "$FIM" ]; do
    docker stats --no-stream --format '{{json .}}' "$CONTAINER" >> "$DIR/stats" 2>/dev/null || true
    no processos >> "$DIR/proc" 2>/dev/null || true
    sleep "$INTERVALO_S" || true
  done
  trap - INT
  okay "$(wc -l < "$DIR/proc") amostra(s)"
  DESDE="$INICIO"
else
  # sem observar: uma amostra só, e o log das últimas horas
  docker stats --no-stream --format '{{json .}}' "$CONTAINER" >> "$DIR/stats" 2>/dev/null || true
  no processos >> "$DIR/proc" 2>/dev/null || true
  DESDE="$LOG_DESDE"
fi
DECORRIDO=$(( ( $(date +%s) - $(date -d "$INICIO" +%s) ) / 60 ))

passo "lendo o log (só contagens e erros mascarados)"
docker logs --since "$DESDE" "$CONTAINER" 2>&1 | docker exec -i "$CONTAINER" node scripts/benchmark.mjs logs > "$DIR/logs" 2>/dev/null || echo 'null' > "$DIR/logs"

passo "medindo o disco e os contadores"
no disco > "$DIR/disco" 2>/dev/null || echo 'null' > "$DIR/disco"
no contadores > "$DIR/cont" 2>/dev/null || echo 'null' > "$DIR/cont"

passo "medindo a velocidade desta máquina (alguns segundos; carga de mentira)"
ARGS_SINT=()
[ "${SEM_IMAGEM:-0}" = "1" ] && ARGS_SINT+=(--sem-imagem)
no sintetico "${ARGS_SINT[@]}" > "$DIR/sint" 2>/dev/null || echo 'null' > "$DIR/sint"

{
  echo '#@HOST'
  echo "cpu=$(grep -m1 'model name' /proc/cpuinfo 2>/dev/null | cut -d: -f2- | sed 's/^ *//' || true)"
  echo "nucleos=$(nproc 2>/dev/null || echo '?')"
  echo "ramMb=$(awk '/MemTotal/ {printf "%d", $2/1024}' /proc/meminfo 2>/dev/null || echo '?')"
  echo "conteiner=$CONTAINER"
  echo "desde=$(docker inspect -f '{{.State.StartedAt}}' "$CONTAINER" 2>/dev/null | cut -c1-16 || echo '?')"
  echo "reinicios=$(docker inspect -f '{{.RestartCount}}' "$CONTAINER" 2>/dev/null || echo '?')"
  echo "oom=$(docker inspect -f '{{if .State.OOMKilled}}sim{{else}}não{{end}}' "$CONTAINER" 2>/dev/null || echo '?')"
  [ "$MINUTOS" -gt 0 ] && echo "minutos=$( [ "$DECORRIDO" -gt 0 ] && echo "$DECORRIDO" || echo 1 )"
  echo '#@STATS'; cat "$DIR/stats"
  echo '#@PROC'; cat "$DIR/proc"
  echo '#@LOGS'; cat "$DIR/logs"
  echo '#@DISCO'; cat "$DIR/disco"
  echo '#@CONT'; cat "$DIR/cont"
  echo '#@SINT'; cat "$DIR/sint"
} | docker exec -i "$CONTAINER" node scripts/benchmark.mjs relatorio > "$ARQ"

[ -s "$ARQ" ] || erro "o relatório saiu vazio"
okay "relatório: $ARQ"
echo "  ver:    cat $ARQ"

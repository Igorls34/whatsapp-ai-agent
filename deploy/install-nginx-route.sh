#!/usr/bin/env bash
# Instala no gateway nginx as rotas usadas pelo frontend hospedado no Netlify.
# Roda no homesrv. Faz backup do conf, remove a versão antiga (inclusive a que
# estava instalada FORA do bloco server) e valida com nginx -t antes do reload.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONF="${NGINX_CONF:-/etc/nginx/sites-available/thessara-gateway.conf}"
SNIPPET="${SNIPPET:-$HERE/nginx-whatsapp-ai.conf}"
START='# WHATSAPP_AI_NETLIFY_ROUTE'
END='# /WHATSAPP_AI_NETLIFY_ROUTE'
NGINX_BIN="$(command -v nginx || echo /usr/sbin/nginx)"

SUDO=""
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1 && [ "${DRY_RUN:-0}" != "1" ]; then
  SUDO="sudo"
fi

[ -r "$CONF" ] || { echo "[nginx] ERRO: $CONF não legível" >&2; exit 1; }
[ -r "$SNIPPET" ] || { echo "[nginx] ERRO: $SNIPPET não encontrado" >&2; exit 1; }

TMP="$(mktemp)"
awk -v snippet="$SNIPPET" -v start="$START" -v end="$END" '
BEGIN {
  while ((getline linha < snippet) > 0) trecho[++total] = linha
  close(snippet)
  profundidade = 0
  removendo = 0
  inserido = 0
}
{
  linha = $0

  # Remove bloco gerenciado (versão antiga também, mesmo sem marcador de fim).
  if (index(linha, start) > 0) {
    removendo = (index(linha, end) == 0)
    next
  }
  if (removendo) {
    if (index(linha, end) > 0) removendo = 0
    next
  }

  abertos = gsub(/\{/, "{", linha)
  fechados = gsub(/\}/, "}", linha)

  # Insere o trecho logo antes do "}" que fecha o server principal.
  if (!inserido && profundidade == 1 && abertos == 0 && fechados == 1) {
    for (i = 1; i <= total; i++) print trecho[i]
    inserido = 1
  }

  print $0
  profundidade += abertos - fechados
}
END {
  if (!inserido) {
    print "[nginx] ERRO: não encontrei o fechamento do bloco server" > "/dev/stderr"
    exit 1
  }
}
' "$CONF" > "$TMP"

if cmp -s "$CONF" "$TMP"; then
  echo "[nginx] rotas já estão corretas; nada a alterar."
  rm -f "$TMP"
else
  $SUDO cp "$CONF" "${CONF}.bak.$(date +%Y%m%d%H%M%S)"
  $SUDO cp "$TMP" "$CONF"
  echo "[nginx] rotas instaladas DENTRO do bloco server em $CONF"
fi
rm -f "$TMP"

if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "[dry-run] conf gerada em $CONF (sem validação nem reload)."
  exit 0
fi

echo "[nginx] validando configuração..."
$SUDO "$NGINX_BIN" -t
$SUDO systemctl reload nginx
echo "[nginx] reload concluído."

# O reload sinaliza o master; os workers podem levar um instante para trocar.
sleep 2

echo "=== Verificação local ==="
curl -sS -o /dev/null -w 'gateway:8080 /api/agente/status -> %{http_code}\n' \
  http://127.0.0.1:8080/api/agente/status || true
curl -sS -o /dev/null -w 'gateway:8080 /qr.png -> %{http_code}\n' \
  http://127.0.0.1:8080/qr.png || true

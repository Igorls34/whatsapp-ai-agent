#!/usr/bin/env bash
# Instala no gateway nginx as rotas usadas pelo frontend hospedado no Netlify.
# Roda no homesrv. Faz backup do conf antes de alterar e valida com nginx -t.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONF="${NGINX_CONF:-/etc/nginx/sites-available/thessara-gateway.conf}"
SNIPPET="$HERE/nginx-whatsapp-ai.conf"
MARK='WHATSAPP_AI_NETLIFY_ROUTE'

SUDO=""
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
fi

if grep -q "$MARK" "$CONF"; then
  echo "[nginx] rota $MARK já está instalada."
else
  $SUDO cp "$CONF" "${CONF}.bak.$(date +%Y%m%d%H%M%S)"
  $SUDO tee -a "$CONF" < "$SNIPPET" >/dev/null
  echo "[nginx] rota adicionada a $CONF"
fi

echo "[nginx] validando configuração..."
$SUDO nginx -t
$SUDO systemctl reload nginx
echo "[nginx] reload concluído."

echo "=== Verificação local ==="
curl -sS -o /dev/null -w 'gateway:8080 /api/agente/status -> %{http_code}\n' \
  http://127.0.0.1:8080/api/agente/status || true
curl -sS -o /dev/null -w 'gateway:8080 /qr.png -> %{http_code}\n' \
  http://127.0.0.1:8080/qr.png || true

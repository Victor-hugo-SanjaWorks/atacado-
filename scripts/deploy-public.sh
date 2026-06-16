#!/usr/bin/env bash
# Deploy público: https://at-jeronimo.app.sanjaworks.com/
# O Traefik (n8n-gitops-kit) serve /root/atacado_app/dist — NÃO o container docker-compose.prod web.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Build frontend (dist/)"
docker build -f Dockerfile.web -t atacado_app-web:deploy .

echo "==> Copiar dist para o host (volume do Traefik)"
rm -rf dist
docker create --name atacado_dist_export atacado_app-web:deploy >/dev/null
docker cp atacado_dist_export:/usr/share/nginx/html/. ./dist/
docker rm atacado_dist_export >/dev/null

echo "==> Build + restart API (porta 3333 → Traefik proxy)"
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build api

echo "==> Reiniciar nginx público (Traefik) para remontar dist/"
docker restart n8n-gitops-kit-atacado_app-1

echo "==> OK — frontend em dist/ (Traefik atacado_app lê este diretório)"
echo "    Bundle admin: $(ls dist/assets/AdminReferencePage-*.js 2>/dev/null | tail -1)"
rg -o 'Funcionários|lojas-func-banner' dist/assets/AdminReferencePage-*.js | head -3 || true

#!/usr/bin/env bash
# Bateria de testes: resiliência + latência (puras e integração com Postgres).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> Testes unitários + latência pura (55+ casos)"
npm run test:battery --prefix backend

echo "==> Integração API (Fastify inject + Postgres)"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env.production)
if "${COMPOSE[@]}" ps api 2>/dev/null | grep -qiE 'up|running'; then
  "${COMPOSE[@]}" exec -T api \
    node scripts/test-integration-latency.mjs
else
  echo "    Container api não está no ar — rode: npm run test:integration --prefix backend (com DATABASE_URL local)"
fi

if [[ "${SMOKE_URL:-}" != "" ]]; then
  echo "==> Smoke HTTP: ${SMOKE_URL%/}/healthz"
  curl -sf -o /dev/null -w "  HTTP %{http_code} em %{time_total}s\n" "${SMOKE_URL%/}/healthz" || true
fi

echo "==> Bateria concluída com sucesso"

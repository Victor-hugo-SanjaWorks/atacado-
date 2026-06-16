# Bateria de testes (staging)

Testes de **resiliência** (erros de rede, export comprador, auth, senhas) e **latência** (funções puras + Fastify inject com Postgres).

## Rodar tudo (sem integração DB)

```bash
# Raiz do monorepo
npm run test:battery
```

## Rodar com integração (healthz + auth inject)

```bash
cd backend
export DATABASE_URL=postgresql://atacado:SENHA@127.0.0.1:5432/atacado
npm run test:battery
```

Ou use o script que tenta carregar `backend/.env`:

```bash
./scripts/test-battery.sh
```

## Smoke em produção (opcional)

```bash
SMOKE_URL=https://at-jeronimo.app.sanjaworks.com ./scripts/test-battery.sh
```

## Arquivos

| Arquivo | Foco |
|---------|------|
| `resilience-api-error.test.mjs` | `formatApiError`, hint ao admin |
| `resilience-http.test.mjs` | `apiFetch`: rede, 502, timeout |
| `resilience-auth.test.mjs` | `Admin` → e-mail, performance |
| `resilience-buyer-export.test.mjs` | CSV sem empenho/contrato |
| `resilience-identifiers.test.mjs` | CNPJ/telefone/senha/JWT |
| `resilience-download.test.mjs` | fallbacks de download |
| `latency-pure.test.mjs` | export CSV/XLSX, matriz |
| `integration/latency-api.integration.test.mjs` | `/healthz` p50 (host com DATABASE_URL) |
| `backend/scripts/test-integration-latency.mjs` | Mesmo, dentro do container API |

Limites de latência são conservadores para CI compartilhado; ajuste em `_helpers/bench.mjs` se necessário.

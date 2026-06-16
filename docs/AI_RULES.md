# AI_RULES — guia curto para agentes

## Objetivo

Manter o **Atacado App** com backend **Postgres**, **baixa latência** (pool, payloads pequenos) e **segurança** (validação server-side, cookies httpOnly).

## Checklist antes de merge

1. Nenhum `localStorage` / `sessionStorage` novo.
2. Nenhum arquivo > **~300 linhas** sem dividir.
3. Comentários de cabeçalho explicando responsabilidade do arquivo.
4. Rotas novas documentadas em `backend/docs/API.md`.
5. Migrações SQL idempotentes e numeradas em `backend/src/db/migrations/`.

## Onde está o quê

| Área        | Pasta |
|------------|--------|
| API HTTP   | `backend/src/routes/` |
| Regras DB  | `backend/src/services/` |
| Front API  | `src/api/` |
| Auth UI    | `src/context/AuthContext.jsx` |

## Teste manual mínimo

- Login admin (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` do `.env`).
- Login comprador (CNPJ seed: `60746948000112`).
- Criar pedido e ver no painel admin.

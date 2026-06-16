# AGENTS.md — como continuar este projeto (AI-first)

Leia também: `docs/AI_RULES.md`, `.cursor/rules/atacado-project.mdc`, `backend/README.md`.

## Stack

- **Front:** React 19 + Vite 5 + react-router em `/src`.
- **API:** Fastify 5 + `pg` em `/backend/src`.
- **DB:** PostgreSQL 16 (docker em `backend/docker-compose.yml`).

## Subir tudo (dev)

1. `cd backend && cp .env.example .env`
2. `docker compose -f docker-compose.yml up -d`
3. `npm install && node src/db/migrate.js && npm run db:seed`
4. Na raiz do app: `npm install && npm run dev` (sobe Vite + API via `concurrently`)

O Vite faz **proxy** de `/api` → `http://127.0.0.1:3333` para cookies funcionarem no mesmo host.

## Invariantes

- Sem **localStorage** para sessão ou dados.
- Sessão = **JWT em cookie httpOnly** (`atacado_session`).
- Pedidos: totais calculados **no servidor** (`order.service.js`).

## Extensões comuns

- Novo campo de produto: migração SQL numerada + `product.service` + DTO do front.
- Nova rota: arquivo em `backend/src/routes/*.routes.js` (<300 linhas) e documentar em `backend/docs/API.md`.

# Backend Atacado — README

## Comandos

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | API com `--watch` |
| `npm start` | API produção |
| `npm run db:migrate` | Aplica SQL em `src/db/migrations/` |
| `npm run db:seed` | Carga demo (produtos, clientes CNPJ, admin) |

## Variáveis

Ver `.env.example`. **JWT_SECRET** ≥16 chars. **FRONTEND_ORIGIN** deve bater com o Vite (ex.: `http://localhost:5173`).

## Arquitetura (alto nível)

1. `server.js` — boot.
2. `app.js` — registra plugins + rotas.
3. `routes/*` — HTTP fino; validação básica.
4. `services/*` — regras + SQL.
5. `db/pool.js` — conexões quentes (baixa latência).

Detalhes de segurança: `docs/SECURITY.md`. Contrato HTTP: `docs/API.md`.

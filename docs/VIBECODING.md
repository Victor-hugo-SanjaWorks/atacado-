# VIBECODING — ritmo e prioridades

**Vibecoding first:** entregas pequenas, visíveis cedo, sem over-engineering.

**AI first:** qualquer feature nova precisa de:

1. Um parágrafo em `docs/AI_RULES.md` ou `backend/docs/API.md` dizendo o contrato (request/response).
2. Arquivos curtos com comentário de topo — outro agente deve achar em `<30s`.

## Fluxo sugerido

1. Migrar DB (se precisar).
2. Service + rota + 1 chamada no `src/api/`.
3. UI mínima.
4. Atualizar documentação no mesmo PR/commit.

## O que evitar

- “God files” >300 linhas.
- Lógica de preço/total só no React.
- Sessão em `localStorage`.

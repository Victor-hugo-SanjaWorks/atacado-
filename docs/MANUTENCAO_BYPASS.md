# Acesso temporário durante manutenção

Enquanto `ACCESS_LOCKED=true`, só entram sessões com credenciais `MAINT_BYPASS_*`.

## URL

https://at-jeronimo.app.sanjaworks.com/acesso-manutencao

(ou link “Acesso da equipe” na tela de atualização)

## Remover depois

1. Apague as variáveis `MAINT_BYPASS_*` do `.env.production`
2. Opcional: apague `backend/src/services/maint-bypass.service.js`, `src/pages/MaintAccessPage.jsx`, rota em `App.jsx`, trechos em `auth.routes.js` e `access-lock.js`
3. `docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build api`

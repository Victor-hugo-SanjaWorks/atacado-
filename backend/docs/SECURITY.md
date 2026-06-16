# SECURITY — notas de ameaça e mitigação

## Autenticação

- **JWT** HS256, curto prazo configurável (`JWT_EXPIRES_IN`).
- Token só em **cookie httpOnly** (`atacado_session`) — mitiga XSS roubando sessão.
- Produção: **HTTPS** obrigatório + `secure: true` no cookie (já condicionado a `NODE_ENV`).

## Autorização

- Rotas `/buyer/*` exigem `role=buyer` no JWT.
- Rotas `/admin/*` exigem `role=admin`.
- Catálogo do comprador respeita **whitelist** no banco (regra de empenho).

## Abuso

- **Rate limit** global (Fastify) + extra em `/auth/*`.
- **bodyLimit** 256KB no Fastify.
- **Helmet** headers (CSP relaxada só em dev para Vite).

## Dados

- Senhas admin: **bcrypt** (custo 10).
- SQL: **somente** queries parametrizadas (`$1`, `$2`, …).

## Próximos passos típicos de endurecimento

- Refresh token rotativo, auditoria de login, IP allowlist admin, WAF/CDN.

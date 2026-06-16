# API.md — contrato REST (v1)

Base: `/api/v1`  
Auth: cookie `atacado_session` (httpOnly). O front usa `fetch(..., { credentials: 'include' })`.

## Auth

| Método | Rota | Body | Resposta |
|--------|------|------|----------|
| GET | `/auth/me` | — | `{ role, client?, user? }` — `store_admin`, `store_attendant`, `buyer` ou `admin` |
| POST | `/auth/comprador/login` | `{ login, password }` | `{ ok, client, user }` + Set-Cookie. Gerente: CNPJ/código/e-mail/telefone. Atendente: e-mail/telefone. Pode retornar `{ needsSelection, options }`. |
| POST | `/auth/comprador/selecionar` | `{ login, password, clienteCodigo }` | `{ ok, client, user }` + Set-Cookie (multi-loja gerente) |
| POST | `/auth/admin/login` | `{ login, password }` | `{ ok }` + Set-Cookie |
| POST | `/auth/logout` | — | `{ ok }` + limpa cookie |

## Comprador (requer sessão buyer)

| GET | `/buyer/catalog` | `{ products: [...] }` |
| POST | `/buyer/orders` | `{ flowMode, observation?, items:[{productId,mode,qty}] }` | `{ order }` |

## Admin (requer sessão admin)

| GET | `/admin/products` | `{ products }` |
| POST | `/admin/products` | `{ id,name,image?,priceKg,pricePack,unitLabel }` | `{ products }` |
| PUT | `/admin/products/:id` | idem | `{ products }` |
| DELETE | `/admin/products/:id` | — | `{ products }` |
| GET | `/admin/orders?limit=` | `{ orders }` |

## Público

| GET | `/public/app-status` | `{ accessLocked, message? }` — sempre liberado |

## Health

`GET /healthz` → `{ ok, ts }`

## Manutenção (`ACCESS_LOCKED=1`)

Todas as rotas `/api/v1/*` (exceto `/api/v1/public/*`) respondem **503** com `{ error, code: 'ACCESS_LOCKED' }`.

# Deploy — https://at-jeronimo.app.sanjaworks.com/

O front chama a API em **mesma origem** (`/api/...`). Em produção o Nginx do stack entrega o `dist/` e encaminha `/api` para o Node.

## Integração Traefik (este servidor — `n8n-gitops-kit`)

O serviço `atacado_app` monta `dist/` e `nginx/default.conf` (proxy `/api` → `host.docker.internal:3333`).
Foi adicionado `extra_hosts: host.docker.internal:host-gateway`.

A API deve estar no **compose de produção** (`docker-compose.prod.yml`) com **`3333:3333`** publicado para o host (não use só `127.0.0.1:3333`, senão o bridge Docker não alcança).

Após mudanças em `dist/` ou `nginx/default.conf`:

```bash
docker compose -f /root/n8n-gitops-kit/docker-compose.yml up -d atacado_app
```

## Opção A — Docker stack completo (`atacado_app/docker-compose.prod.yml`)

Na máquina do domínio (ou no host que o proxy aponta):

```bash
cd /root/atacado_app
cp .env.production.example .env.production
# edite POSTGRES_PASSWORD, JWT_SECRET, SEED_ADMIN_PASSWORD

docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production exec api node scripts/seed.mjs
```

Por padrão o site fica em **`127.0.0.1:18080`** (HTTP). Configure o **Caddy / Nginx / Traefik** que termina TLS em `at-jeronimo.app.sanjaworks.com` para fazer **reverse proxy** para esse endereço, enviando:

- `X-Forwarded-Proto: https`
- `Host: at-jeronimo.app.sanjaworks.com`

### Exemplo Caddy (no servidor de borda)

```caddy
at-jeronimo.app.sanjaworks.com {
  reverse_proxy 127.0.0.1:18080
}
```

## Opção B — Só arquivos estáticos (sem Docker)

1. `npm ci && npm run build` na raiz do `atacado_app`.
2. Publique o conteúdo de `dist/` no document root do HTTPS.
3. Rode Postgres + API (`backend`) em algum host acessível.
4. No Nginx do site, adicione `location /api/` com `proxy_pass` para a API (igual ideia de `nginx/default.conf`).

Sem o passo 4 o login e o catálogo **não funcionam** (a versão atual depende da API).

## Variáveis críticas da API

| Variável | Valor típico produção |
|----------|------------------------|
| `FRONTEND_ORIGIN` | `https://at-jeronimo.app.sanjaworks.com` |
| `TRUST_PROXY` | `1` (já definido no compose) |
| `NODE_ENV` | `production` |

## Pós-deploy

- Acesse `/admin/login` com o e-mail/senha definidos no seed.
- Comprador: CNPJs de demo após `seed.mjs` (ver `backend/scripts/seed.mjs`).

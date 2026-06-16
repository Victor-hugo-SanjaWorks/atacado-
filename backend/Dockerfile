# Imagem da API Atacado — Node 20 Alpine (imagem pequena = pull rápido em produção).
# Build a partir da raiz do monorepo: context . + dockerfile backend/Dockerfile
FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache curl

COPY backend/package.json backend/package-lock.json* ./
RUN npm install --omit=dev

COPY backend/src ./src
COPY backend/scripts ./scripts
COPY shared ./shared

ENV NODE_ENV=production
ENV PORT=3333
ENV TZ=America/Sao_Paulo

EXPOSE 3333

CMD ["sh", "-c", "node src/db/migrate.js && node src/server.js"]

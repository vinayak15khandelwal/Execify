FROM node:22-bookworm-slim AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

FROM node:22-alpine AS base
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server/ ./

FROM base AS worker
RUN apk add --no-cache docker-cli
CMD ["sh","-c","docker info >/dev/null && exec node workers/worker.js"]

FROM base AS api
COPY --from=client /app/client/dist /app/client/dist
USER node
ENV HOST=0.0.0.0
CMD ["node","index.js"]

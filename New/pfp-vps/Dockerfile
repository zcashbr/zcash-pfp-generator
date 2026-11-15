# ─────────────────────────────────────────────────────────────────────────────
# Dockerfile multi-stage.
#
# Estágio 1 (builder): instala TODAS as deps e compila o TypeScript → dist/.
# Estágio 2 (runtime): imagem enxuta, só com deps de produção e o dist compilado.
#
# Boa prática de segurança: a imagem final roda como usuário não-root.
# ─────────────────────────────────────────────────────────────────────────────

# ── Estágio 1: build ──
FROM node:22-slim AS builder
WORKDIR /app

# Copiamos só os manifestos primeiro para aproveitar cache de camadas do Docker.
# `npm ci` exige o package-lock.json e instala exatamente as versões travadas —
# `npm install` sem lockfile baixa "a mais nova que couber" a cada build.
COPY package.json package-lock.json ./
RUN npm ci

# Agora o código e compilamos.
COPY tsconfig.json drizzle.config.ts ./
COPY server ./server
COPY drizzle ./drizzle
RUN npm run build

# ── Estágio 2: runtime ──
FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

# sharp precisa de libs de sistema para processar imagem.
# (No node:22-slim as libs necessárias já vêm; instalamos só o essencial.)
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Instala apenas dependências de produção.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copia o build e artefatos necessários em runtime.
COPY --from=builder /app/dist ./dist
COPY drizzle ./drizzle
# Assets de referência (imagens-base e ZEPE) precisam existir no runtime.
COPY server/assets ./dist/server/assets

# Cria e usa um usuário sem privilégios.
# /data/media é onde o volume de imagens é montado (driver de storage local).
RUN useradd --system --uid 1001 appuser \
    && mkdir -p /data/media \
    && chown -R appuser:appuser /app /data/media
USER appuser

EXPOSE 3000
# Healthcheck consumido pelo Docker/compose.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server/index.js"]
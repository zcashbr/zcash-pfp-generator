# ─────────────────────────────────────────────────────────────────────────────
# Imagem "web": compila o frontend (Vite) e o entrega dentro do Caddy.
# O contexto de build é a RAIZ do repositório (onde está o package.json do
# frontend) — ver o serviço `web` no docker-compose.yml.
# ─────────────────────────────────────────────────────────────────────────────

# ── Estágio 1: build do frontend ──
FROM node:22-slim AS build
WORKDIR /src

# `npm ci` exige o lockfile: instala exatamente as versões travadas.
COPY package.json package-lock.json ./
RUN npm ci

COPY vite.config.ts tsconfig.json tsconfig.node.json components.json ./
COPY client ./client

# URL pública do site, usada nas meta tags (og:image) do index.html.
ARG VITE_PUBLIC_URL
ENV VITE_PUBLIC_URL=$VITE_PUBLIC_URL
RUN npm run build

# ── Estágio 2: Caddy servindo os estáticos ──
FROM caddy:2-alpine
COPY --from=build /src/dist/public /srv/www
# syntax=docker/dockerfile:1
# Builds the SPA and serves it with Caddy (which also proxies /api).
# Build context: the repository root (see /.dockerignore), so the Caddyfile
# can be baked in: Coolify does not copy repository files to the server, and
# bind-mounting a missing file there creates a directory.
FROM node:24-alpine AS build
WORKDIR /src
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY web/ .
# Zona Play is deferred (#51): its pages ship only when built with true.
ARG VITE_PLAY_ENABLED=false
ENV VITE_PLAY_ENABLED=$VITE_PLAY_ENABLED
# Shows "Aplicaciones conectadas" (#50 phase C); pair with MCP_OAUTH_ENABLED.
ARG VITE_MCP_OAUTH_ENABLED=false
ENV VITE_MCP_OAUTH_ENABLED=$VITE_MCP_OAUTH_ENABLED
RUN npx vite build

FROM caddy:2-alpine
COPY --from=build /src/dist /srv
COPY deploy/Caddyfile /etc/caddy/Caddyfile

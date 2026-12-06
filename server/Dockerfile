# syntax=docker/dockerfile:1

# ── Build stage ──
# Prisma needs openssl at generate time, so the builder uses the full Debian image.
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# `prisma/` and `prisma.config.ts` must be present before `npm ci`: the package's
# postinstall runs `prisma generate`, which reads the schema and the config.
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

COPY tsconfig.json ./
COPY . ./
RUN npx prisma generate && npm run build

# ── Runtime stage ──
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# `prisma` stays a devDependency but the entrypoint runs `prisma migrate deploy`,
# so production needs the full install (including devDependencies).
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci --include=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
 && chown -R node:node /app

USER node
EXPOSE 4000
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/server.js"]

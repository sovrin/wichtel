# Production image: builds the Nuxt app and runs its Node server.
#
#   docker compose up -d --build
#
# The SQLite database is not in the image; compose mounts ./prisma.
FROM node:24-slim AS deps

# Prisma's query engine needs OpenSSL; pnpm ships with Node via corepack.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable

WORKDIR /app

# Scripts are skipped: the postinstall needs the sources. Prisma's engines are
# fetched by `prisma generate` in the build stage.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store

COPY prisma/schema.prisma ./prisma/schema.prisma
RUN pnpm prisma generate

FROM deps AS build

COPY . .
RUN pnpm build

FROM node:24-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build /app/.output ./.output

ENV NODE_ENV=production \
    DATABASE_URL=file:/app/prisma/db.sqlite \
    PORT=3000

EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

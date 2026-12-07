# wichtel

Secret santa: everyone gets a personal link that tells them who they give a present to.
Pairs are deterministic per group and year (`GENERATOR_SEED` + year) and respect exclusions.

Built with [Nuxt](https://nuxt.com) and [Prisma](https://www.prisma.io) on SQLite.

## Setup

```sh
cp example.env .env   # then fill it in
pnpm install          # also generates the Prisma client
pnpm prisma:push      # create prisma/db.sqlite from the schema
pnpm dev
```

Groups, participants and exclusions are edited in Prisma Studio (`pnpm prisma:studio`).

## Routes

| Path                         | Shows                                                   |
| ---------------------------- | ------------------------------------------------------- |
| `/:year/:group`              | the group's participants                                |
| `/:year/:group?id=…`         | that participant's assignment                           |
| `/admin/links/:year/:group`  | everyone's personal link (basic auth)                   |
| `/admin/pairs/:year/:group`  | every pair, for debugging (basic auth)                  |

Basic auth uses `BASIC_AUTH_USERNAME` / `BASIC_AUTH_PASSWORD`; without them `/admin` is closed.

## Docker

```sh
docker compose up -d --build
```

Runs the app on `$PORT` with the database mounted from `./prisma`, and Prisma Studio behind
Caddy on `:8080` (basic auth with `BASIC_AUTH_PASSWORD_HASH`).

# wichtel

Secret santa for family and friends: everyone gets a personal link that shows who they give a present to,
and nothing else. No logins.

![A personal Wichtel link: the present waiting to be unwrapped, snow falling, the Wichtel at the bottom](docs/screenshot.png)

Built with [Nuxt](https://nuxt.com) and [Prisma](https://www.prisma.io) on SQLite.

## How it works

1. In `/admin` (basic auth) you set up groups (budget, hand-over date), people, and exclusions
   (pairs who must not draw each other, e.g. couples; always both ways).
2. Per group and year you run the draw. It is pseudo-random and driven by the year: the seed is the year mixed
   with the group and the secret `GENERATOR_SEED`, so the same inputs always give the same pairs, but nobody
   can work them out without the secret. The result is stored, so later edits never reshuffle it.
3. Every giver gets a random link, `/w/<token>`, that shows their own assignment and who else takes part.
   Links are new with every draw; a redraw makes the old ones stop working.

The admin page never lists the pairs (the organiser usually takes part too). A single pair can be revealed on
purpose, behind a confirmation.

## Setup

```sh
cp example.env .env   # then fill it in, GENERATOR_SEED with a long random string
pnpm install          # also generates the Prisma client
pnpm prisma:deploy    # create or update prisma/db.sqlite by applying prisma/migrations
pnpm dev
```

To generate a `GENERATOR_SEED`:

```sh
openssl rand -hex 32
```

`DEV_ALLOWED_HOSTS` lets the dev server answer to other hostnames, e.g. a tunnel for testing on a phone.

## Routes

| Path        | Shows                                                     |
| ----------- | --------------------------------------------------------- |
| `/w/:token` | one person's assignment                                   |
| `/admin`    | groups, people, exclusions, draws and links (basic auth)  |

Basic auth uses `BASIC_AUTH_USERNAME` / `BASIC_AUTH_PASSWORD`; without them `/admin` is closed.

## Docker

```sh
docker compose run --rm migrate   # apply new migrations to ./prisma/db.sqlite (after schema changes)
docker compose up -d --build
```

Runs the app on `$PORT` with the database mounted from `./prisma`.

# Ledger

[![CI](https://github.com/HelloTanvir/ledger/actions/workflows/ci.yml/badge.svg)](https://github.com/HelloTanvir/ledger/actions/workflows/ci.yml)

A strength-training app that builds a program from your constraints, records every set, and adapts
the next block from what actually happened. It keeps working when the gym has no signal.

<table>
  <tr>
    <td><img src="docs/images/log-a-set.gif" width="200" alt="Starting a workout and logging two sets of squats, with the rest timer running"></td>
    <td><img src="docs/images/plan.png" width="200" alt="The plan: four training days, with sets and minutes for each"></td>
    <td><img src="docs/images/progress.png" width="200" alt="Progress: estimated strength over four weeks, and sets done per muscle against the plan"></td>
    <td><img src="docs/images/library.png" width="200" alt="The guide for the barbell back squat, with a drawn demonstration and numbered steps"></td>
  </tr>
  <tr>
    <td align="center">Log a set in one tap</td>
    <td align="center">A plan from your constraints</td>
    <td align="center">Planned against done</td>
    <td align="center">A guide for each lift</td>
  </tr>
</table>

## The idea

**The plan is frozen, and the adaptation lives beside it.** A program is generated once and never
edited. Changing your constraints creates a new one and archives the old, and feedback is written to
its own table. "What was I supposed to do" and "what did I actually do" stay two separate questions,
and both can always be answered.

## How it works

```mermaid
flowchart LR
  subgraph Phone
    UI[React UI] --> IDB[(IndexedDB queue)]
  end
  Engine["Program engine<br/>pure TypeScript"]
  Actions[Server actions]
  subgraph Supabase
    PG[(Postgres)] --> RT[Realtime]
  end
  UI -- live preview --> Engine
  Actions -- real plan --> Engine
  IDB -- replay --> Actions
  Actions --> PG
  RT -- other devices --> UI
```

Built with Next.js 16, React 19, TypeScript in strict mode, Tailwind CSS 4, PostgreSQL, Prisma 7 and
Supabase.

### Three problems worth reading about

**Never losing a set.** A set goes to the screen, then to IndexedDB, and only then to the network.
Sets, undos, starts and finishes wait on the phone and are replayed in order. Each set carries an id
made on the device, so sending it twice is harmless: a unique constraint refuses the duplicate.
Start with [`send.ts`](src/lib/session/send.ts) and [`queue.ts`](src/lib/session/queue.ts).

**Generating a plan that holds together.** The engine picks a split, fills it with movement patterns,
fits it to the time available and explains every shortfall. It is pure TypeScript with no database or
network, so the same code runs in the browser for the live preview and on the server for the real
plan. Joint pain overrides every other signal. Start with
[`generate.ts`](src/lib/program/generate.ts), or read [how the engine works](docs/engine.md).

**Rules the code cannot forget.** One active program per user, one workout in progress and one owner
account are database constraints, not checks in a server action that the next action might skip. See
[the full list](docs/architecture.md#rules-enforced-by-the-database).

## Runs on hardware I own

My copy runs with its own Supabase on a laptop, in Docker, and my phone reaches it over
[Tailscale](https://tailscale.com). It has real HTTPS, which offline support needs, and no public
address.

```bash
deploy/ledger.sh update
```

One command updates it: pull, build while the old version keeps serving, back up, migrate, restart. A
workout in progress is safe, because the phone keeps its sets and sends them afterwards. The same
script handles the first install, backups and restores. See [self-hosting](docs/self-hosting.md).

## Try it with sample training

With Docker running, this starts a separate demo at `http://localhost:3200`. One tap opens an account
with nine weeks of made-up training, and no Supabase project is needed.

```bash
deploy/ledger.sh demo start
```

## Built with AI, directed by me

Most of the code was written with AI, from the first version on. I decide what gets built, set the
[rules it works under](AGENTS.md), and choose when there is a real trade-off.
[How that works, with six decisions I made](docs/working-with-ai.md).

## Quality

- **More than 1,800 unit and integration tests** with Vitest. The ones about data run against a real
  Postgres, because a mock cannot enforce a unique index.
- **End-to-end tests** with Playwright, including offline behaviour and an axe accessibility check
  against WCAG 2.1 AA. In CI they cover the signed-out screens and the service worker only.
- **CI on every pull request**: types, lint, formatting, unit, integration and end-to-end tests.

## Run it locally

You need Node 22 and Docker.

```bash
git clone https://github.com/HelloTanvir/ledger.git && cd ledger
cp .env.example .env        # then fill it in
npm install
docker compose up -d        # local Postgres on port 54329
npm run db:deploy           # apply migrations
npm run db:seed             # 911 exercises, 322 of them used in plans
npm run dev
```

For the Docker database, set both `DATABASE_URL` and `DIRECT_URL` in `.env` to
`postgresql://ledger:ledger@127.0.0.1:54329/ledger`.

Signing in needs a Supabase project. [The setup guide](docs/setup.md) walks through it and explains
every variable. To run everything on your own machine instead, see
[self-hosting](docs/self-hosting.md).

```bash
npm run typecheck && npm run lint && npm run format:check
npm test                    # tests that need a database skip themselves without one
npm run test:e2e
```

## Documentation

| Document                                   | What is in it                                                 |
| ------------------------------------------ | ------------------------------------------------------------- |
| [Architecture](docs/architecture.md)       | Folder layout, database rules, logging, offline and live sync |
| [Program engine](docs/engine.md)           | How a block is built, how it adapts, and the exercise library |
| [Decision log](docs/decisions.md)          | What was chosen, what was rejected, and the limits accepted   |
| [Working with AI](docs/working-with-ai.md) | How the work is split, and the decisions behind it            |
| [Setup](docs/setup.md)                     | Supabase, Google sign-in and deployment, step by step         |
| [Self-hosting](docs/self-hosting.md)       | Running Ledger and Supabase on one machine, with backups      |

## Credits

860 exercises come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is in
the public domain. The other 51, with their guides, were made for Ledger, and so were the moving
drawings.

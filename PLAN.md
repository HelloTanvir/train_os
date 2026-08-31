# Ledger — build ledger

Task ledger derived from the spec §10. One line per commit-sized unit. Worked top to bottom.
A line is ticked only once typecheck + lint + tests are green **and** the unit is committed.

Legend: `[ ]` todo · `[x]` done · `[~]` in progress · `[!]` blocked (see Decision log)

---

## Phase 0 — Foundation

- [~] `chore: init repo, add build ledger` — git init, PLAN.md
- [ ] `chore: scaffold next.js app router with typescript strict` — create-next-app, exact-pinned deps
- [ ] `chore: configure eslint + prettier` — flat config, `no-explicit-any` as error
- [ ] `chore: add vitest unit test setup`
- [ ] `chore: add playwright e2e harness`
- [ ] `chore: install shadcn/ui primitives`
- [ ] `chore: add design tokens and app shell` — Archivo/JetBrains Mono, colour vars from prototype
- [ ] `chore: add .env.example and env validation module`
- [ ] `ci: add github actions workflow` — typecheck, lint, unit, build, e2e

## Phase 1 — Data layer

- [ ] `chore(db): add local postgres compose for migration dev`
- [ ] `feat(db): add prisma schema for identity and admin audit`
- [ ] `feat(db): add prisma schema for exercise library`
- [ ] `feat(db): add prisma schema for programs`
- [ ] `feat(db): add prisma schema for training log`
- [ ] `feat(db): generate initial migration`
- [ ] `feat(db): add rls policies migration`
- [ ] `feat(db): add prisma client singleton`

## Phase 2 — Auth

- [ ] `feat(auth): add supabase server and browser clients`
- [ ] `feat(auth): add session helpers and role guards`
- [ ] `test(auth): unit tests for role guards and super-admin invariants`
- [ ] `feat(auth): add sign-in page` (matches prototype auth screen)
- [ ] `feat(auth): add sign-up page`
- [ ] `feat(auth): add google oauth + callback route`
- [ ] `feat(auth): add user provisioning on first sign-in`
- [ ] `feat(auth): add middleware with blocked-user rejection`
- [ ] `feat(auth): add super-admin bootstrap script`
- [ ] `feat(auth): add protected app and admin layouts`

## Phase 3 — Exercise library + seed

- [ ] `chore(seed): verify and record free-exercise-db license, vendor the dataset`
- [ ] `feat(seed): add muscle group seed with floor/target/ceiling`
- [ ] `feat(seed): add vocabulary normalisation for muscles and equipment`
- [ ] `feat(seed): add movement pattern classifier`
- [ ] `feat(seed): add isProgrammable classification rules`
- [ ] `feat(seed): add dedupe on normalised name + equipment`
- [ ] `test(seed): unit tests for classifier, normaliser, dedupe`
- [ ] `feat(seed): add import pipeline with provenance so re-seed never clobbers admin edits`
- [ ] `feat(seed): add tier-1 coaching content (~30 anchor lifts)`
- [ ] `feat(seed): add tier-2 cues for the programmable set`
- [ ] `feat(library): add server-side paginated library list with filters`
- [ ] `feat(library): add exercise detail sheet rendering available depth only`

## Phase 4 — Program engine (pure: `lib/program`, `lib/training`)

- [ ] `feat(training): add e1rm, load increments and volume maths`
- [ ] `feat(program): add constraint types and zod schemas`
- [ ] `feat(program): add split selection with 2-exposure invariant`
- [ ] `feat(program): add weekly set budget with priority trade-off`
- [ ] `feat(program): add session composition and ordering rules`
- [ ] `feat(program): add time-budget trimming from the bottom`
- [ ] `feat(program): add per-session per-muscle set cap with overflow redistribution`
- [ ] `feat(program): add superset pairing rules`
- [ ] `feat(program): add exercise selection with coverage guarantees`
- [ ] `feat(program): add volume ledger with fractional counting and shortfall reasons`
- [ ] `feat(program): add block progression (RIR ramp + double progression)`
- [ ] `feat(program): add autoregulation set-delta from session feedback`
- [ ] `feat(program): add block transition options`
- [ ] `feat(program): add missed-session policy`
- [ ] `feat(program): add top-level generate() composing every layer`
- [ ] `test(program): edge-case suite` — no barbell, 3-day, two priorities, unreachable target, empty pattern

## Phase 5 — Program UI

- [ ] `feat(program-ui): add constraints form with zod-validated server action`
- [ ] `feat(program-ui): add program generation action with freeze semantics`
- [ ] `feat(program-ui): add week view with expandable days`
- [ ] `feat(program-ui): add volume ledger bars and engine notes`
- [ ] `feat(program-ui): add change-program flow with four honest paths`

## Phase 6 — Session logging

- [ ] `feat(session): add today view with block header and day plan`
- [ ] `feat(session): add missed-session banner`
- [ ] `feat(session): add start-session action`
- [ ] `feat(session): add set log grid with ghost previous values`
- [ ] `feat(session): add pr detection on e1rm`
- [ ] `feat(session): add rest timer with superset short rest`
- [ ] `feat(session): add session summary and finish flow`

## Phase 7 — Offline + sync

- [ ] `feat(sync): add indexeddb write-through store for the active session`
- [ ] `feat(sync): add idempotent replay action keyed by clientId`
- [ ] `test(sync): replay idempotency tests`
- [ ] `feat(sync): add online/offline status and queue drain`
- [ ] `feat(sync): add realtime subscription for the active session`

## Phase 8 — Autoregulation + insights

- [ ] `feat(insights): add session feedback capture and verdict sheet`
- [ ] `feat(insights): apply set deltas to the next occurrence`
- [ ] `feat(insights): add e1rm trend chart per anchor`
- [ ] `feat(insights): add stall and rir-drift detection`
- [ ] `feat(insights): add planned-vs-actual volume ledger`

## Phase 9 — Admin panel

- [ ] `feat(admin): add role-gated admin layout`
- [ ] `feat(admin): add exercise table with server-side search and filters`
- [ ] `feat(admin): add exercise create/edit form`
- [ ] `feat(admin): add guide editor with depth tier`
- [ ] `feat(admin): add media upload to supabase storage`
- [ ] `feat(admin): add content health view ranked by engine pick frequency`
- [ ] `feat(admin): add people list with search and stale-account filter`
- [ ] `feat(admin): add block/unblock/delete/role actions with audit log`
- [ ] `test(admin): super-admin protection invariants`

## Phase 10 — Polish

- [ ] `feat(ui): add framer motion transitions respecting reduced motion`
- [ ] `feat(ui): add loading, empty and error states`
- [ ] `fix(a11y): accessibility pass`
- [ ] `perf: bundle and lighthouse pass`

## Phase 11 — Docs

- [ ] `docs: add readme with setup, architecture and engine explanation`
- [ ] `docs: add deployment guide`

---

## Decision log

### 2026-08-31 — Prisma stays on 7.x, not the `latest` tag

`npm view prisma dist-tags` puts `latest` on `8.0.0-rc.12` — a release candidate — with the last
stable at `7.10.0` under the `prev` tag. `@prisma/client@latest` is `7.10.0`. Spec §2 says latest
**stable**, so both pin to `7.10.0`. Re-check when Prisma 8 goes GA.

### 2026-08-31 — No Supabase credentials provided

None were given. Local Postgres in Docker backs migration development and tests, so nothing in
phases 1–9 is blocked on them. Supabase-specific code is written against the real SDKs and
covered by types and unit tests; live verification (OAuth round trip, Storage upload, Realtime)
needs project keys and is the one manual step in the README.

### 2026-08-31 — Versions observed at scaffold time

`next` 16.3.3 · `react` 19.2.8 · `tailwindcss` 4.3.3 · `@supabase/supabase-js` 2.112.4 ·
`@supabase/ssr` 0.12.5 · `@tanstack/react-query` 5.102.8 · `zod` 4.5.4 · `vitest` 4.1.11 ·
`@playwright/test` 1.62.1 · `framer-motion` 13.1.1 · `eslint` 10.9.1 · `prettier` 3.9.6.
`typescript@latest` is 7.0.2 (native port) — whichever version `create-next-app` pins for Next 16
wins, since Next's type plugin and the TS ESLint parser are the real constraint. Outcome recorded
after scaffolding.

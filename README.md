# Ledger

A strength-training app that generates a program from your constraints, records every set you
perform, and adapts the next block from what actually happened.

It is built around one idea: **the plan is frozen, and the adaptation lives beside it.** A
program is generated once and never edited. Changing your constraints creates a new one and
archives the old. Feedback writes adjustments into their own table rather than over the plan.
That is what makes "what was I supposed to do" and "what did I actually do" two answerable
questions instead of one lossy one.

---

## Running it

```bash
git clone <this repo> && cd train_os
npm install                 # postinstall generates the Prisma client
cp .env.example .env        # then fill it in — see below
docker compose up -d        # local Postgres on 54329
npm run db:deploy           # apply migrations
npm run db:seed             # 911 exercises, 322 of them programmable
npm run dev
```

`npm run db:seed` is idempotent. Run it as often as you like; it will never overwrite an edit
made in the admin panel.

### What you need to fill in

`.env.example` documents every variable. Three of them need explaining:

**`DATABASE_URL` and `DIRECT_URL`.** Prisma against Supabase needs both. The app goes through
the _pooled_ connection, because serverless functions churn connections and Postgres runs out
of backends long before it runs out of work. Migrations go through the _direct_ one, because
DDL and advisory locks do not survive a transaction pooler. Locally both point at the Docker
container.

**`SUPABASE_SERVICE_ROLE_KEY`.** Required, not optional. Deleting a user has to remove the
Supabase auth identity as well as the rows — delete only the rows and the account signs
straight back in and gets re-provisioned, which is the opposite of what the confirmation
dialog promised.

**`SUPER_ADMIN_EMAIL`.** Whoever signs in with this address is promoted to `SUPER_ADMIN` on
first sign-in, and can never be blocked, deleted or demoted afterwards — by anyone, including
themselves. If that account already existed before you set the variable, run
`npm run bootstrap:super-admin`.

### Setting up Supabase

Everything up to that point works against local Postgres alone. Auth, Storage and Realtime
need a project, and getting all three working — including the two different OAuth callback
URLs that catch everyone out — is walked through step by step in **[SETUP.md](SETUP.md)**.

The short version: create a project, put its two connection strings and three API keys in
`.env`, `npm run db:deploy`, `npm run db:seed`, create a **public** Storage bucket named
`exercise-media`, enable the Google provider, and sign in once with `SUPER_ADMIN_EMAIL`.

To run all of it on a machine of your own instead, see [Self-hosting](SETUP.md#self-hosting).

---

## How it is put together

```
src/
  app/(auth)/     sign-in, sign-up, OAuth callback
  app/(app)/      today, session/[id], program, insights, library    — signed-in
  app/(admin)/    admin/…                                            — role-gated
  components/
    ui/           shadcn primitives that carry real behaviour
    ledger/       the app's own visual vocabulary
    <feature>/    feature components
  lib/
    program/      the engine — pure, no I/O, fully unit tested
    training/     e1RM, load increments, volume maths
    insights/     trend detection
    history/      reading and writing Hevy's file, matching its lifts to ours
    demonstrations/  the moving drawings of the hand-written exercises
    db/           Prisma client and queries
    auth/         Supabase clients, session helpers, role guards
    validation/   Zod schemas shared by client and server
prisma/
  schema/         split by domain
  seed/content/   ~51 hand-authored canonical exercises
  seed/import/    the free-exercise-db pipeline
  migrations/
```

`lib/program` and `lib/training` import nothing that touches a database or a network. They
take data in and return data out. That is what lets the constraints screen run the real engine
in the browser for a live preview, and what makes 300-odd of the tests fast enough to run on
every save.

### Rules that are enforced by the database, not by code

Prisma reaches Postgres directly and bypasses RLS, so anything that must never be violated is
a constraint rather than a check in a server action — a rule that lives only in a server
action is a rule the next server action can forget.

| Invariant                                | How                                                             |
| ---------------------------------------- | --------------------------------------------------------------- |
| Exactly one `SUPER_ADMIN`                | partial unique index on `role`                                  |
| One active program per user              | partial unique index on `(userId) WHERE status = 'ACTIVE'`      |
| One session in progress per user         | partial unique index on `(userId) WHERE status = 'IN_PROGRESS'` |
| Replaying an offline set is idempotent   | `@@unique([sessionId, clientId])`                               |
| Importing a file twice changes nothing   | `@@unique([userId, startedAt])`                                 |
| Feedback scores are 0–2                  | CHECK                                                           |
| Autoregulation delta is within ±2        | CHECK                                                           |
| Programmable requires a movement pattern | CHECK                                                           |

RLS is defence in depth for the other door: anything reaching Postgres through the Supabase
client. Realtime above all, which respects RLS and would otherwise stream one user's sets into
another's browser.

---

## The engine

`lib/program` builds a block in stages, and the order is not rearrangeable — the split decides
the days, the days decide the slots, the cap moves volume between days, the clock removes what
still does not fit, and only then can the ledger say what the user actually ended up with.

**Split.** Three days is full body, four is upper/lower, five adds a third upper exposure, six
is push/pull/legs twice. Every split must give every trained muscle at least two exposures a
week or it is not a candidate; that is checked against the untrimmed templates, because it is a
property of the split rather than of the final plan.

**Budget.** Each muscle has a floor, a target and a ceiling. Naming a priority muscle adds five
sets to it and takes two from everything else, floored at each muscle's minimum. That trade is
the whole mechanism — a user who believes priority is free will keep adding priorities until nothing
recovers. After the clock has cut, accessory sets move to the priority from muscles that can spare
them, one for one, and the program page states how many really moved.

**Experience.** How long the user has lifted changes how much work the block holds, not which
lifts it uses. Under six months: three sets on compounds and two on isolation, weekly targets three
sets lower, and no week closer than 2 RIR. Over two years: extra accessory sets, up to four a week
past target, added only where the session still has time. The middle answer is the standard plan.

**Composition.** Slots are movement patterns, not exercises. Compounds first, always: whatever
sits at the front of a session accrues the most strength progress, and leading with isolation
drops the load on the compound that follows it for nothing. Anchors are 4×5–8 at 180s,
secondaries 3×8–12 at 120s, isolation 3×12–15 at 75s.

An anchor has to be a lift that is trained in those reps and, where there is one, that trains the
pattern's target muscle, so a hinge day leads with a Romanian deadlift. Where the equipment offers
nothing that fits, as with a bodyweight-only hinge, the anchor keeps its own usual reps instead.

**The next block.** A rebuild keeps the anchors of the block it replaces wherever the equipment and
split still allow them, unless one is not trained in an anchor's reps and another lift is, and prefers accessories that block did not run. An accessory repeats when
its pattern has nothing else, or when it is the only lift that gives a muscle its stretched option
for the week. Between lifts that are otherwise equal, a curated one is chosen before an imported one.

**The per-session cap.** Past roughly eight direct sets for one muscle in one session the
muscle is already as fatigued as it is going to get. The surplus moves to that muscle's other
exposure in the week; surplus with nowhere to go is reported rather than silently dropped.

**Supersets.** Two consecutive non-anchor slots pair only when they share no muscle and cross
movement families. Anchors never pair: a superset raises perceived exertion and muscle damage,
and the anchor is the lift the block's progression is measured by.

**The clock.** A session over its time budget loses slots from the bottom, isolation first,
never an anchor. Pairing is recomputed on every pass, because a pair that fits is a slot that
does not have to be cut.

**The volume ledger.** A set counts 1.0 for the muscle it trains and 0.5 for each muscle it
assists. Shortfalls carry a reason, and the order of the checks is the order of blame:
equipment first (if a pattern cannot be filled, no amount of time helps), then time (the slot
existed and was cut), then days.

**Progression.** Six weeks: 3 → 2 → 2 → 1 → 0-1 RIR, then a deload that halves the volume and
leaves the loads exactly where they are. Per exercise, double progression — when _every_ set
reaches the top of the rep range, the load goes up and the reps reset, however hard the sets were:
reps to spare at the top of the range mean the weight is too light. When every set misses the
bottom of the range, the load comes down to one the estimated max says will fit. A lift the user
named as painful in its last session never goes up, and nor does one that may have been the cause.
The next block carries on from the last normal week, not from the deload.

**Starting weights.** Nothing suggests a weight for a lift with no history: a figure converted from
another lift or from body weight would still need a set to correct it. The first set does that. Each
set logged sizes the next, staying put when it landed in the range and otherwise moving to a weight
that fits the bottom of it, rounded down. The next session opens on the weight that one ended on.
It all runs on the phone, so it works with no signal.

**Autoregulation.** Four taps after a session become a set-count change for the muscles trained
that day, clamped to ±2. Joint pain _overrides_ rather than outweighs: volume holds, and real pain
asks two more questions: where, and which lift. A lift that is named, anchor or accessory, is
swapped for the one that asks least of that joint, for the same muscle, in the slot's reps and no
more tiring; failing that it steps down one level of fatigue cost, never to a lift that asks more
of the joint. The other lifts stay. If the user is not sure which lift hurt, only the anchors that
load the joint are swapped, and if they are not sure of the joint, fatigue alone decides. Lifts from
that session that stay, and load the joint, hold their weight until trained once without pain. A lift
with nothing gentler stays, and the finish sheet says so. A named lift is then kept out of new
blocks and swaps for 26 weeks, or until the user clears it in Settings, unless its movement has
nothing else. Joint loads are coaching judgement held in `prisma/seed/content/joint-load.ts`, not
measurements, so a swap should ask less of a joint and is not a promise that it is safe for it. A
rule that merely weighs pain heavily will eventually find a combination of answers that outvotes it.

**What carries into the next block.** A set change lasts one week, but the pattern behind it does not
have to be learned again. When a block is replaced, each muscle's accessory sets start from what
suited the user: the sets each workout really had, one more if it felt easy, one fewer if it was too
much or they came in still sore, and the middle of those across the block. A block moves a muscle by
at most 2 weekly sets, and never past 4 from the standard plan, above its ceiling or below its floor.
Pump and an absence of soreness are left out, because they would add sets every block for somebody
who no longer gets sore. Main lifts never change, extra sets are added only where they fit the
session length, and real joint pain or two weeks away stops any increase. See `lib/program/carry.ts`.

**Swapping a lift for the day.** When a machine is taken, a slot offers up to six lifts for the same
muscle and movement, on the user's equipment, leaving out ones that hurt. The rest of the slot is
then logged as that lift, with its own last numbers. The plan does not change and the planned lift
is back next week. It needs no signal.

**The block review.** Every block has a page that says what was planned, what was done, and what
changed and why. It is worked out from the frozen programs, the set changes and the log each time
it is opened, so nothing is stored for it. Sets are compared with what each session asked for after
set changes and the deload, and the next weight comes from the same `progressExercise` the session
screen uses. It reports what happened and which rule acted, and never claims that a change caused a
result. It also says what your effort answers would
change in the next block.

**Missed sessions.** One is noise, and the banner says so. Three in a row offers to drop what is
left of a week already under way; a week not yet started is left whole. More than two weeks away
rebuilds with reduced starting loads and explains why. Nothing ever suggests doubling up to
catch up — there is a test that greps the copy for it.

---

## Logging a set

This is the interaction the app exists for: performed standing up, one-handed, hundreds of
times a week, frequently with no signal at all. The ordering is the feature.

1. React state updates.
2. IndexedDB takes the set and the whole draft grid.
3. The rest timer starts.
4. _Then_ the network is attempted, and its failure is a small line of text rather than a
   blocked interface.

Empty fields fall back to last session's numbers, so repeating what you did is one tap and
nothing typed. On a new lift they fall back to what the set before suggests, and a tick with no weight is refused. A `clientId` generated on the device makes replaying the queue idempotent —
the database refuses the duplicate, so the client never has to remember what it already sent.
Undo goes through the same queue: the latest intention for each `clientId` replaces the one
before it, and an undo made with no signal is retried until the server has it.
Where the browser refuses IndexedDB the queue is held in memory instead, so sets still reach the
server, and the badge says "Not saved" rather than "Saved on this phone" while they have not.

Above the grid, heavy lifts list their warm-up sets and barbell lifts the plates for each side.
Both follow the weight on screen and neither is logged. The logged weight includes the bar; which
bar a lift uses is remembered on the phone.

When rest ends the phone beeps, vibrates where the browser can, and the timer bar changes colour.
The screen stays on while resting, because a locked phone stops the page's timer. The beep plays
over music rather than pausing it, which also means an iPhone's silent switch mutes it. The bell
on the timer turns sound and vibration off for that phone.

A locked phone can be told by notification instead, turned on in Settings for each phone. The page
gives the server its push address when rest starts, and `src/lib/session/rest-push.ts` waits in
memory and sends the notification unless the page cancels it, which it does when Ledger is on
screen at the end. The address stays in the browser and nothing goes in the database. It needs
signal, a single long-running server, and on an iPhone, Ledger opened from the home screen.

Personal records compare against the all-time best rather than last session, which is what
stops a record being awarded on the way back up from a deload.

### Bringing history in, and taking it out

Settings reads a Hevy workout export. The file is read in the browser, because its times carry no
time zone, and the user sees which Ledger lift each Hevy lift matched before anything is saved.
Imported workouts live in `ImportedWorkout` and `ImportedSet`, apart from sessions: they belong to no
program and may not say how hard a set was. They do two things. The first time a lift comes up they
suggest its weight, if the last workout with it is under 26 weeks old, and they count for personal
records. Volume, trends and progression never read them.

The export holds every set, logged or imported, in the same layout, so Ledger can read it back.
It does not hold the program or the answers given after a session.

### Training with no signal

Today is kept on the phone each time it opens with signal, with the session in progress or the next
one planned, and the scripts they need. `public/sw.js` serves those copies when the network fails or takes more
than four seconds; every other screen says it needs signal. When signal returns the page updates in
place, so the rest timer keeps running.

A start or a finish made with no signal waits on the phone and is sent, in order with the sets, the
next time Ledger is open with signal. One workout is kept ahead: the next one depends on how this one
went, which only the server works out.

The copies hold the user's name, email and training. They are deleted when the sign-in page is
reached, which is where signing out, an expired login and a blocked account all end. The service
worker is registered in production builds only.

---

## The library

911 exercises, 322 of them programmable.

**51 are canonical** — hand-authored here with our own slugs, full metadata and coaching
content researched against Barbell Medicine, Stronger by Science, and peer-reviewed EMG and
biomechanics work. 32 get §8.3's full treatment: six steps, five or six cues, and mistakes
written as error → why it matters → fix.

**860 are imported** from [free-exercise-db](https://github.com/yuhonas/free-exercise-db)
(Unlicense — public domain, checked before use). Nothing is imported raw: vocabulary is mapped
onto ours, the movement pattern is inferred, and `isProgrammable` is set by rule. Anything the
classifier cannot place gets no pattern, which makes it browsable and permanently
unprogrammable — correctly, since the engine composes sessions out of patterns.

The engine's quality floor does not depend on how a third-party dataset happened to name and
tag things, which is why the canonical set exists. It also guarantees a non-barbell option for
every required movement pattern, which is what makes the no-barbell case answerable rather
than aspirational.

**Re-running the seed never overwrites an admin edit.** A `MANUAL` exercise is the admin's and
the seed never touches it; for the rest, every field named in `editedFields` is stripped from
the update. Without that, the second seed run silently reverts every correction someone made —
a bug only discovered weeks later, by which point the edits are gone.

---

## Checks

```bash
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run format:check # prettier
npm test             # vitest — 531 tests
npm run test:e2e     # playwright, including axe against WCAG 2.1 AA
```

Tests that need a database skip themselves when `DATABASE_URL` is unset, so the pure suite runs
anywhere. CI runs a Postgres service and seeds it, so they run there. Test files are not
parallelised: several read and write the same seeded database, and serialising a suite that
takes seconds is cheaper than the flake.

Measured on the production build, mobile Lighthouse: **performance 95, accessibility 100,
best practices 100, SEO 100.**

---

## Deploying

Vercel is the path of least resistance; anything that runs a Node server works.

1. Set every variable from `.env.example` in the host's environment. `NEXT_PUBLIC_SITE_URL`
   must be the deployed origin, with no trailing slash.
2. Point `DATABASE_URL` at the pooled Supabase string and `DIRECT_URL` at the direct one.
3. Run `npm run db:deploy` against production as a release step, then `npm run db:seed` once.
4. Add `<your origin>/callback` to Supabase's Google redirect allow-list.
5. Sign in with `SUPER_ADMIN_EMAIL`.

The proxy (`src/proxy.ts`) runs on the Node.js runtime because it reads whether an account is
blocked. A claim baked into the JWT would keep working for the life of an already-issued access
token, so a block would not take effect until the user's next refresh — which is not what
"blocked" means to the person doing the blocking.

---

## Notes on a few decisions

Longer explanations, and the ones that were reversed, live in [PLAN.md](PLAN.md)'s decision
log. The short version:

- **Prisma is pinned to 7.10.0, not `latest`** — the `latest` dist-tag points at an 8.0 release
  candidate.
- **TypeScript is 5.9.3, not 7.0.2** — `tsc` passes on 7, but typescript-eslint refuses to load
  against its API, which takes lint down entirely.
- **ESLint is 9.39.5, not 10** — `eslint-config-next` bundles a plugin that still calls an API
  ESLint 10 removed.
- **`SetLog.weight` is a Float** — every plate denomination in either unit is a dyadic
  rational, so doubles hold and sum them exactly. `Decimal` would put `Prisma.Decimal` on every
  boundary in the app for nothing.
- **Three palette greys are lighter than the prototype's** — its `--faint` is 2.2:1 against the
  background, which axe fails and which is unreadable in a badly lit gym.

# Decision log

Why Ledger is built the way it is: what was chosen, what was considered and rejected, and what is
accepted as a limit for now. Entries are grouped by topic and dated, oldest first within a topic. A
later entry can replace an earlier one, and says so when it does.

- [Platform and tooling](#platform-and-tooling)
- [Data model](#data-model)
- [Review and security](#review-and-security)
- [Exercise library](#exercise-library)
- [Program engine](#program-engine)
- [Joint pain](#joint-pain)
- [Logging and offline](#logging-and-offline)
- [Product and interface](#product-and-interface)

## Platform and tooling

### 2026-08-31 — Prisma stays on 7.x, not the `latest` tag

`npm view prisma dist-tags` puts `latest` on `8.0.0-rc.12` — a release candidate — with the last
stable at `7.10.0` under the `prev` tag. `@prisma/client@latest` is `7.10.0`. The project uses the latest
**stable** release, so both pin to `7.10.0`. Re-check when Prisma 8 goes GA.

### 2026-09-01 — Prisma 7 moved datasource URLs out of the schema

Prisma 7 rejects `url` and `directUrl` in `datasource` and requires a driver adapter on the
client. This expresses the pooled/direct split more cleanly than the old arrangement did:
`prisma.config.ts` holds `DIRECT_URL` because everything the CLI does is DDL, and the runtime
client is built on `@prisma/adapter-pg` over the pooled `DATABASE_URL`. Added `pg` and
`@prisma/adapter-pg`; `prisma generate` moved to a postinstall hook and `src/generated` is
gitignored as a build artefact.

### 2026-08-31 — TypeScript 7 and ESLint 10 are both blocked, and by different things

`typescript@latest` is 7.0.2 and `tsc --noEmit` passes on it, but typescript-eslint refuses
to load against the TS 7 API (typescript-eslint#10940), so lint stops working entirely.
`eslint@latest` is 10.9.1, whose peer range eslint-config-next satisfies, but the
eslint-plugin-react it bundles still calls `context.getFilename()`, which ESLint 10 removed.
Pinned to typescript 5.9.3 and eslint 9.39.5; both tested, not assumed.

### 2026-08-31 — `npm audit` reports a high advisory that cannot honestly be fixed

`deepmerge-ts`, reached only through `@prisma/config`, has a stack-exhaustion advisory. The
"fix" npm offers is downgrading Prisma to 6.12.0, which is worse. It is a build-time CLI
dependency whose only input is our own `prisma.config.ts`, so there is no attacker-controlled
path into it. Accepted; re-check when Prisma bumps the dependency.

### 2027-01-02 — The backup folder is set in a file

`~/ledger/backup-dir` holds the path when backups should go somewhere other than `~/ledger/backups`.
An environment variable, like `LEDGER_HOME`, was rejected: the scheduled backup and a terminal each
have their own, so forgetting one would quietly split the backups between two folders. Supabase's
`.env` was rejected because `restore` replaces it with the one in the backup.

## Data model

### 2026-09-01 — Invariants live in the database, not only in server actions

Prisma bypasses RLS, so anything that must never be violated is a CHECK constraint or a
partial unique index: one SUPER_ADMIN, one ACTIVE program per user, one IN_PROGRESS session
per user, feedback scores in 0–2, the autoregulation delta clamped to [-2, +2], and `isProgrammable`
requiring a movement pattern. A rule that lives only in a server action is a rule the next
server action can forget.

### 2026-09-01 — Autoregulation lives in its own table

Programs are frozen, so feedback cannot write into `ProgramSlot.targetSets`. `VolumeAdjustment`
is keyed by (programDayId, weekIndex, muscle) — muscle, because feedback produces a per-muscle
set delta, not a per-exercise one. Keeping it separate also preserves the difference between
what was planned and what was adapted, which is what the insights view exists to show.
`SkippedDay` exists for the same reason: dropping a missed day has to persist or the next-day
derivation offers the dropped session forever.

### 2026-12-24 — Adjustments are read by position in the block, not by day id

A mid-block swap writes a new frozen program with new day ids. Adjustments were read by
`programDayId`, so every set change earned before a joint-pain or accessory swap was still in
the table and never applied. `getVolumeAdjustments` now matches the block's lineage, `dayIndex`
and week, which is how `getProgramProgress` already worked. The rows are not copied forward: a
copy would miss a session that was open during the swap and finished after it.

Finishing a session replaces whatever its day and week already had anywhere in the lineage, so
finishing again with joint pain withdraws sets added a moment earlier. The anchor swap finds its
day by position too, and only when the active program belongs to the same block.

The cost: `@@unique([programDayId, weekIndex, muscle])` cannot see across a lineage, so one
adjustment per position is kept by `finishSession` rather than by a constraint. Re-keying the
table on (rootProgramId, dayIndex, weekIndex, muscle) would close that, with a backfill.

### 2026-09-01 — `AdminAction` holds no foreign keys

A DELETE row exists to outlive the user it records. A cascading FK would erase the audit
trail at the moment it becomes the only remaining evidence. Actor and target are plain ids
plus email snapshots, so the log stays readable after the row is gone.

### 2026-09-01 — `SetLog.weight` is Float

Every plate denomination in either unit is a dyadic rational, so doubles hold and sum them
exactly. `Decimal` would put `Prisma.Decimal` on every boundary in the app and buy nothing.

### 2026-12-28 — Imported history lives beside sessions, not among them

Settings now imports a Hevy export and exports everything in the same layout. A session needs a
program day and every set needs reps in reserve; a workout from another app has neither. Loosening
those columns would make every query on sessions handle sets with no plan and no effort, and
inventing them would let progression act on things that never happened. So imports have two tables
of their own, and only the starting weight and the personal best read them.

A set with no effort recorded counts as taken to failure when a starting weight is sized from it.
That is its weakest reading, so not knowing can only make the suggestion lighter. The 26-week limit
on how old it may be is a product choice. A lift that has hurt in Ledger gets no suggestion.

Lifts match by the same words or a short list of known names, never by likeness: a wrong match
suggests a wrong weight. The user can correct any of them before saving, and importing the file
again corrects them afterwards.

Hevy came first as the likely source, on user count and because its file names its unit and marks
warm-ups. The reader was written from published samples and has not seen an export of our own.

Accepted for now: imported sets take the user's unit when they are imported, since `SetLog` stores
none, so changing units later leaves both as they were. Trends start from the first Ledger session.

## Review and security

### 2026-09-01 — An adversarial review of the whole repository

An adversarial review — seven dimensions over the whole repository, every finding then
independently attacked by a verifier told to refute it — produced 95 candidates, of which 39
were refuted and **56 confirmed**. All 56 are fixed, each with a test.

Two verifier agents failed on a provider safeguard flag; both of their findings were checked
by hand instead and both were real.

#### The two that were security holes

`GRANT SELECT, UPDATE ON "User" TO authenticated` is a table-level grant, so it covered `role`
and `status`, and the policy guarding it constrained which _row_ could be written rather than
which columns. Any signed-in member could take the publishable key out of the JS bundle and
their own token out of the cookie and `PATCH /rest/v1/User?id=eq.<their own uid>` with
`{"role":"ADMIN"}`, or lift a block with `{"status":"ACTIVE"}`. Revoked in a forward migration.

`startSession` never checked that the `programDayId` belonged to the caller. An authenticated
user could open a session on a stranger's day, log a set into it, and have the feedback write
`VolumeAdjustment` rows carrying the victim's `programId` — changing what somebody else's app
prescribed the following week.

#### The two that made the engine quietly wrong

`setsForWeek` and `applyVolumeAdjustments` were both written, both unit-tested, and neither was
called by anything. The deload week prescribed as much work as the hardest week of the block,
and every autoregulation delta the feedback sheet promised was written to the database and
ignored. `progressExercise` and `nextLoad` were dead the same way, so double progression never
reached a user at all.

The five-day split contained no hip hinge — no deadlift, no RDL, no hip thrust — at any session
length. It passed every check: `REQUIRED_WEEKLY_PATTERNS` existed and nothing consumed it, and
the two-exposure invariant does not imply pattern coverage. `selectSplit` now refuses a split
that is missing one.

#### The three ways a logged set could vanish

The offline queue was parsed as one array, so a single unusable row made the whole thing read
as empty — and the drain reported that as "Saved". Finishing a session did not flush the queue,
stranding whatever was in it. Undo was local only, so the row stayed on the server and came
back on the next reload, counted in the volume total and the personal bests.

#### What the review changed about how this repo is checked

Three of the confirmed findings existed only against the seeded 322-exercise catalogue and were
invisible to the fixture-based engine tests. Those now have DB-backed regression tests that
sweep the constraint space. Three contrast failures lived behind sign-in where axe cannot
reach; the palette is now checked at its values, and there is a test forbidding the opacity
utility that caused all three.

### 2026-09-01 — Two bugs the adversarial review found

Both were invisible to the checks that were already passing, which is the point of running
one.

**Three imported exercises were overwriting canonical lifts.** The seed deduped imported rows
against the canonical set on normalised name plus equipment, but the _slug_ is the upsert key.
'Dumbbell Bench Press' slugs to the same thing as our hand-authored 'Flat dumbbell press', so
its upsert landed on that row rather than beside it — renaming it, replacing its metadata, and
leaving a full guide attached to a row that no longer described it. The only symptom was a
seed summary claiming three more rows than the database held. The slug is now part of the
dedupe, and three tests pin it.

**The insights volume panel crashed for anyone with a logged set.** `getActualVolume` selected
`secondaryMuscles` through raw SQL. It is an array of a custom Postgres enum, the pg driver has
no type parser for that OID, and it arrived as the string `{TRICEPS,FRONT_DELT}` and failed the
Zod schema that was there to protect the page. Rewritten with Prisma's typed API — which is the
right call for this query anyway, since it is bounded to a week, while the two raw queries that
remain aggregate over unbounded history and genuinely belong in the database.

### 2026-09-01 — The deload and autoregulation were computed and never delivered

The worst of the review findings, and the one no green check would have caught.
`setsForWeek` and `applyVolumeAdjustments` were both written and both unit-tested, and
nothing called either. The Today screen and the logging grid rendered
`ProgramSlot.targetSets` straight from the frozen plan, so the deload week prescribed
exactly as much work as the hardest week of the block, and every delta the feedback sheet
promised was written to the database and then ignored. Two of the engine's rules existed only as
tests of functions nothing used.

`lib/program/effective.ts` is now the single place that resolves what a day asks for _this_
week. Three numbers coexist deliberately: `plannedSets` is what the block was built with,
`targetSets` is that plus autoregulation, `effectiveSets` is that halved on the deload.
Collapsing them would make "why is today lighter than last week" unanswerable, which is the
question a deload most reliably produces.

Order matters and is pinned by a test: adjust first, then halve. The other way round lets a
+2 adjustment cancel most of the deload out.

A second bug fell out of fixing the first. `getVolumeAdjustments` originally read every
adjustment up to the current week, making each one standing — a run of easy sessions would
ratchet volume up two sets a week with nothing pulling it back. The delta belongs to
_the next occurrence_, and a fresh one is written after every session, so the query now
matches the exact week and the frozen plan is the baseline every time.

### 2026-09-01 — Two authorisation gaps found by auditing the actions by hand

`skipDayAction` authenticated the caller and then trusted the ids it was handed, so an
authenticated user could drop days out of a stranger's program by passing its ids. Prisma
bypasses RLS, so nothing else in the stack would have refused it. `setCurrentWeek` and
`getProgramProgress` were safe at their call sites but would have taken any id; both are now
scoped. The tests are written from the attacker's side and assert the row count is unchanged,
because a refusal that still wrote something is not a refusal.

### 2026-12-25 — First run against a real Supabase

Run against a local Supabase stack (CLI, Postgres 17, transaction pooler) with a phone-sized
browser signed in. Four things that every test had passed were broken:

- **Realtime never delivered a row after a page load.** The channel joined before the session
  token had been read, so it joined as `anon` and RLS dropped everything without an error. The
  hook now waits for the token.
- **Media.** Uploads over 1 MB crashed the page on Next's default body limit. Replacing a clip kept
  showing the old one, cached for a year at the same address, and changing its format left the old
  file behind. Every upload now has its own path and the replaced file is removed.
- **Client grants.** Supabase grants client roles everything on new tables, so the RLS migration's
  GRANTs narrowed nothing, and `_prisma_migrations` was readable and writable with the publishable
  key. Grants are now explicit, for later tables too.
- **The name typed at sign-up was lost when email confirmation is on.** The account is created at the
  first sign-in, which did not read the name back and used the front of the address instead.

Google's own consent screen is still unproven: the round
trip was run through a stand-in provider.

## Exercise library

### 2026-09-01 — A canonical core library, not only an import

The engine's floor cannot depend on how free-exercise-db happened to name and
tag things. So ~50 canonical lifts are authored in `prisma/seed/content/core/` with our own
slugs, full metadata and hand-written coaching content, and the 800+ import fills the tail
around them and dedupes against them. Without this, "the engine only selects from the
programmable subset" would in practice mean "the engine selects whatever the importer's string
matching classified cleanly". The core set is chosen to guarantee at least one non-barbell
option for almost every movement pattern, which is what makes the no-barbell edge case
answerable.

### 2026-09-01 — Guide depth is declared, mistakes carry a `why`

`CoreGuide` is a discriminated union on `depth`, so a half-finished guide is a type error
rather than a page rendering empty sections. Equipment-coverage variants get CUES_ONLY;
padding them to six steps would produce exactly the filler this library avoids.
`commonMistakes` is `{ label, why, fix }` rather than label + fix: error → why it
matters → fix. The `why` is what stops the mistake coming back next week.

### 2026-09-01 — `isStretchBiased` added to Exercise

The engine wants a long-length option per muscle, and the examples — overhead extension, incline
curl, seated leg curl, RDL — are exercises, not patterns, so the engine needs the distinction
in the data. Marked only where the variation exists _because_ of the lengthened position;
marking it generously would make the guarantee vacuous.

### 2026-09-01 — free-exercise-db licence, checked

`yuhonas/free-exercise-db` ships `LICENSE.md` = the Unlicense, a public domain dedication
covering the JSON and the bundled images alike. Redistribution here is permitted. The JSON is
vendored under `prisma/seed/data/` so the seed is reproducible without network access; the
images are served from the same public-domain repository through jsDelivr, because a hundred
megabytes of demonstration photographs does not belong in a git history and admin uploads
replace them anyway.

### 2026-09-01 — 339 programmable, against an expected 150–250

The plan expected roughly 150–250 exercises to qualify. After tightening the classifier — the ABS
slot is loaded spinal flexion, so planks, Pallof presses, side bends and wood chops get no
pattern; a long niche list rules out unstable, technical and banded variants — 290 imported
exercises qualify, plus the 51 canonical ones — 339 of 911.

The count was not pruned further to hit the range, because the composition is sound and the
engine prefers canonical exercises anyway: every remaining entry is a real, well-formed
resistance exercise, and having them available is what gives block-to-block accessory rotation
somewhere to go. The flag is admin-editable either way.

### 2026-12-26 — The machine and cable deadlifts train the hamstrings

This replaces what "An anchor has to suit an anchor's job" accepted for now. The import now moves those two lifts from
quads to hamstrings and keeps quads as a secondary muscle, so gyms with machines but no free weights
get a deadlift as their hinge anchor instead of a reverse hyperextension. The muscle a deadlift
trains most is a judgement; the rest of the engine already models a hinge as hamstrings first. Other
quad-labelled hinges, such as the trap-bar deadlift, keep the dataset's label. An existing database
needs `npm run db:seed` to pick this up, and an admin's own edit to either lift still wins.

### 2026-12-31 — Ledger draws its own exercise demonstrations

The 51 hand-written exercises had no picture, and they are the ones plans use most. Each is now a
looping SVG worked out from a short description of the pose in `src/lib/demonstrations`: where the
joints are at a point in the rep, with knees and elbows solved from fixed limb lengths. Tests hold
every drawing to those lengths, to smooth movement, and to showing the exercise's primary muscle.

The build serves them at `/demonstrations/<slug>.svg` and the seed attaches them as ordinary media,
so an upload replaces one and re-seeding never puts it back. There is no migration. An existing
database needs `npm run db:seed`. The address carries a hash of the drawing, because phones keep
copies: a drawing named by a saved session is saved with it and shows with no signal.

An SVG in an `<img>` did not follow the viewer's reduced-motion setting when tried in Chromium, so
the page asks for `#still`, which stops the same file at the hard end of the rep.

Accepted for now: the figures are simplified and were drawn from the written steps, not checked by a
coach. Imported photos and uploads are not saved for offline use; with no signal they are left out.

### 2027-01-02 — Imported exercises get drawings too, and keep their photos

Any exercise can be added to a plan, so the drawings now reach past the hand-written 51. Every
imported exercise the generator may choose has one, and a test fails if one is missing. They are
described as numbers in `src/lib/demonstrations/library`, through the builders in `pose.ts`, because
most imports are a known movement with another grip, bench or cable.

Each was compared with the exercise's two photos. The drawing comes first, because it moves and shows
with no signal. The photos stay after it: they show grip and hand position, which a flat figure
cannot. Replacing the photos was rejected for that reason. Turning the photo pairs into two-frame
loops was rejected too, since it skips the path between the ends, which is what an animation is for.

An exercise a flat figure would teach wrongly keeps its photos and no drawing. Of the 860 imports 785
are drawn and 75 are not:

- 23 turn or roll the trunk, such as the Russian twist, the wood chop and the Turkish get-up. Seen
  flat, the turn disappears.
- 13 are circles, or a weight passed around the body, such as arm circles and the kettlebell halo.
- 19 open, cross or rotate a leg toward the viewer, such as the piriformis stretches.
- 7 are about the grip or the wrist, such as the open palm clean.
- 7 travel in a pattern over the floor, such as skating and the carioca step.
- 6 are holds or small movements with nothing to animate, such as the isometric neck exercises.

Loops with several moments, such as jumps and the Olympic lifts, are drawn in more steps than a
plain lift, and walking or pedalling runs as a cycle instead of out and back.

## Program engine

### 2026-09-01 — The engine's tests run against the real library

`test/fixtures/catalogue.ts` builds the engine's catalogue from `prisma/seed/content/core/`
rather than from a stub. A stub lets the engine pass while the content it actually has to
work with fails, which is the failure that matters. Doing this immediately found that leg
extension was the only knee-extension exercise in the library, so it repeated within a week;
the reverse Nordic curl was added, which also gives that pattern its first non-machine option.

### 2026-09-01 — Default targets were tuned down, and three templates changed

Running the engine against the real library showed a standard four-day, sixty-minute week
reporting eight or nine muscles short — a wall of red that says nothing. Targets now sit at
the lower-middle of a ten-to-twenty-set range: what a well-run week aims for, not what a
maximally recoverable week could absorb. Raising one is what the priority mechanism is for.

Three template changes came out of the same exercise. Side delts get a slot on the lower and
legs days (they were reachable only through two isolation slots a week, they recover fast, and
the lower days had time to spare). Upper B swaps its horizontal pull for a horizontal press
(chest had two slots in the week against back's three). The full-body days reorder their
isolation so the slot the clock removes is the one the week can spare — abs were last on two
of three days and came out at zero.

### 2026-09-01 — The two-exposure rule is a property of the split, not of the final plan

The two-exposure rule is checked on the untrimmed day templates. A trim for time can still
push a muscle under two exposures; that is a different problem with a different answer, and
the volume ledger reports it as a shortfall caused by time rather than the engine quietly
choosing a worse split.

### 2026-09-01 — The constraints screen ships the catalogue to the browser

`lib/program` is pure, so the same `generateProgram` that writes the block runs client-side for
the live preview. That costs 91.8 KB of catalogue JSON, 7.9 KB gzipped,
on `/program` only. Worth it: the preview is not an approximation of what will be saved, it is
the same deterministic output, so the user approves the actual plan.

### 2026-12-25 — The next block keeps its anchors and rotates its accessories

Three screens promised this and nothing did it: `generateProgram` saw only the constraints, so an
unchanged rebuild returned the same block, slot for slot. It now also takes the ids of the block it
replaces. Anchors carry over by movement pattern, in plan order because five days anchors two
sessions on the horizontal press, and only where the new equipment and split still allow them.
Accessories prefer a lift the last block did not run.

Carrying the anchors also changes the joint-pain swaps: a gentler anchor chosen for joint pain now
survives a rebuild, which used to bring back the one that hurt. The lift it replaced is also kept
out of the next block's accessories unless its pattern has nothing else. That memory lasts one block.

The weekly stretch guarantee outranks rotation. When only a lift from the last block would give a muscle its stretched
option for the week, that lift repeats. Excluding every old accessory was tried, and dropped a
muscle's only stretched lift in many weeks.

Only the last block is avoided, so the third block mostly returns to the first one's accessories,
which keeps their history comparable and needs nothing stored. The preview and the save must rotate
away from the same block, so the form names the program it previewed against and the server refuses
the save if that is no longer the active one.

Not changed: the mid-block accessory swap still ignores that guarantee, and selection still breaks ties by
slug alone, although an entry above says it prefers canonical exercises. The next entry fixes the
second.

### 2026-12-25 — Selection prefers a curated lift to an imported one

The 2026-09-01 entry on the import said the engine prefers canonical exercises. Only joint-pain
swaps did. Everywhere else a tie went to slug order, so the default first block drew 13 of its 24
lifts from the import. Source now breaks the tie before the slug does, which brings that to 1 of 26.
As in joint-pain swaps, only `IMPORTED` ranks lower: a lift an admin adds counts as curated.

It is a tie-break, below every other rule, so an unused imported lift still beats repeating a
curated one, within a week or from the last block. Ranking source above rotation was measured and
rejected: the default next block would repeat 11 accessories instead of 2.

Not changed: ties between curated lifts are still alphabetical, which is why the back extension
anchors the default hinge day at 4×5–8, although it is a 10–15 rep lift.

### 2026-12-26 — An anchor has to suit an anchor's job

The previous entry left the back extension anchoring the default hinge day at 4×5–8. The engine
never read a lift's own rep range, so once the other rules tied the alphabet chose. An anchor now
has to be trained in the anchor's reps, then train the pattern's target muscle; between lifts still
tied after the curated rule, the closest rep range wins. The default hinge is the Romanian deadlift,
since the pattern is modelled as hamstrings first. Hamstrings and back reach their targets; glutes
end 1.5 sets short.

Rebuilds carry anchors, so an old block would have kept its back extension for good. An anchor whose
reps do not fit is dropped when one that fits, and did not hurt, can replace it. Where none can, as
with bodyweight only, it stays at its own reps. Saved programs are untouched.

Accepted for now: with machines but no free weights the hinge becomes a reverse hyperextension,
which many gyms lack, because the import tags the machine and cable deadlifts as quad lifts.

### 2026-12-27 — The first set decides a new lift's weight

A lift with no history opened at 0, and a tick saved it. Now a loaded lift asks for a weight, and
each set sizes the next until the lift has a history: see `nextStartingLoad`. Nothing is stored for
it, so there is no migration, and a number the user types always wins.

Considered and not used: estimating from similar lifts, because 13 of the 17 new lifts in a second
default block would need a conversion between lifts that we have no sourced figures for; and asking
for body weight and experience, which adds questions and still needs a set to correct the answer.

`progressExercise` now judges a session whose weight rose by the sets at its last weight. Without
that, 40, 60, 60 opened the next session on 40. Drop sets are judged as before.

Accepted for now: a first weight of about half the right one, on a three-set lift, is not fully
corrected in one session, and ordinary progression takes it from there.

### 2026-12-28 — Training experience changes how much, not which lifts

`experience` was a hidden field fixed at INTERMEDIATE that the engine never read. It is now a
question, and `EXPERIENCE_RULES` holds everything the answer changes: sets per role, weekly targets,
extra sets and the closest any week goes to failure. The middle answer gives the same plan as
before, and every existing block stored it, so nothing already built changes and no migration is
needed.

Less work for new lifters has support: untrained people gain strength about as well on few sets at
first. Stopping them at 2 RIR is a judgement about form on heavy lifts, since studies disagree on
whether beginners judge reps in reserve worse. The lines at six months and two years, and the exact
set counts, are product choices.

Experienced lifters get extra sets only from time left over after the clock has cut. A fourth set on
every accessory was tried first; at four days and sixty minutes it dropped six lifts instead of two.
Their targets stay where they were, or a sixty-minute week would report nearly every muscle short.

Accepted for now: at sixty minutes an experienced lifter gains only a few sets, and the engine note
says how many. Nobody is moved up a level automatically; the answer is asked again on each rebuild.

### 2026-12-28 — A priority muscle gets real sets

Naming a priority raised its target and nothing else. Set counts come from the templates, which never
read the targets, so the plan was identical while its note said the muscle "got five extra sets".

Accessory sets now move to the priority, one for one, from muscles that stay at their own lowered
target after paying. When none can pay, a set is added only if the session has time for it. Main
lifts never change. The note is counted from the finished plan, so it cannot promise what did not
happen.

Accepted for now: five sets is the aim, not a guarantee. With the seeded library at four days and
sixty minutes, side delts go from 9 to 12 and chest from 11 to 12: chest's main lifts already fill
most of a day's eight-set limit, and one of the side delt slots is filled by a rear delt lift. A muscle whose accessories were all cut for time gains nothing. Existing blocks keep
their old plan and their old note.

### 2026-12-28 — A block starts from what suited the last one

Every block started from the standard number of sets, so somebody who found each one too much got it
again. `learnCarriedSets` now reads the block being replaced and `applyCarriedSets` moves accessory
sets in the new one. Changes inside a block are as they were: one week each, from the frozen plan.

Adding up the one-week changes was tried first and rejected in simulation. "Never got sore" adds a
set every time and soreness fades with practice, so a lifter who suited two fewer sets but was never
sore drifted to more than two extra. Effort and lasting soreness decide instead, and the answer is
read together with the sets it was given on, so "one extra was about right" is kept. The simulated
lifters were a model of ours; no study tests these four questions this way, and the limits of 2, 3
and 4 are product choices.

What a block really applied is kept in its report as `carried`, so the next one builds on what
happened and not on what was asked for. There is no table and no migration. A cut lowers that
muscle's target as well, or the plan would report it as short for doing what the user asked.

A finished workout can now change the plan without changing the block, so the form sends the carried
sets it previewed with, and the save is refused if they have moved.

Accepted for now: the four questions cover a whole workout, so every muscle trained that day shares
the answer. At sixty minutes extra sets often do not fit, and the note says so. Changing experience,
or a muscle's priority, starts its count again.

### 2027-01-01 — A missed set lowers the next one

A lift with a history kept its suggestion all workout, so 42.5 kg for 4 against a target of 5-8 was
followed by 42.5 kg again. New lifts already sized each set from the one before.

**A set under the range now does the same for any loaded lift.** `suggestedSet` sizes the next set
with `nextStartingLoad`, and stays with the lighter weight for the rest of the workout.

- It only comes down. Going up still waits for a whole session at one load, because one good set is
  not one.
- The next workout opens at the lighter weight if nothing heavier reached the range. When earlier
  sets did reach it, only the last ones were tired and the weight stays.
- Pull-ups and dips with added weight are left alone. Their estimate needs body weight, which counts
  only in the strength line.

### 2027-01-01 — A lift comes back lighter after a break

After two weeks away the banner promised lighter lifts, and nothing made them lighter. Building the
new plan it offered still opened every lift at the old weight, and the banner stayed.

**`progressExercise` now takes the cut, per lift, the first time it is done again.** 10% for 15 to 28
days away, 15% up to 56, 20% after that, rounded to the nearest step the equipment has. These are the
figures the banner already used; they are a product choice, not a measured result.

- The cut is taken from the weight last lifted, not from an increase that session had earned.
- Days away are the longest gap between workouts since the lift was last done. A lift that only
  rotated out while the user kept training is not cut.
- It happens whether or not a new plan is built, so the banner no longer has to ask for one.
- "Built since the break" reads the date of the block's first program. A swap inside a block writes a
  new program, and its date would hide the offer.
- A workout page saved on the phone before the break still shows the old weights if it is opened with
  no signal.

### 2027-01-01 — A new lifter is not given lifts they cannot do

Experience changed how much work a plan held and not which lifts, so a full gym gave someone in their
first months weighted pull-ups and Nordic curls for sets of 8-12.

**Eleven lifts are now a last resort for "Under 6 months".** Pull-ups, dips, Nordic and reverse Nordic
curls, glute-ham raises and hanging leg raises, listed in `experience.ts`. The list is coaching
judgement. It is held by slug because the library has no difficulty field, and one list does not need
a migration and an admin screen.

- They stay in reach. At home with dumbbells there is no other vertical pull, and an empty movement was
  judged worse than a hard one. A full gym plan has none of them.
- Pain still comes first: a hard lift is chosen before one that hurt. An easier lift twice in a week is
  chosen before a hard one.
- Every lift Ledger picks follows this: new plans, main lifts kept from the last block, rotated
  smaller lifts, and stand-ins for a lift that hurts or is never wanted. Swaps the user picks do not.
- The reverse Nordic curl also counted half a set for the abs, and its replacement does not. A new
  lifter's ab lifts are topped up to target where there is time, or the plan would call the abs short.
- Plans already built are frozen and do not change until the next one.

### 2027-01-01 — Suggested weights are ones the gym has

Ledger assumed dumbbells every 2.5 kg and a 1.25 kg plate everywhere, so it suggested weights some
gyms cannot make. Settings now takes the dumbbells and plate sizes, and every suggestion for those
lifts comes from them: the next workout, the next set, warm-ups, and the plus and minus buttons. With
nothing entered every number is what it was.

**With a list entered, filling the rep range no longer always adds weight.** The next dumbbell can be
half as heavy again. `nextLoad` takes the heaviest weight, up to the usual step, that the weakest set
says allows the bottom of the range. Until one does, the weight stays and the reps go past the range,
up to 30. At the heaviest dumbbell the same happens.

- Simulated before building, 500 lifters over 48 workouts at 3 × 8-12 with steps of 5 kg: always going
  up left 21% of sets under the range, waiting left 1%. The model gives both rules the same gains, so
  it shows fewer failed sets and not faster progress. Waiting means somewhat lighter sets.
- The usual steps keep the old rule. Waiting would help there too, but it would change everyone's
  progression without being asked.
- `GymEquipment` has a row per unit, because weights are never converted. Rejected: keeping it on the
  phone, since the server works out the next workout's weights, and a single smallest step, since real
  racks change step part way up.
- A weight being repeated only ever moves down to the list, so a lift held for pain cannot go up.

Accepted for now: any size listed is taken as plentiful, so a home gym with one pair of 20s is told
more than it has. Machines, cables and kettlebells keep the usual steps. The bar is chosen on the
phone, so without 1.25 kg plates a lift on a 7.5 kg bar can be suggested a weight one step off; the
plates line shows what it makes.

### 2027-01-01 — A two-day plan

The shortest plan was three days. Two days is now two full-body workouts, each with two main lifts, and
together they pass the same checks as every split: every muscle twice, every required movement once.

- The day templates hold ten lifts, which fills ninety minutes, and the clock cuts them for shorter
  ones. Abs sit above the second lateral raise, because at an hour the abs came out at zero.
- Most muscles end under target, and the plan says so. Lower targets for two days were rejected: the
  target is what a muscle needs, and the calendar does not change that.

Accepted for now: at 45 minutes only the compounds fit, so abs, calves and side delts get nothing,
much as they already do at three days.

### 2027-01-02 — Main lift strength trains its four lifts for 3 to 5

The fourth plan opens each of its four days with one lift, fresh: squat, bench press, deadlift, overhead
press. Its anchors are 4×3–5 where every other plan has 5–8. Heavier loads building more strength than
light ones is well supported. That 3–5 beats 5–8 is not: the difference between high and moderate loads
in the meta-analysis we used was small and not significant. The reps are a product choice, from practice
with heavy weights being part of a heavy lift.

- Only a barbell squat, bench press, overhead press and deadlift have usual reps that reach down to 5.
  Keeping the slot's reps in a swap, as everywhere else, would have left a sore knee with no gentler
  lift at all. So a lift that is never trained that heavy takes a main lift's usual 5–8 in such a slot.
  Loading a dumbbell press for three was rejected, and so was leaving the painful lift in.
- Swapping back to the barbell lift brings 3–5 back, because the reps come from the plan.
- Without a barbell the main lifts keep their own reps and the plan says which.
- Progression is unchanged. Simulated over 24 weeks, 3–5 had at most 1.7% of sets under the range,
  against 0.7% for 5–8, and about one load in a hundred lifters came back down. Sizing the first heavy
  weight from the last block's sets, instead of one step up, changed nothing, so it was not built.

### 2027-01-02 — Plans to choose from are layouts, not lists of exercises

The number of days alone used to decide the week. There is now a choice of plans: Balanced, which is the
old behaviour unchanged, Bigger arms, and Legs and glutes. Each new one has its own four day templates,
and everything after the split is the same engine.

- Presets that only fill in the form were tried first and rejected. At four days and an hour, naming
  quads and glutes as priorities changes neither (16 and 6.5 sets), because the slots come from the
  templates. With its own layout the week has 19 and 14.5.
- Fixed plans written out by hand were rejected. They cannot follow the equipment, the clock, sore joints
  or lifts the user never wants, which is most of what the engine is for.
- A body-part week was rejected: it trains most muscles once, and every split here needs two exposures.
  That rule is our choice. Studies with equal sets find little difference in growth.
- A six-day week of chest with back and shoulders with arms was rejected for now. It gave no more chest,
  back or biceps sets than Balanced does at six days.

A plan's focus uses the priority mechanism for its targets, so the muscles it gives less to are not
reported as short of a balanced week's target. Naming more priorities on top is not offered, because two
is already the limit. What was learned about sets under one plan is dropped under another, since the
standard it was measured against is different.

More weekly sets growing more muscle is supported by evidence. The layouts and counts are product
choices. The plan is kept in the block's constraints and defaults to Balanced, so old blocks need nothing;
the migration only adds the two split names.

Accepted for now: the focused plans come in four days only. At 45 minutes side delts and abs can get
nothing, as in Balanced.

## Joint pain

### 2026-12-24 — Joint-pain swaps step down one level

A swap took the cheapest lift there was, so a bench press became a flye at 4×5–8. The squat was
worse for a different reason: a bodyweight squat and a hack squat cost the same, and slug order
broke the tie. A swap now takes the nearest cheaper level that has a lift trained in the slot's
reps, and breaks ties by loadable before bodyweight, curated before imported, then closest rep
range. Some anchors that used to become a flye now stay, with the advice to skip them.

Stepping one level means a second swap is possible, which a retried finish would have taken. The
swap now only touches an anchor the reporting session actually trained.

What it does not do is know which joint hurts. The feedback does not ask and the library has no
joint data, so with only a barbell and bodyweight a bench press still becomes a weighted dip.

### 2026-12-25 — Joint-pain swaps know which joint hurts

Real pain on the finish sheet now asks "Where?", and `Exercise` holds a load of 1 to 3 per joint for
the 147 lifts that can fill an anchor slot. A lift that asks little of the painful joint is left
alone, where every anchor on the day used to be swapped. Otherwise the lift that asks least of the
joint wins, provided it is no more tiring. If none asks less, the previous entry's fatigue step
applies, minus any lift that asks more of the joint, so a sore shoulder or elbow no longer turns a
barbell bench press into a dip.

The scores are judgement and claim only an order within one movement. Null means unscored and is
never treated as gentle: an unscored lift is not offered for a named joint, and an unscored anchor
falls back to fatigue alone. That also makes the release safe before the seed has been rerun.

Left out on purpose: accessories are still never swapped for pain, the report affects only that
day, and a rebuilt block does not remember it.

### 2026-12-26 — Joint-pain swaps ask which lift hurt, and reach accessories

This replaces the 2026-12-25 entry's "accessories are still never swapped for pain". Every
programmable lift now has joint scores, but scores alone cannot find the culprit: on the default
Upper A, five of six lifts ask at least a moderate amount of the elbow. So the finish sheet asks.

A named lift is swapped by the same rules as before, whatever its score, and the others stay.
"Not sure" keeps the old behaviour: anchors only, because swapping accessories on a guess would
change most of a day. Named lifts are stored in `PainfulLift`, beside the feedback and in its
transaction, so finishing again with other answers replaces them. The frozen program is untouched.

A swap can pair supersets differently and take longer, so pairs, minutes and the volume ledger are
worked out again. Nothing is cut to fit the clock: losing a second lift is no answer to one that hurt.

Accepted for now: the report still changes only the day it was made on, and a lift with nothing
gentler stays with the advice to skip it.

### 2026-12-26 — A lift that hurt is remembered for 26 weeks

A painful anchor used to be avoided for one block, inferred from its disappearance from the lineage.
That cannot work for accessories, because rotation replaces them too. Lifts the user names are now
read from `PainfulLift` for 26 weeks after the session, by new blocks, mid-block accessory swaps and
joint-pain swaps. The inference stays for anchors swapped on a "Not sure", for one block, since a
guess should not bar a lift for months.

The 26 weeks are a product choice, not a recovery time. The lift comes back sooner only when its
movement has nothing else, and an anchor with nothing gentler still carries over with the advice to
skip it. The engine notes name what is left out. There is no way to clear a lift early yet.

### 2026-12-28 — A lift that hurt can be cleared early

This replaces "there is no way to clear a lift early yet" in the entry of 2026-12-26. Settings lists
the lifts being avoided, and clearing one does what the end of the 26 weeks would have done.

A report is marked with `clearedAt`, not deleted, because it is still what happened: the block review
keeps it, and a weight that hurt the last time it was lifted is still not raised. Reporting the lift
again starts a new memory. Sending an old finish again does not, since a retry is not a new report.

An anchor swapped for pain is also inferred from the lineage, so clearing has to reach that too, or
the next block would go on avoiding it. It counts only when the lift was cleared after it was
replaced: a later "Not sure" swap is new pain.

Accepted for now: the running block does not change, and an anchor that took the cleared lift's place
keeps it in the next block, because anchors carry over. A lift swapped on a "Not sure" is not listed;
it is only avoided until the next block.

### 2026-12-28 — Pain the user cannot place holds every lift that could be the cause

Only a named lift was held after joint pain. On a "Not sure", anchors that load the joint were swapped
and everything that stayed, accessories included, could still go up in weight. Now each lift of that
session that loads the joint more than a little is held, in weight and reps, until it is trained once
without pain. If the joint is not known either, every lift of that session is held, and so is a lift
nobody has scored: not knowing never clears one.

Worked out when read, from the feedback and the session's own lifts, so nothing new is stored. A
`PainfulLift` row would have kept a guess out of plans for 26 weeks.

Lifts from other days are not held, even ones that load the same joint: they were not in the session
that hurt. A swapped-in lift is not held either; if it has history, it can go up from that.

## Logging and offline

### 2026-09-01 — The offline queue could lose a set

Every queue mutation is a read, a change and a write, and IndexedDB round trips are long
enough for two to interleave — two ticks a few milliseconds apart, which is the end of a
superset round. The second write erased the first, and a set the interface had already shown
as logged never reached the server. Mutations are now serialised through a promise chain, and
`queue.test.ts` fires a dozen concurrent enqueues plus an overlapping drain to prove it.

### 2026-12-24 — Undo did not work without signal

The review pass made undo delete the row from the server, but as a single request that nothing
retried. Offline it failed silently: the badge said "Saved", the set came back ticked on the next
reload, and finishing the session let it become a personal best. Deletions now go through the
offline queue, one entry per `clientId`, so an undo is retried like a set is.

Two neighbouring faults went with it. Clearing the queue by `clientId` discarded a correction made
while the first version was still sending, and would have discarded undos the same way; entries are
now compared whole. And a slot with any set on the server ignored its draft on reload, hiding a set
logged but not yet sent. `use-session-log.test.ts` runs the real hook through reloads against the
real database, with only the network faked.

### 2026-12-24 — "Saved" with storage blocked

With IndexedDB refused — private browsing, blocked site data, a full disk — the write-through
store swallowed the error and the drain only looked in the store. Every set was skipped, the empty
queue read as "Saved", and finishing closed the session with nothing in it. `queue.ts` now holds
whatever storage refuses in memory, so the drain sends it, and the badge says "Not saved · keep
this open" when a send fails with no copy on the phone. Such a set is still lost if the page is
closed before it sends; nothing on the device can prevent that.

### 2026-12-25 — Two devices on one session

A set from the other device used to land by remounting the session screen, which closed the rest
timer. The log now merges the server's rows into what is on screen. Rows changed since the refresh
was requested keep their local state, because the answer is older than they are.

An undo reaches the other device through the `Session` row, which `deleteSet` rewrites unchanged.
Realtime cannot filter deletions by session under RLS. Soft-deleting sets would also have worked,
but needs a migration and a filter on every query that reads `SetLog`.

### 2026-12-26 — Opening Ledger with no signal

Logging worked offline, but only while the page stayed open. A reload, a new tab or a tap on the
Today tab replaced it with the browser's error page until signal came back. Today and the open
session are now kept on the phone and served by a small service worker: see `lib/offline/copies.ts`.

A kept session page lists the sets the server had when it was saved, usually none. The hook read
every other tick as undone on another device and cleared it, so on a copy what the phone last showed
wins until the server answers.

Considered and not used: Serwist, which adds packages and a build step for about 20 files; and Next's
`experimental.useOffline`, which does not cover reloads and holds a failed server action open instead
of letting it fail, which the sync badge and the finish button rely on.

Accepted for now: starting a session offline is not possible, because the server creates it and
enforces one at a time. Safari on an iPhone has not been tested.

### 2026-12-28 — Finishing a workout with no signal

The finish button refused until every set had reached the server, so a workout done in a basement
could not be closed until the user was back upstairs with the page still open. The answers and the
finish time are now kept on the phone, beside the set queue, and whichever screen is open when
signal returns sends the sets and then the finish: see `lib/session/send.ts`.

The server still works out next week and any joint-pain swap; nothing is decided on the phone. A
finish can therefore arrive twice, when a reply is lost, and gives the same result: adjustments are
replaced, and lifts already swapped are left out. The end time is the phone's, held between the
start and now in case its clock is wrong.

Today cannot show the next workout until the finish is sent, because its sets depend on it.

Accepted for now: a web app cannot send in the background on an iPhone, so Ledger has to be opened
with signal. Where the phone refuses to store data, finishing still needs signal and says so.

### 2026-12-28 — Starting a workout with no signal

This replaces what the offline entry of 2026-12-26 accepted. While there is signal, Today settles the
id its next workout will have and saves that workout's page under it. `/session/[id]?day=…&week=…`
shows the plan when no such session exists yet, so it is one page at one address before and after the
start: when the session arrives it is updated in place, with the rest timer still running.

A start waits on the phone like a finish does, and is sent before the sets. The id makes sending it
twice harmless. The rule of one session in progress is still the database's: if another device has a
workout open, this one stays on the phone until it is finished, and is then created COMPLETED, which
never needs the open place. Both are kept, even for the same day, because both happened.

One workout is kept ahead, not several. The next one's loads and sets depend on how this one goes,
and the server works those out, so later ones would be guesses.

Considered and not used: a temporary id swapped for the server's, which would rename every queued
set, draft and saved page in the middle of a workout.

Accepted for now: after a workout finished with no signal, Ledger has to be opened with signal once
before the next can start. Each visit to Today also asks the server for one more page.

### 2026-12-27 — The phone says when rest ends

The timer only changed colour, so a phone on the bench went dark before a long rest was over. It now
beeps, vibrates and holds the screen on while resting, all in the browser and all optional.

The beep is not declared as media playback. That would get past an iPhone's silent switch, but it
risks stopping the user's music on every rest, so a silenced iPhone shows the end of rest and does
not sound it. iPhone browsers cannot vibrate either.

`+30s` tapped after rest is up now counts from the tap. It used to be added to the original rest, so
tapped more than thirty seconds late it did nothing.

### 2026-12-27 — A locked phone is told by notification

A web page stops when the phone locks, and browsers have no local scheduled notification, so the
server sends a push. The page asks for it when rest starts and cancels it three seconds before the
end if Ledger is on screen. Asking only when the page is hidden would send less, but a phone being
locked may not get the request out, and that is the case this exists for.

Nothing is stored. The browser keeps its own subscription and hands over the address with each
rest; the server holds one waiting rest per user in memory. A table would have needed a migration,
clean-up of dead subscriptions and handling at sign-out, to survive a restart during a rest.

The cost is that it needs one long-running server, so it is off on Vercel. `web-push` signs the
requests. The address comes from the client, so only the browser makers' push hosts are accepted.

## Product and interface

### 2026-09-01 — Framer Motion earns one animation

It is used for the pulse on a set's tick — the one
piece of feedback in the app that is not decoration. It is imported only by the session route,
so code splitting keeps it off every other page. If it were not specified, a CSS keyframe would
have done the same job for nothing.

### 2027-01-02 — A lift closes on a second tap, and lists glide

The open lift could only be closed by opening another. Its name is now a button in both states, with an
arrow, and closing leaves every lift closed until one is opened or a set moves on. Only the name closes
it: a stray thumb between the buttons must not.

**The page takes its final layout at once, and the movement is drawn afterwards.** `useGlide` measures
the list before a tap changes it and after, then slides each piece from where it was, in 300 ms. The
scroll to the open lift is part of the same movement. So the next set can be logged before anything has
settled, and the log buttons are never scrolled to a height that is still changing. With reduced motion
nothing moves.

Rejected:

- Animating heights. Everything below is laid out again on each frame, and the place to scroll to is not
  known until the end.
- View transitions. The browser takes no taps while one runs, which is the moment the next set is logged.
- Framer Motion's layout animations. The scroll has to be part of the movement, and keeping the closing
  lift mounted would put two sets of log buttons on the page. A closing lift is a copy that cannot be
  reached.

**The tick's pulse now shows.** It was on an element with `display: contents`, which has no box to scale,
so it had never been visible. It is on the tick alone, for a set logged just now.

Everything that folds with `<details>`, such as the days of the week, already closed on a second tap. It
now unfolds too, in CSS. A browser without `interpolate-size` still snaps the height and fades the content.

### 2026-09-01 — The first palette failed WCAG AA

`--faint` at `#544B42` is 2.2:1 against the background, and `--dim` and `--warn` fall just under
4.5:1 on `--raise`. All three are 10–11px text, so no large-text exemption applies, and the app
is read in a gym under bad lighting. Raised to `#948978`, `#ADA194` and `#E06A45`; worst-case
ratios on `--raise` are now 4.69, 6.37 and 4.85. `e2e/accessibility.spec.ts` fails if this
regresses.

### 2026-12-28 — A lift can be swapped for one day

A taken machine used to mean skipping the lift or logging the wrong one. Each slot now offers up to
six lifts for the same muscle and movement, from the rule joint-pain swaps already use: see
`alternativesFor`. The frozen plan and next week are untouched.

There is no swap table and no migration. A set already records both its slot and its exercise, so a
swap is a set whose exercise is not its slot's; a table would say the same thing twice and be one
more thing to sync. Until the first set is ticked, the pick lives in the draft on the phone, so a
second device does not see it before then. The alternatives are loaded with the page, history and
guides included, so swapping needs no signal.

Two readings of the log assumed that every set was the planned lift. The sets a session asked for
are now counted for the stand-in too, or one good set would have raised its weight. And joint pain
can name the stand-in, which is recorded for the usual 26 weeks but has nothing in the plan to
change. If the user is not sure what hurt, a planned lift replaced for the day is not blamed.

Accepted for now: a stand-in can be named as painful only once a set of it is logged, and the
session's estimated time does not change.

### 2027-01-02 — A lift can be swapped for the rest of the plan

The only lasting way to change a lift was to never want it again, and then Ledger picked the new one.
Now the user picks it: on the lift's own page, or by keeping one they swapped to for the day. It is
offered after the one-day swap and not as a choice before it, because a taken machine is the common
case and that stays one tap.

It writes a new version of the plan, like every other change, and on every day that has the lift, or
its progress would be split. The open workout keeps the version it began with.

**The version says which lift the user replaced.** A main lift that leaves a block is otherwise taken
for one that hurt and kept out of the next block, which would be wrong here and would also stop it
being swapped back. It is in the stored report, `swappedOut`, so there is no migration.

Joint pain still comes first. A lift kept during a workout and then named as painful in the same one is
replaced by a gentler one, and lifts that hurt are not offered.

### 2026-12-28 — Each block explains what changed

The facts behind "what changed and why" were all stored and shown nowhere together. The block review
derives them: swaps by comparing each frozen version of a block with the one before it, with the
note frozen beside it as the reason; set changes from `VolumeAdjustment`, counted as what they
really added after the caps and the deload; progress from the log. See `lib/insights/block-review.ts`.

Saving a summary at the end of a block was considered and not used. It would be a second copy of the
truth, and would go stale when a set logged offline arrived late.

Accepted for now: a version with no readable report has no reason, and the page says that rather
than guess; and a change to a block renames it, so the numbers in the block list can skip.

### 2026-12-31 — One thing at a time

Tanvir tried Ledger on a phone and found it hard to use, with too many things scattered. A signed-in
walk through a week of workouts agreed: Start was below the fold, a workout was twenty rows of small
fields over three screens, and the plan came with its whole reasoning in front of it.

**The workout opens one lift, and one set of it.** The numbers to attempt are on screen, so following
them is one tap on one large button. `nextSlot` decides what opens after that: a pair takes turns, a
lift is finished before the next one starts, and one passed over because the rack was busy comes back
at the end. Any lift can still be opened by tapping it.

Consequences worth knowing:

- A done set is changed by tapping it, which takes it back off the server and opens it again. The old
  grid let a ticked set be typed over, and that edit was never sent.
- `restAfter` gives a pair its short change-over and then the full rest. Both halves used to get the
  short one, although the time estimate and `supersets.ts` always described a full rest per round.
- The first coaching cue is no longer above the sets. It is in the guide, one tap away.

**The adjustment shows by itself after the last answer,** so finishing is four taps and Save instead of
two buttons in a row. It is still shown before it is applied.

**Three tabs: Today, Plan, Progress.** The library is reference, so it moved to the account menu, and
lifts on Today link to their guide. The routes did not change. The plan's reasoning is all still there,
under "Why this plan". Building a plan now ends on Today, where it is used.

**Today says "Done for today"** once a workout is finished, instead of offering the next one as if it
were due. The phone decides what today is, because the server does not know its time zone and Today is
also opened from a saved copy.

**Plain words on screen:** main and smaller lifts, reps left, easy week. The code keeps anchor,
accessory, RIR and deload, which are precise and used throughout. Plans saved before this keep the
sentences they were saved with.

Shifting a missed week needed no button, since carrying on is what already happens, so the banner lost
the two that did nothing new.

### 2026-12-31 — Undoing things: cancel, correct, delete, start over

A workout opened by mistake could only be finished, which counted it as done. A wrong weight could
not be corrected once the workout was saved, and it steers the next suggestion. Nothing cleared test
data.

**Cancelling and deleting leave the `Session` row behind, empty and ABANDONED.** The phone names
sessions and may still be holding a start, a set or a finish for one. With the row gone, a start sent
late would create the workout again. Nothing reads an ABANDONED row as training. A phone reuses its
id for a planned day, so a start later than the cancellation is a new workout and replaces the row.

**The server can now answer "gone"** to a start or a set: the workout was removed, or its plan was.
The phone stops sending it. Before, it would have retried every eight seconds for ever, with Today
stuck on "Workout finished".

**Deleting a finished workout** also deletes the set changes it caused, unless the workout they were
for is done: by then they explain what that one asked for. If the block has gone past it, its day is
recorded as dropped, because the schedule offers the first unfinished day and would go back weeks.
A plan rebuilt around a painful lift stays, since plans are frozen.

**Start over deletes the user's programs,** and everything else hangs off them. The account, its
settings and imported history stay.

Correcting and deleting need signal. Cancelling with no signal works only for a workout the server
has not heard of; any other would come back.

### 2026-12-31 — What the user says about a lift, and the password

**`LiftPreference` holds one user's note on a lift and whether they never want it.** It is about the
person and not a plan, so it outlives every program and starting over. A lift that hurts stays a
`PainfulLift`, which expires; this does not.

**"Never give me this lift" also changes the plan the user is on.** The closest lift for the same
muscle and movement takes its sets, in a new version of the block, as a joint-pain swap does. With
nothing left that fits their equipment, the sets come off and the plan says so.

- `getActiveProgram` returns the lifts to leave out as they are now, not from the block's snapshot,
  because every reader uses them for the next choice.
- A main lift missing from a later version used to mean joint pain. Now a lift any version was told
  to leave out does not count, or allowing it again would have reported a pain nobody had.

**Notes are kept on the phone first,** like sets, because they are typed standing at a machine.

**Changing the password asks for the current one and signs out other devices.** A forgotten one is
still set with `deploy/ledger.sh password`, and the sign-in page now says so: a self-hosted Ledger
sends no mail, so a reset link would never arrive.

### 2026-12-31 — More than the plan asks for: extra sets and extra lifts

**An extra set** goes on the planned slot, with the next set number. Progression judges only the sets
that were asked for, in order. Otherwise a tired or lighter set at the end would hold back weight the
asked-for ones had earned, and doing more would slow the user down. A set on top cannot make up for
one that fell short either.

**An extra lift** has no slot: `SetLog.programSlotId` is null, which the schema always allowed for.
The plan stays as it was generated, and the lift is not offered again next week. It counts for volume,
records and its own history like any other, and is judged as if three sets had been asked for.

- The list of lifts comes with the session page, so one can be added with no signal. Its history and
  guide are fetched when there is some.
- The server learns of an added lift from its sets. Until one is logged only the phone knows, in
  `ledger:extras:<session>`. One added by mistake can be removed until then.
- Lifts that hurt lately and ones the user never wants are not in the list.

### 2026-12-31 — Body weight, counted in pull-ups and dips

`BodyMetric` was in the schema from the start and nothing used it. It can now be logged on Progress,
one entry a day.

**It counts in the strength line of pull-ups and dips, and nowhere else.** Going from 10 kg to 15 kg
added is not half as strong again for someone who weighs 80. Each workout uses the latest entry up to
that day, or the first one there is for workouts before it. Without any, the line shows the added
weight alone and says so.

- Records and the next weight still go by the added weight, which is what the user puts on the belt.
- Losing body weight lowers the line, because less was lifted. It measures total load, not strength
  for one's size.
- The lifts are a short list. Push-ups and leg raises also use body weight, but only a part of it.
- Entries are in the user's unit and are not converted when it changes, like every logged weight.

### 2027-01-01 — Saying how many reps were left is what logs a set

The reps-left answer came pre-filled with the week's target, so a tap on Done stored an effort nobody
had given. The target falls every week, so the same 40 × 8 for three weeks was saved as 3, 2 and 1
left, and Progress reported a steady lift as going backwards.

**Six buttons, 0 to 5+, replace Done.** Following the plan is still one tap, and every stored answer is
the lifter's. Nothing is highlighted, because a marked target is an answer waiting to be agreed with.
A wrong tap is fixed like any other set, by tapping the set, which then shows the answer it had.

Rejected:

- Keeping Done and storing "unknown". `SetLog.rir` would become nullable, and estimated strength,
  records, trends and the next weight would each need a rule for sets with no effort.
- Asking first and then enabling Done. Two taps for every set of every workout.

Sets logged before this keep their stored answer. Nothing says which ones were given.

**The log buttons stay above the rest bar.** The bar covers the bottom of the screen and the card grows
with each set done, so late in a lift the button was underneath it. After every set the screen scrolls
the lift to the top, or its buttons to just above the bar when a short phone cannot fit both.

**Finishing no longer calls a workout "clean".** That text came from the four answers alone, which say
nothing about reps. The sheet now names the lifts that came in under their range, and does not suggest
adding weight after them. Reps still do not change the number of sets.

### 2027-01-02 — Rest follows how hard the set was

Every rest was fixed by the kind of lift, so an easy set and one to failure got the same. Reps left is
already the tap that logs a set, so the rest now follows from it, in `src/lib/training/rest.ts`. The
timer says why when it is not the planned rest.

| Reps left                 | Main lift | Secondary | Small lift |
| ------------------------- | --------- | --------- | ---------- |
| 4 or more                 | 2:30      | 1:45      | 1:00       |
| 2 or 3                    | 3:00      | 2:00      | 1:15       |
| 1                         | 3:30      | 2:15      | 1:30       |
| 0, or under the rep range | 4:00      | 2:45      | 1:45       |

- Evidence: fatigue climbs as sets near failure. After six sets of bench press, bar speed was down 25%
  at failure, 13% with 1 rep left and 8% with 3
  ([Refalo 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9908800)). More than a minute of rest may help
  growth a little ([Singer 2024](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full)),
  hence the floor.
- Product choices: the sizes, the steps and rounding to 15 seconds. No study found tested setting rest
  from reps left.

**Weight has no rule of its own.** At 50% and 80% of maximum, reps fell off alike for a given rest
([Willardson 2006](https://lida.sport-iat.de/ta/Record/4012545?lng=en)). Very heavy big lifts do need
longer, and the plan already gives its 5 to 8 rep lifts the most. A weight that is heavy today shows as
fewer reps left, so a second rule would count it twice.

**Hard weeks run long.** Simulated on 20 workouts per session length, a week at 1 rep left takes 4 to 5
minutes more than planned, and one at 0 takes 9 to 12. Planning fewer lifts to make room was rejected: it
takes work from all six weeks to fix two. "Short on time?" counts the longer rests.

The rest is worked out on the phone and not stored, so the plan stays frozen and it works with no signal.
Change-overs inside a superset stay at 45 seconds, because shortening those rests is what it is for.
Reps hold up better after a longer rest, so the first weeks with this can flatter progress slightly.

### 2027-01-02 — The open lift lists its sets, and rest is kept

Only the next set was on screen, with done ones as small chips, so how many were left and how today
compared with last time had to be worked out. The open lift now lists every set with last time beside
it. The model was STNDRD, which shows a lift as one table with its rest timer in it.

**Only the next set can be typed into, and reps left still logs it.** STNDRD has fields and a tick on
every row. That was Ledger's first grid: twenty rows of small fields, and an effort nobody had given.

**A weight the lifter changes stays for the sets after it.** Each set used to go back to the suggested
weight, so the same change was made again on every set. This repeats what was done and is not
progression: a set under the range still brings the weight down, and the next workout is worked out as
before. Where last time changed weight from set to set, that is followed until the lifter changes one.

**Rest survives leaving the page.** It lived in the screen's memory, so a look at Today or a reload lost
it. Its start and length are now kept in `localStorage`, for the latest rest only. It stays pinned at the
bottom and not between the sets, because the next set is often of another lift.

Time moves by 15 seconds either way, where there was only +30. The bar names the next set with its
weight, since the rest is when that gets loaded.

Accepted for now: with three sets done on a short phone, the lift's name scrolls off to keep the log
buttons in reach. The rest bar still names it.

### 2027-01-01 — A lift's history, during the workout

The open lift showed last time's set and nothing before it. Checking how a lift had been going meant
leaving the workout for Progress, which needs signal. A History button now opens the last ten
workouts with that lift over the workout, newest first, with the best set above them.

It is loaded with the page, for stand-ins too, as the guides are: the question comes up in a gym,
where signal is worst. Fetching it on tap was rejected for that reason. A lift added with no signal
says its history is not loaded, because "none" might not be true.

Imported workouts are in the list, since they are what the user lifted. Easy weeks are marked, or the
drop would look like lost strength. Reps left is not shown: weight and reps are what the eye compares
between workouts, and it would double the numbers on a small screen.

Accepted for now: a workout finished with no signal is missing until it has been sent, as it is from
"Last time".

### 2027-01-01 — A workout can be shortened for the day

Somebody with 30 minutes had to guess what to skip. "Short on time?" in the workout now asks how long
there is, and `shortenDay` fits what is left of it into that.

**Sets go before lifts.** Dropping whole lifts, as `trimToTimeBudget` does, was tried first on 26
generated workouts. At 30 minutes it left one lift on every day with two main ones, because a main
lift with its rests and the warm-up takes 20. Cutting to two sets each kept three or four.

- Evidence: a review found younger people keep strength and size for months on as little as one set per
  exercise, if the weight stays up; older people may need two or three
  ([Spiering 2021](https://pubmed.ncbi.nlm.nih.gov/33629972/)).
- Product choices: two sets as the floor, the three times on offer, and the order of cuts.
- Shorter rests were rejected. They make the same weight harder, so it stops comparing with last week.

**Nothing is sent and there is no migration.** The draft on the phone already held sets added to a lift.
A shortened one holds a negative number, and a set left out is simply one not logged. Progression
already asks for the whole prescription before it adds weight, so a short day cannot earn an increase.

**A workout with planned sets left out never adds sets.** Answering "Easy" after half a workout used to
add sets to every muscle of the day, trained or not. Sets are now cut only from the muscles trained, and
added only after a whole workout. This covers every unfinished workout, shortened or not, and
`learnCarriedSets` already ignored "easy" from one.

Accepted for now: a second device shows the whole workout, as it does with a swap. The block review
counts the sets left out as not done, without saying why. "Too much" after a short day still counts
against a muscle that was left out when the next block is built.

### 2027-01-02 — The workout says how long it has run, in minutes

A lifter on a lunch break wants to know how much time is gone. Minutes are enough for that. A clock
with seconds was rejected, because it would sit on the same screen as the rest countdown and look like
it. The start comes from the phone until the server has the workout, so it works with no signal. After
five hours nothing is shown: the workout was left open, and the number would say nothing.

Today also names the equipment the workout needs, once per kind and without body weight.

### 2027-01-02 — A forgotten workout can be logged for the day it was done

A workout done without the phone could only be logged as if it were today, which put the wrong date on
it and counted the real day as missed. Today now has "Did this on another day? Log it". It opens the
same workout with an earlier start, so progression, records and the schedule need no second path.

**Only the next workout in the plan, and only days after the last one.** Every weight is worked out from
the workouts in order, and the sets' own times are when they were entered. Letting one in behind a later
one would change what that one was based on. Up to a week back, not before the plan was built.

**It is saved at noon with no length,** because asking for times nobody remembers gives made-up numbers.
Opening it is not catching up: it records a workout that happened and adds none. The rest timer is off.

### 2027-01-02 — A finished workout says what it came to

Saving a workout led straight back to Today with nothing to show for it. "Done for today" now has the
minutes, sets, reps and weight lifted, and the lifts that went better than last time. The past workout
has the same.

**It is on Today and not on a screen of its own.** A summary screen would be one more thing to close
after every workout, and it would be gone once closed. A workout finished with no signal shows it once
the server has it, because the comparison needs the training before it.

**Last time leaves out the easy week,** or the first workout after every one would look like progress.
A set counts as better only when its weight or reps went up. More reps left at the same numbers is
progress too, but would read as "60 kg × 8, was 60 kg × 8". Nothing is said about lifts that went down:
one worse day is usually noise, and the trend on Progress is there for the rest.

### 2027-01-01 — Training days say when, not which

The user picked how many days a week and never which ones, so Today could not tell a rest day from a
training day, and someone who trains Monday to Wednesday would be told every Monday that they had
missed a workout.

**Days are a schedule beside the plan.** Workouts stay in order, as they were, and the chosen weekdays
only say when the next one is due. Tying each workout to a weekday was offered and not chosen: a missed
Wednesday would drop the same muscles each time, and carrying on costs nothing today.

- They live in `User.trainingDays`, not in the frozen program, so moving one does not end the block.
  A different number of days is a different split and still takes a new plan.
- It is as many days as the plan has, or none. None works as it did before.
- A rest day never blocks a workout. Start is still there, only quieter.
- A chosen day counts as missed once it is two days past, and a workout done the day before covers it.
  The phone works it out, because the server does not know its time zone.
- With two or three days the form mentions days that touch, since each workout is then full body. It is
  advice about recovery and not a rule.

Accepted for now: moving the days in the middle of a gap can count a new day that had already gone by.

### 2027-01-01 — Supersets have a name and a switch

Ledger has always joined smaller lifts that do not tire each other, but the screens said "paired". The
person this was built for asked why the app had no supersets. Today, the plan and the workout now say
"superset", and the plan form can turn them off.

**What they are for is time.** A review of 19 studies found similar strength and size in about 37% less
time, with a higher sense of effort; only three of the studies measured long-term results
([2025 review](https://pmc.ncbi.nlm.nih.gov/articles/PMC12011898/)). So the form says what turning them
off costs. On plans from the real library for experienced lifters, averaged over 2 to 6 days a week, it
is two lifts a week at 60 minutes (24.2 to 22.2), 1.6 at 45, and none at 90.

**`pairSupersets` takes the choice as a required argument.** It runs after a plan is built, after the
smaller lifts rotate, after a lift is taken out and after a pain swap. An optional argument would let
any of those quietly bring supersets back.

**"One at a time today"** is for a gym where two stations cannot be held. It changes the order and the
rests and nothing that is logged, so it stays in the phone's draft like a shortened day. A second device
shows the superset.

Rejected: combined sets, two lifts in a row for the same muscle. The same review found clearly less work
gets done that way.

### 2027-01-02 — Lifts done together are one series

A green line beside two rows, with its meaning at the bottom of the page, was hard to understand. Lifts
done together now sit in one frame that says what they are and how to do them, and every lift has its
place in the workout: A for one by itself, C1 and C2 for a superset. That is how training plans are
usually written. `groupSeries` decides it for Today, the week and the workout, for two lifts or three.

**The frame follows the plan, not the day's choice.** With "One at a time today" the lifts stay where they
are and only lose the name. Ungrouping them would give every later lift a new letter mid-workout.

**The open superset is scrolled as one piece** when it fits the screen, so it stays still while the
lifts take turns. Otherwise the open lift goes to the top, as before.

Rejected: a heading over every lift, as some apps have, because a lift by itself needs no explaining.
Past workouts are not grouped either: whether the lifts were done in turn that day is not recorded, so
a frame there could be wrong.

### 2027-01-02 — Trisets are a choice, and save little here

The plan form can turn on trisets: three smaller lifts for different muscles, one set of each in turn.

**What the evidence says.** With the same work, a session of 42 minutes took 24 as supersets and 18 as
trisets, and effort rose from 4.4 to 6.8 to 7.6 out of 10, in 14 trained men
([2017 study](https://pmc.ncbi.nlm.nih.gov/articles/PMC5556132/)). Three lifts in a row for one muscle
did 19% less work ([2022 study](https://pmc.ncbi.nlm.nih.gov/articles/PMC9022705)). Both measured single
sessions. We found no long-term triset study, so the form does not claim more muscle.

**Off by default, because the saving is not there on top of supersets.** On 20 workouts from the real
library, trisets fit in 4 at 60 minutes, 6 at 90 and none at 45. They added no lift, lost none, and
saved under half a minute a workout. A third lift saves one 75 second rest and costs a 45 second change
of station.

Only isolation lifts, not for beginners, and one barbell, machine or cable at most are product choices:
effort climbs with each lift, and nobody can hold three stations in a busy gym. Without that last rule 8
workouts of 20 at 60 minutes would have one.

Rejected: three lifts for one muscle, for the work it loses. Rejected: a shorter rest after a round,
which would save real time, but no study we found tested it.

### 2027-01-01 — Drop sets are an extra, and never counted

The plan form can turn on drop sets: up to two smaller lifts a day end with a lighter set and no rest.

**What the evidence says.** Drop sets build about as much muscle as normal sets in less time, and have
not been shown to build more ([2023 review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10390395/)). So they
are off by default and the form says so. Two a day, weeks 3 to 5, a quarter less weight, and only lifts
that are quick to change are product choices.

**On top of the normal sets, not in place of them.** Replacing sets was simulated on plans from the real
library and gained no lift, because supersets already save that time. They are placed before an
experienced lifter's extra sets, which would take all the spare time: 16 of 20 workouts at 60 minutes
then have room, and 6 of 20 at 45.

**Not counted anywhere.** A drop follows a hard set, so it says nothing about strength. Counted, it would
read as a missed set and lower the next weight. `SetLog` and `ImportedSet` mark it, and every query that
judges training leaves it out. A drop set imported from Hevy before this is still stored as a normal set;
importing the file again corrects it.

**On the phone a drop is a slot of its own** (`drop-slots.ts`), which gives it the same saving, undo and
second device as a set, and keeps it out of everything that counts a slot's sets. The server never sees
that id. The reps are asked and the effort is not, because going until no good rep is left is what a drop
set is.

A lift that hurt last time gets none, and neither does a shortened workout.

**There is no rest to read or fetch a weight in**, so the lighter weight is named during the last set, and
at the drop the card shows only that weight and the reps. The reps buttons are outlined because a normal
set asks for reps left, with filled ones, in the same place. A second drop is still chosen before the
first is logged: asking afterwards would cost everybody a tap.

### 2027-01-01 — A guest demo is a second installation

A demo needs a way in without an account. It runs as its own copy, with its own database, and
`GUEST_DEMO` turns its sign-in page into one button. A guest button on a real installation was
rejected: guests would sit in the same database and backups as real training.

Each visitor gets an account of their own, deleted after a day when the next guest arrives. One
shared account was rejected, because a visitor would find whatever the last one changed, and only one
workout can be open at a time. Supabase's anonymous sign-in was rejected too: it has no email, which
every account here needs, and it is refused while sign-ups are closed.

The sample training is made by replaying nine weeks through the code real workouts use, rather than
loading a saved file. It cannot show something Ledger would not do, and it cannot fall behind the
schema. `finishWorkout` was split from its server action so that both call it. The lifter's strength
is invented (`src/lib/demo/lifter.ts`) and is not evidence about training.

Accepted for now: nothing limits how many guests can be made, so the demo is for one machine until
that exists. Guests cannot see the admin panel.

### 2027-01-02 — A stall is judged against the effort the plan asked for

The Progress page called a lift stalled when its estimated max was flat and the reps left had fallen by
one or more. Every block asks for fewer reps left each week, so a lift that kept its weight and did as
it was told was flagged. Effort now counts only as far as it goes past what that week asked for.

The threshold stays at one rep and the window at four sessions. Both are product choices, not evidence.
Raising the threshold instead was rejected: a block falls by more than two reps, so it would have to be
high enough to miss real cases.

The warning also said to swap the lift when the next block starts, but a rebuild keeps the main lifts.
It now says so, and names the control that does replace one. Having Ledger offer the swap itself was
left out for now.

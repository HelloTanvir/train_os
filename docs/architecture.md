# Architecture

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
    demo/         guest accounts and their sample training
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
in the browser for a live preview, and what makes most of the tests fast enough to run on
every save.

## Rules enforced by the database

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

## Logging a set

This is the interaction the app exists for: performed standing up, one-handed, hundreds of
times a week, frequently with no signal at all. The ordering is the feature.

1. React state updates.
2. IndexedDB takes the set and the whole draft grid.
3. The rest timer starts, for as long as that set's effort asks.
4. _Then_ the network is attempted, and its failure is a small line of text rather than a
   blocked interface.

The tap that logs a set is the answer to how many reps were left, which has no default.
An empty weight or reps falls back to last session's numbers, so repeating what you did is one tap and
nothing typed. On a new lift they fall back to what the set before suggests, and a tick with no weight is refused. A `clientId` generated on the device makes replaying the queue idempotent —
the database refuses the duplicate, so the client never has to remember what it already sent.
Undo goes through the same queue: the latest intention for each `clientId` replaces the one
before it, and an undo made with no signal is retried until the server has it.
Where the browser refuses IndexedDB the queue is held in memory instead, so sets still reach the
server, and the badge says "Not saved" rather than "Saved on this phone" while they have not.

Above the grid, heavy lifts list their warm-up sets and barbell lifts the plates for each side.
Both follow the weight on screen and neither is logged. The logged weight includes the bar; which
bar a lift uses is remembered on the phone. The dumbbells and plates the gym has are on the server
and come with the page.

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

## Blocking an account

The proxy (`src/proxy.ts`) runs on the Node.js runtime because it reads whether an account is
blocked. A claim baked into the JWT would keep working for the life of an already-issued access
token, so a block would not take effect until the user's next refresh — which is not what
"blocked" means to the person doing the blocking.

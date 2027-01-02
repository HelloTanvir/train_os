# The program engine

`lib/program` builds a block in stages, and the order is not rearrangeable — the split decides
the days, the days decide the slots, the cap moves volume between days, the clock removes what
still does not fit, and only then can the ledger say what the user actually ended up with.

**Plan.** The user picks a named plan. A plan is a layout of the week, never a list of exercises, so the
lifts still follow the equipment, the time, sore joints and lifts to avoid. Balanced comes in two to six
days. Bigger arms and Legs and glutes are four-day weeks with a focus: their muscles get a priority's
target, the rest a lower one, and no other priority can be named. Main lift strength is a four-day week
that opens each day with the squat, bench press, deadlift or overhead press for 3 to 5 reps. Somebody in their first six months
gets Balanced. At an hour in a full gym every muscle in every plan reaches its weekly minimum; in less
time, without supersets or with less equipment some do not, and the plan says which. See `src/lib/program/plans.ts`.

**Split.** In the Balanced plan, two and three days are full body, four is upper/lower, five adds a third upper exposure, six
is push/pull/legs twice. Every split must give every trained muscle at least two exposures a
week or it is not a candidate; that is checked against the untrimmed templates, because it is a
property of the split rather than of the final plan.

**Budget.** Each muscle has a floor, a target and a ceiling. Naming a priority muscle adds five
sets to it and takes two from everything else, floored at each muscle's minimum. That trade is
the whole mechanism — a user who believes priority is free will keep adding priorities until nothing
recovers. After the clock has cut, accessory sets move to the priority from muscles that can spare
them, one for one, and the program page states how many really moved.

**Experience.** How long the user has lifted changes how much work the block holds. Under six months:
three sets on compounds and two on isolation, weekly targets three sets lower, and no week closer
than 2 RIR. Eleven lifts most new lifters cannot do for a set, such as pull-ups, dips and Nordic
curls, are then chosen only when the equipment allows nothing else for that movement. Over two years: extra accessory sets, up to four a week
past target, added only where the session still has time. The middle answer is the standard plan.

**Composition.** Slots are movement patterns, not exercises. Compounds first, always: whatever
sits at the front of a session accrues the most strength progress, and leading with isolation
drops the load on the compound that follows it for nothing. Anchors are 4×5–8 at 180s,
secondaries 3×8–12 at 120s, isolation 3×12–15 at 75s. In Main lift strength anchors are 4×3–5.

**Rest.** Those rests are for a set with 2 or 3 reps left. During the workout each one follows the set
before it: a third longer after 0 left, a rep count under the range or a drop set, a sixth longer after
1 left, a sixth shorter after 4 or more, and never under a minute. Weight has no rule of its own. The
plan is not changed and its length is worked out with the planned rests, so weeks 4 and 5 run over it.

An anchor has to be a lift that is trained in those reps and, where there is one, that trains the
pattern's target muscle, so a hinge day leads with a Romanian deadlift. Where the equipment offers
nothing that fits, as with a bodyweight-only hinge, the anchor keeps its own usual reps instead. Few lifts
are trained for 3 to 5, so a lift that replaces a heavy anchor, for a day, for pain or for good, is
done for 5 to 8.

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
The user can turn supersets off, which usually means fewer lifts in the same time.

**Trisets.** Off unless asked for, and never offered to somebody in their first months. Three
consecutive isolation slots are done in turn when every two of them could be a superset and at most one
needs a barbell, machine or cable. They are placed before supersets, which join what is left. The full
rest still follows every round.

**Drop sets.** Off unless asked for, and never offered to somebody in their first months. Up to two
smaller lifts a day end with a lighter set straight after the last one, in weeks 3 to 5 only. They need a
dumbbell, cable or machine, go on top of the normal sets, and are planned only where the day has 70
seconds to spare. They are saved and shown, and left out of progression, records, trends and weekly sets.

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

**The gym's own weights.** Once the user lists their dumbbells and plate sizes, every suggested weight
comes from that list. The load then goes up only to a weight the weakest set says allows the bottom of
the range; until there is one, the reps go past the top of it.

**Starting weights.** Nothing suggests a weight for a lift with no history: a figure converted from
another lift or from body weight would still need a set to correct it. The first set does that. Each
set logged sizes the next, staying put when it landed in the range and otherwise moving to a weight
that fits the bottom of it, rounded down. The next session opens on the weight that one ended on.
It all runs on the phone, so it works with no signal.

**A missed set.** On a lift with a history, a set under the range sizes the next one the same way, but it
only ever comes down. Pull-ups and dips with added weight are left alone.

**Autoregulation.** Four taps after a session become a set-count change for the muscles trained
that day, clamped to ±2. A workout with planned sets left out never adds any, because half a workout
can feel easy for being half of one. Joint pain _overrides_ rather than outweighs: volume holds, and real pain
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
session length, and real joint pain or two weeks away stops any increase. See `src/lib/program/carry.ts`.

**Swapping a lift for the day.** When a machine is taken, a slot offers up to six lifts for the same
muscle and movement, on the user's equipment, leaving out ones that hurt. The rest of the slot is
then logged as that lift, with its own last numbers. The plan does not change and the planned lift
is back next week. It needs no signal.

**Short on time today.** A workout can be fitted into 20, 30 or 40 minutes, counted from now. Sets come
off first, from the longest lift, down to two each. Then lifts are left out, smaller ones first and the
first main lift never. Weights, reps, rests and pairs stay, so what is done still compares with last
week. The plan does not change, and nothing asks for the missing sets later. It needs no signal. See
`src/lib/program/short-day.ts`.

**The block review.** Every block has a page that says what was planned, what was done, and what
changed and why. It is worked out from the frozen programs, the set changes and the log each time
it is opened, so nothing is stored for it. Sets are compared with what each session asked for after
set changes and the deload, and the next weight comes from the same `progressExercise` the session
screen uses. It reports what happened and which rule acted, and never claims that a change caused a
result. It also says what your effort answers would
change in the next block.

**Training days.** The user can name the weekdays they train on, or none. They say when the next
workout is due, never which one it is: workouts are always done in order. They are kept on the user,
so moving one needs no new plan. With days chosen, a missed workout is a chosen day that went by,
allowing for a day early or late; without, it is worked out from the number of days a week.

**Missed sessions.** One is noise, and the banner says so. Three in a row offers to drop what is
left of a week already under way; a week not yet started is left whole. After more than
two weeks away, each lift starts lighter the first time it is done: 10% up to four weeks, 15% up to
eight, 20% after that. A new plan is offered too, unless one was built since. Nothing ever suggests
doubling up to catch up — there is a test that greps the copy for it.

## The library

911 exercises, 322 of them programmable.

**51 are canonical** — hand-authored here with our own slugs, full metadata and coaching
content researched against Barbell Medicine, Stronger by Science, and peer-reviewed EMG and
biomechanics work. 32 get the full treatment: six steps, five or six cues, and mistakes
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

# How Ledger is built with AI

Most of Ledger's code was written with AI, from the first version on. Commits since December 2026 credit
Claude; the first version's commits do not mention it. I decide what gets built, set the rules it has to
follow, and choose between the options when there is a real trade-off.

## How the work is split

| I do                                        | Claude does                                        |
| ------------------------------------------- | -------------------------------------------------- |
| Choose what to build, and what "good" means | Reads the code and proposes a plan with trade-offs |
| Write the [engineering rules](../AGENTS.md) | Writes the code, tests and migrations inside them  |
| Choose between options, and approve plans   | Simulates or measures options before I choose      |
| Use the app and say what is wrong with it   | Finds the cause, fixes it and records why          |

## Decisions I made

### Work out the training week from the log

The app could get stuck on one training week. It could store the current week and keep it up to date,
or work it out from the logged workouts. I chose to work it out. A stored copy can drift from what
really happened, and the log cannot.

### Swap a painful lift for one that is a step easier

After joint pain, the app replaced the lift with the least tiring one it could find, so a bench press
became a flye. I chose to step down one level at a time. Later I had it ask which joint hurts, and then
which lift, so the rest of the workout stays as planned.

### Let variety win over the better-documented lifts

When a new block starts, should it prefer lifts with a hand-written guide, or ones the last block did
not use? I put variety first and used the guide only to break ties. Measured on the default plan, the
other order repeated 11 smaller lifts instead of 2.

### Raise the weight when every set reaches the top of the range

The old rule also checked how hard the sets felt. In simulation, somebody whose reps fade from set to
set would never progress under it. I approved dropping that check, with one exception: a lift that hurt
last time never goes up.

### Run it myself before hosting it for others

I could have used Vercel and hosted Supabase. I chose to run everything on my own machine first,
reachable only from my own devices, because it is mostly for my own training for now.

### Redesign after using it

The app had every feature and was still hard to use, with too many things scattered around. I asked for
one that is easy enough to use every day. The workout screen went from about twenty rows of small fields
to one lift, one set and one large button.

The [decision log](decisions.md) has the technical detail behind these and the rest.

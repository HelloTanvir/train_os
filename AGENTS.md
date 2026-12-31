# Working on Ledger

Rules for anyone changing this repository, AI agents included. The code is the source of truth: read
it before describing it, and never invent a file, function or field.

## Invariants

These protect people's training data. Do not weaken one without explicit agreement.

- A generated program is immutable. A change creates a new program and archives the old one.
- Adjustments live beside the plan, never inside it.
- A user has one active program and one workout in progress.
- Critical rules are database constraints. An application check alone is not enough.
- Replaying offline sets is idempotent through `clientId`.
- Logging a set works with no signal.
- Joint pain overrides every other autoregulation signal.
- Never suggest doubling up to catch up on missed workouts.
- Running the seed never overwrites an admin's edit. Respect `source` and `editedFields`.

## Boundaries

- `src/lib/program` and `src/lib/training` are pure. No database, no network.
- Validation shared by client and server lives in `src/lib/validation`, as Zod schemas.
- Supabase service-role credentials never reach client code.
- [docs/architecture.md](docs/architecture.md) has the full layout.

## Making a change

1. Read the code involved, its tests and the related entries in [docs/decisions.md](docs/decisions.md).
2. For anything architectural or across several files, propose a short plan with its trade-offs and
   wait for approval.
3. Keep the change focused. Follow existing patterns, and leave unrelated code alone.
4. Prefer simple, readable code. No speculative abstractions, and no new dependency without a reason.
5. Test normal cases, edge cases, failures and the invariants above.
6. Record a decision worth remembering in `docs/decisions.md`, with what was rejected and why.

## Training logic

Separate evidence, assumptions and product choices, and say which one a rule is. Do not change an
engine rule on intuition: explain what it affects, and simulate or test it first.

## Database

- Read the schema and the related migrations first. Prefer small, additive migrations.
- Never edit a migration that has been applied.
- Never reset a database to fix drift. Find out what is really there.

## Interface

Mobile first, one-handed, one main action on a screen. Reuse the components in
`src/components/ledger` and `src/components/ui`. Keep loading, empty and error states, and respect
reduced motion.

## Checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:e2e
```

Never say a check passed unless you ran it. Vitest files run one at a time on purpose, because several
share a seeded database.

# Independent bidding engine v2

This directory is a new, standalone implementation. It does not import, modify,
or replace the existing stable engine. The existing engine remains the reference
until v2 has broad rule coverage and passes regression testing.

## Boundary

- Input is a complete auction plus the hand to act.
- Output is a structured decision: `BID`, `PASS`, `UNDEFINED`, or an input/auction error.
- `UNDEFINED` means the rule is not implemented or the supplied facts are
  insufficient. The engine must not invent a Nordisk Standard call.
- The trainer is not wired to v2 yet.

## Current status

The first isolated slice implements auction structural validation and the
explicit opening rule that a balanced 15–17 HP hand opens 1NT. It is intentionally
not a complete bidding system. More rules and tests must be migrated from the
authoritative Nordisk Standard material before UI integration.

## Test

Run with Node.js:

```sh
node --test budmotor-v2/engine.test.js
```

## Completion gate before integration

1. Rule coverage is mapped against the authoritative system source.
2. Every migrated rule has positive, negative, boundary, and sequence tests.
3. Regression comparisons against the stable engine are reviewed; disagreements
   are classified rather than silently resolved.
4. Unknown cases remain explicit and do not produce guessed bids.
5. The v2 API is then adapted to the trainer in one controlled integration step.

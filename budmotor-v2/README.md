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

A byte-for-byte copy of the stable engine now lives in `legacy-core.js` as the
independent v2 baseline. Its API is covered by smoke tests. The original
`rattningsmotor.js` is untouched.

`engine.js` remains a small decision-interface scaffold; it is not yet the full
replacement. Next, the baseline will be wrapped behind the v2 API and tested
against the stable engine before any rule changes are made. The authoritative
Nordisk Standard documents remain the rule source for all subsequent extensions.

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

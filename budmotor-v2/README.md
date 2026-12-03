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

`engine.js` currently implements the balanced 15–17 HP 1NT opening (priority even with a five-card major) and the balanced 20–21 HP 2NT opening. Boundary tests cover both ranges. It also includes a narrowly scoped assessment function for the V14 strong-2C response after immediate opponent interference. It assesses a proposed call rather than choosing a bid, because the recovered source does not contain a complete priority/position table. The implementation keeps the source 5-card suit minimum distinct from the automatic 6-card minimum, and requires explicit ace/stopper facts where needed. It does not yet model opener continuations or later competitive positions. The original motor remains untouched.

`assessFitAndPointType` implements only V14's confirmed-fit gate (8+ combined trumps) and HP/STP selection from fixed-trump status. It deliberately does not calculate support-point totals or apply the disputed 11+ trump-length adjustment.

## Source-traceable rule register

`rule-register-v14.json` records the V14-supported facts, implementation scope, test IDs, and explicit gaps. A rule listed there is not automatically implemented or fully verified; check its `implementation` and `sourceStatus` fields.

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

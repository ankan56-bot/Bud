'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { decide, validateAuction, isBalanced, assessStrong2CInterference, assessFitAndPointType, classifyAuctionMode } = require('./engine');

const state = (hp, lengths) => ({
  auction: { dealer: 'N', calls: [] },
  hand: { seat: 'N', hp, lengths }
});


const competitive2C = (hp, lengths, ruleFacts = {}) => ({
  auction: { dealer: 'N', calls: [{ seat: 'N', call: '2C' }, { seat: 'E', call: '2D' }] },
  hand: { seat: 'S', hp, lengths },
  ruleFacts
});


test('V14 fit gate requires 8 combined trumps and selects HP vs STP by fixed-trump state', () => {
  const a = { C: 3, D: 3, H: 4, S: 3 };
  const b7 = { C: 3, D: 3, H: 3, S: 4 };
  const b8 = { C: 2, D: 3, H: 4, S: 4 };
  const noFit = assessFitAndPointType(a, b7, 'H', false);
  assert.equal(noFit.fitStatus, 'NOT_CONFIRMED');
  assert.equal(noFit.pointType, 'HP');
  const fitButNotFixed = assessFitAndPointType(a, b8, 'H', false);
  assert.equal(fitButNotFixed.fitStatus, 'FIT_CONFIRMED');
  assert.equal(fitButNotFixed.pointType, 'HP');
  const fixed = assessFitAndPointType(a, b8, 'H', true);
  assert.equal(fixed.fitStatus, 'FIT_CONFIRMED');
  assert.equal(fixed.pointType, 'STP');
  assert.equal(assessFitAndPointType(a, b7, 'H', true).status, 'UNRESOLVED');
});

test('V14 fit gate rejects incomplete hand shapes rather than inferring missing cards', () => {
  assert.equal(assessFitAndPointType(
    { C: 3, D: 3, H: 4, S: 3 },
    { C: 3, D: 3, H: 3, S: 3 },
    'H',
    false
  ).status, 'INVALID_INPUT');
});

test('V14 mode classifier keeps STORD, MOTHAND and OSTORD separate', () => {
  const auction = calls => ({ dealer: 'N', calls });
  const call = (seat, bid) => ({ seat, call: bid });
  assert.equal(classifyAuctionMode(auction([call('N', '1H'), call('E', 'P')]), 'N').mode, 'OSTORD');
  assert.equal(classifyAuctionMode(auction([call('N', '1H'), call('E', 'X')]), 'N').mode, 'STORD');
  assert.equal(classifyAuctionMode(auction([call('E', '1H'), call('S', 'P'), call('W', '1S')]), 'N').mode, 'MOTHAND');
  assert.equal(classifyAuctionMode(auction([call('E', '1H'), call('S', 'P')]), 'N').mode, 'MOTHAND');
});

test('V14 mode classifier recognizes opponent redouble/intervention as action after our opening', () => {
  const auction = { dealer: 'N', calls: [
    { seat: 'N', call: '1H' }, { seat: 'E', call: 'P' },
    { seat: 'S', call: 'P' }, { seat: 'W', call: 'X' }
  ] };
  assert.equal(classifyAuctionMode(auction, 'N').mode, 'STORD');
});

test('V14 strong 2C interference: pass requires 0–4 HP and no ace', () => {
  assert.equal(assessStrong2CInterference(competitive2C(4, { C: 3, D: 3, H: 3, S: 4 }, { aces: 0 }), 'P').status, 'ALLOWED');
  assert.equal(assessStrong2CInterference(competitive2C(5, { C: 3, D: 3, H: 3, S: 4 }, { aces: 0 }), 'P').status, 'REJECTED');
  assert.equal(assessStrong2CInterference(competitive2C(3, { C: 3, D: 3, H: 3, S: 4 }), 'P').status, 'UNDEFINED');
});

test('V14 strong 2C interference: assessor rejects contracts below the actual interference level', () => {
  const highInterference = {
    auction: { dealer: 'N', calls: [{ seat: 'N', call: '2C' }, { seat: 'E', call: '3D' }] },
    hand: { seat: 'S', hp: 8, lengths: { C: 2, D: 3, H: 5, S: 3 } },
    ruleFacts: { lengthThreshold: 'source' }
  };
  assert.equal(assessStrong2CInterference(highInterference, '2H').status, 'REJECTED');
  assert.equal(assessStrong2CInterference(highInterference, '3H').status, 'ALLOWED');
  assert.equal(assessStrong2CInterference(highInterference, 'X').status, 'ALLOWED');
});

test('V14 strong 2C interference: double is explicitly penalty, not takeout', () => {
  const result = assessStrong2CInterference(competitive2C(8, { C: 3, D: 3, H: 3, S: 4 }), 'X');
  assert.equal(result.status, 'ALLOWED');
  assert.equal(result.meaning, 'PENALTY');
});

test('V14 strong 2C interference: source and automatic suit-length minima stay distinct', () => {
  const hand = { C: 2, D: 2, H: 6, S: 3 };
  assert.equal(assessStrong2CInterference(competitive2C(7, hand, { lengthThreshold: 'source' }), '2H').status, 'ALLOWED');
  assert.equal(assessStrong2CInterference(competitive2C(7, hand, { lengthThreshold: 'automatic' }), '2H').status, 'ALLOWED');
  assert.equal(assessStrong2CInterference(competitive2C(7, { C: 3, D: 3, H: 5, S: 2 }, { lengthThreshold: 'automatic' }), '2H').status, 'REJECTED');
  assert.equal(assessStrong2CInterference(competitive2C(7, { C: 3, D: 3, H: 5, S: 2 }), '2H').status, 'UNDEFINED');
});

test('V14 strong 2C interference: 2NT needs balanced shape, 5+ HP and stopper fact', () => {
  const balanced = { C: 3, D: 3, H: 3, S: 4 };
  assert.equal(assessStrong2CInterference(competitive2C(5, balanced, { stopperInInterferenceSuit: true }), '2N').status, 'ALLOWED');
  assert.equal(assessStrong2CInterference(competitive2C(5, balanced), '2N').status, 'UNDEFINED');
  assert.equal(assessStrong2CInterference(competitive2C(4, balanced, { stopperInInterferenceSuit: true }), '2N').status, 'REJECTED');
});

test('v2: balanced 15–17 HP opens 1NT', () => {
  for (const hp of [15, 16, 17]) {
    assert.equal(decide(state(hp, { C: 3, D: 3, H: 3, S: 4 })).call, '1N');
  }
});

test('v2: balanced 5-3-3-2 with a five-card major still opens 1NT at 15–17 HP', () => {
  assert.equal(decide(state(16, { C: 2, D: 3, H: 5, S: 3 })).call, '1N');
});

test('v2: balanced 20–21 HP opens 2NT; adjacent values remain unassigned', () => {
  for (const hp of [20, 21]) assert.equal(decide(state(hp, { C: 3, D: 3, H: 3, S: 4 })).call, '2N');
  for (const hp of [19, 22]) assert.equal(decide(state(hp, { C: 3, D: 3, H: 3, S: 4 })).status, 'UNDEFINED');
});

test('v2: 1NT range has priority over the 2NT opening rule', () => {
  for (const hp of [15, 16, 17]) {
    const result = decide(state(hp, { C: 3, D: 3, H: 3, S: 4 }));
    assert.equal(result.call, '1N');
    assert.notEqual(result.call, '2N');
  }
});

test('v2: balanced 5-3-3-2 at 20–21 HP is eligible for 2NT', () => {
  for (const hp of [20, 21]) {
    assert.equal(decide(state(hp, { C: 2, D: 3, H: 5, S: 3 })).call, '2N');
  }
});

test('v2: unbalanced 20–21 HP is not assigned 2NT', () => {
  for (const hp of [20, 21]) {
    const result = decide(state(hp, { C: 6, D: 3, H: 2, S: 2 }));
    assert.equal(result.status, 'UNDEFINED');
    assert.notEqual(result.call, '2N');
  }
});

test('v2: balanced 14 HP is not assigned 1NT', () => {
  const result = decide(state(14, { C: 3, D: 3, H: 3, S: 4 }));
  assert.equal(result.status, 'UNDEFINED');
  assert.notEqual(result.call, '1N');
});

test('v2: unbalanced hand is not assigned 1NT', () => {
  const result = decide(state(16, { C: 6, D: 3, H: 2, S: 2 }));
  assert.equal(result.status, 'UNDEFINED');
  assert.notEqual(result.call, '1N');
});

test('v2: malformed suit lengths are not inferred', () => {
  assert.equal(isBalanced({ C: 3, D: 3, H: 3, S: 3 }), null);
  assert.equal(decide(state(16, { C: 3, D: 3, H: 3, S: 3 })).status, 'UNDEFINED');
});

test('v2: auction validator detects turn-order errors', () => {
  const audit = validateAuction({
    dealer: 'N',
    calls: [{ seat: 'E', call: 'P' }]
  });
  assert.equal(audit.valid, false);
  assert.ok(audit.errors.some(error => error.code === 'TURN_ORDER'));
});

test('v2: existing trainer/legacy engine is not imported', () => {
  const source = require('node:fs').readFileSync(require.resolve('./engine'), 'utf8');
  assert.doesNotMatch(source, /require\(['"]\.\.\//);
});


test('v2: opening HP outside explicit ranges stays undefined', () => {
  for (const hp of [-1, 38, 14, 18, 19, 22, 23]) {
    const result = decide(state(hp, { C: 3, D: 3, H: 3, S: 4 }));
    assert.equal(result.status, hp < 0 || hp > 37 ? 'INVALID_HAND' : 'UNDEFINED');
  }
});

test('v2: malformed total suit length never triggers a balanced opening', () => {
  const result = decide(state(16, { C: 3, D: 3, H: 3, S: 3 }));
  assert.equal(result.status, 'UNDEFINED');
  assert.equal(result.ruleId, 'V2_OPENING_SHAPE_MISSING');
});

test('v2: opening rules require a complete, valid hand shape', () => {
  const result = decide(state(16, { C: 3, D: 3, H: 3, S: 4 }));
  assert.equal(result.call, '1N');
  const malformed = decide(state(16, { C: 3, D: 3, H: 3, S: 5 }));
  assert.equal(malformed.status, 'UNDEFINED');
});


test('v2: auction validator recognizes a completed 1NT contract after three passes', () => {
  const audit = validateAuction({
    dealer: 'N',
    calls: [
      { seat: 'N', call: '1N' },
      { seat: 'E', call: 'P' },
      { seat: 'S', call: 'P' },
      { seat: 'W', call: 'P' }
    ]
  });
  assert.equal(audit.valid, true);
  assert.equal(audit.ended, true);
  assert.equal(audit.contract, '1N');
});

test('v2: auction validator rejects calls after the auction has ended', () => {
  const audit = validateAuction({
    dealer: 'N',
    calls: [
      { seat: 'N', call: '1N' },
      { seat: 'E', call: 'P' },
      { seat: 'S', call: 'P' },
      { seat: 'W', call: 'P' },
      { seat: 'N', call: 'P' }
    ]
  });
  assert.equal(audit.valid, false);
  assert.ok(audit.errors.some(error => error.code === 'AFTER_END'));
});

test('v2: auction validator accepts legal double and redouble sequence', () => {
  const audit = validateAuction({
    dealer: 'N',
    calls: [
      { seat: 'N', call: '1H' },
      { seat: 'E', call: 'X' },
      { seat: 'S', call: 'XX' },
      { seat: 'W', call: 'P' },
      { seat: 'N', call: 'P' },
      { seat: 'E', call: 'P' }
    ]
  });
  assert.equal(audit.valid, true);
  assert.equal(audit.ended, true);
  assert.equal(audit.doubled, 2);
});

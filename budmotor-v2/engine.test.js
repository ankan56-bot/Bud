'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { decide, validateAuction, isBalanced } = require('./engine');

const state = (hp, lengths) => ({
  auction: { dealer: 'N', calls: [] },
  hand: { seat: 'N', hp, lengths }
});

test('v2: balanced 15–17 HP opens 1NT', () => {
  for (const hp of [15, 16, 17]) {
    assert.equal(decide(state(hp, { C: 3, D: 3, H: 3, S: 4 })).call, '1N');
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

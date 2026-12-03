'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const legacy = require('./legacy-core');

test('v2 baseline: copied engine exposes the stable judging API', () => {
  assert.equal(typeof legacy.judge, 'function');
  assert.equal(typeof legacy.validateAuction, 'function');
  assert.equal(typeof legacy.H, 'function');
});

test('v2 baseline: copied engine validates a legal completed pass-out', () => {
  const result = legacy.validateAuction({ dealer: 'N', bids: [
    { s: 'N', c: 'P' },
    { s: 'E', c: 'P' },
    { s: 'S', c: 'P' },
    { s: 'W', c: 'P' }
  ] });
  assert.equal(result.valid, true);
  assert.equal(result.ended, true);
});

test('v2 baseline: copied hand evaluator counts high-card points', () => {
  const hand = legacy.H(['SA', 'SK', 'SQ', 'HA', 'HK', 'DQ', 'CJ', 'C2', 'D3', 'D4', 'D5', 'H2', 'S2']);
  assert.equal(hand.hp, 4 + 3 + 2 + 4 + 3 + 2 + 1);
});

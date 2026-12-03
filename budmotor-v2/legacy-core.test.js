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
  const hand = legacy.H(['S14', 'S13', 'S12', 'H14', 'H13', 'D12', 'C11', 'C2', 'D3', 'D4', 'D5', 'H2', 'S2']);
  assert.equal(hand.hp, 4 + 3 + 2 + 4 + 3 + 2 + 1);
});


test('v2 baseline: deterministic 1000-deal hand-evaluator stress test', () => {
  // Seeded shuffle makes this reproducible; this checks evaluator stability,
  // not bidding-system correctness.
  let seed = 0x4e535632;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const deck = [];
  for (const suit of ['C', 'D', 'H', 'S']) {
    for (let rank = 2; rank <= 14; rank++) deck.push(suit + rank);
  }
  for (let deal = 0; deal < 1000; deal++) {
    const cards = deck.slice();
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    const hands = [0, 1, 2, 3].map(seat => cards.slice(seat * 13, seat * 13 + 13));
    const evaluations = hands.map(legacy.H);
    assert.ok(evaluations.every(hand => Number.isInteger(hand.hp) && hand.hp >= 0 && hand.hp <= 37));
    assert.equal(evaluations.reduce((sum, hand) => sum + hand.hp, 0), 40);
    assert.ok(evaluations.every(hand => Object.values(hand.L).reduce((sum, n) => sum + n, 0) === 13));
  }
});

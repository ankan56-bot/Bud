'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./browser.js');

test('browser bundle exposes the source engine and chooses 1NT for balanced 15 HP', () => {
  const result = globalThis.BudMotorEngine.decide({
    auction: { dealer: 'N', calls: [] },
    hand: { seat: 'N', hp: 15, lengths: { C: 3, D: 3, H: 3, S: 4 }, balanced: true }
  });
  assert.equal(result.status, 'BID');
  assert.equal(result.call, '1N');
});

test('existing trainer loads the browser bundle before its inline app code', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'Budtraning.html'), 'utf8');
  assert.match(html, /<script src="budmotor\/browser\.js"><\/script>/);
  assert.match(html, /window\.BudMotorEngine\.decide\(/);
});

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAuction, selectModule, rank } = require('./core');
const { decide } = require('./engine');

test('contract ranking follows level then C-D-H-S-NT', () => {
  assert.ok(rank('1D') > rank('1C'));
  assert.ok(rank('1H') > rank('1D'));
  assert.ok(rank('1S') > rank('1H'));
  assert.ok(rank('1N') > rank('1S'));
  assert.ok(rank('2C') > rank('1N'));
});

test('passes close an unbid auction after four passes', () => {
  const result = validateAuction({ dealer: 'N', calls: ['N','E','S','W'].map(seat => ({ seat, call: 'P' })) });
  assert.equal(result.valid, true);
  assert.equal(result.ended, true);
});

test('three passes close an auction after a contract', () => {
  const result = validateAuction({ dealer: 'N', calls: [
    {seat:'N',call:'1H'},{seat:'E',call:'P'},{seat:'S',call:'P'},{seat:'W',call:'P'}
  ]});
  assert.equal(result.valid, true);
  assert.equal(result.ended, true);
  assert.equal(result.contract, '1H');
});

test('detects an illegal lower contract bid', () => {
  const result = validateAuction({ dealer: 'N', calls: [
    {seat:'N',call:'1H'},{seat:'E',call:'1D'}
  ]});
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].code, 'BID_NOT_HIGHER');
});

test('module switch: our opening plus opponent action activates STÖRD', () => {
  assert.equal(selectModule({ dealer:'N', calls:[
    {seat:'N',call:'1H'},{seat:'E',call:'1S'}
  ]}), 'STORD');
});

test('balanced 18 HP opens one of a tied four-card major, choosing hearts', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:18,lengths:{S:4,H:4,D:3,C:2},balanced:true,holds:{}} });
  assert.equal(result.status, 'BID');
  assert.equal(result.call, '1H');
});

test('balanced 15–17 HP opens 1NT even with a five-card major', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:16,lengths:{S:5,H:3,D:3,C:2},balanced:true,holds:{}} });
  assert.equal(result.status, 'BID');
  assert.equal(result.call, '1N');
  assert.equal(result.ruleId, 'OSTORD-OPEN-1NT-15-17');
});

test('balanced 14 HP is not assigned the 1NT opening rule', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:14,lengths:{S:4,H:3,D:3,C:3},balanced:true,holds:{}} });
  assert.equal(result.status, 'UNDEFINED');
  assert.equal(result.call, null);
});

test('balanced 20–21 HP opens 2NT', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:20,lengths:{S:4,H:3,D:3,C:3},balanced:true,holds:{}} });
  assert.equal(result.call, '2N');
});

test('22+ balanced opens strong 2C', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:22,lengths:{S:4,H:3,D:3,C:3},balanced:true,holds:{}} });
  assert.equal(result.call, '2C');
});

test('20+ unbalanced opens strong 2C', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:20,lengths:{S:5,H:4,D:2,C:2},balanced:false,holds:{}} });
  assert.equal(result.call, '2C');
});

test('12–19 HP opens longest suit and 5-5 tie chooses higher suit', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:12,lengths:{S:5,H:5,D:2,C:1},balanced:false,holds:{}} });
  assert.equal(result.call, '1S');
});

test('11 HP opens in fourth hand after three passes', () => {
  const result = decide({ auction:{dealer:'N',calls:[{seat:'N',call:'P'},{seat:'E',call:'P'},{seat:'S',call:'P'}]}, hand:{seat:'W',hp:11,lengths:{S:4,H:4,D:3,C:2},balanced:true,holds:{}} });
  assert.equal(result.call, '1H');
});

test('engine rejects a hand that is not next to call', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'E',hp:16,lengths:{S:4,H:3,D:3,C:3},balanced:true,holds:{}} });
  assert.equal(result.status, 'WRONG_TURN');
  assert.equal(result.call, null);
});

test('4-4-4-1 opening uses the lowest four-card suit', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:12,lengths:{S:4,H:4,D:4,C:1},balanced:false,holds:{}} });
  assert.equal(result.call, '1D');
});

test('four passes return auction ended, not another opening', () => {
  const result = decide({ auction:{dealer:'N',calls:[{seat:'N',call:'P'},{seat:'E',call:'P'},{seat:'S',call:'P'},{seat:'W',call:'P'}]}, hand:{seat:'N',hp:16,lengths:{S:4,H:3,D:3,C:3},balanced:true,holds:{}} });
  assert.equal(result.status, 'AUCTION_ENDED');
});

test('balanced flag inconsistent with exact shape is rejected', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:20,lengths:{S:5,H:4,D:2,C:2},balanced:true,holds:{}} });
  assert.equal(result.status, 'INVALID_HAND');
  assert.equal(result.ruleId, 'OPENING_SHAPE_CONFLICT');
});

test('20 HP semi-balanced 5-4-2-2 qualifies for strong 2C, not 2NT', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:20,lengths:{S:5,H:4,D:2,C:2},balanced:false,holds:{}} });
  assert.equal(result.call, '2C');
});

test('11 HP outside fourth seat is left as a source gap', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:11,lengths:{S:4,H:4,D:3,C:2},balanced:true,holds:{}} });
  assert.equal(result.status, 'UNDEFINED');
  assert.equal(result.ruleId, 'OSTORD-OPEN-11-OTHER-SEAT');
});

test('below 11 HP passes', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:10,lengths:{S:4,H:3,D:3,C:3},balanced:true,holds:{}} });
  assert.equal(result.status, 'PASS');
  assert.equal(result.call, 'P');
});

test('6–10 HP with eight-card suit preempts at four', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:8,lengths:{S:8,H:2,D:2,C:1},balanced:false} });
  assert.equal(result.call, '4S');
  assert.equal(result.ruleId, 'OSTORD-OPEN-PREEMPT-4');
});

test('6–10 HP with seven-card suit and two top honors preempts at three', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:8,lengths:{S:7,H:2,D:2,C:2},balanced:false,honors:{S:['A','Q']}} });
  assert.equal(result.call, '3S');
});

test('six-card major preempt requires no four-card unbid major', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:8,lengths:{S:6,H:3,D:2,C:2},balanced:false,honors:{S:['A','Q']}} });
  assert.equal(result.call, '2S');
});

test('six-card spade preempt is blocked by four-card unbid hearts', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:8,lengths:{S:6,H:4,D:2,C:1},balanced:false,honors:{S:['A','Q']}} });
  assert.notEqual(result.call, '2S');
});

test('missing honor data does not silently qualify a six-card preempt', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:8,lengths:{S:6,H:3,D:2,C:2},balanced:false} });
  assert.equal(result.status, 'UNDEFINED');
  assert.equal(result.ruleId, 'OSTORD-OPEN-PREEMPT-HONORS-MISSING');
});

test('club-diamond four-card tie requires comparison data', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:18,lengths:{S:3,H:3,D:4,C:3},balanced:false} });
  assert.equal(result.status, 'UNDEFINED');
  assert.equal(result.ruleId, 'OSTORD-OPEN-4-4-CLUB-DIAMOND-TIE-INCOMPLETE');
});

test('club-diamond tie uses explicit final club tie-break when all comparison data matches', () => {
  const result = decide({ auction:{dealer:'N',calls:[]}, hand:{seat:'N',hp:18,lengths:{S:3,H:3,D:4,C:3},balanced:false,suitHp:{C:4,D:4},honors:{C:['A'],D:['A']}} });
  assert.equal(result.call, '1C');
});

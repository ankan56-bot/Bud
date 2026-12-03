'use strict';

/**
 * Independent Nordisk Standard engine v2.
 *
 * This module is deliberately isolated from the existing trainer and legacy
 * engine. It only returns a bid where the rule is explicitly implemented;
 * otherwise it returns UNDEFINED rather than inventing a system rule.
 *
 * Input:
 * {
 *   auction: { dealer: 'N'|'E'|'S'|'W', calls: [{seat, call}] },
 *   hand: { seat, hp, lengths: {C,D,H,S} }
 * }
 * Contract calls use 1C..7N; pass is P, double X, redouble XX.
 */
const SEATS = ['N', 'E', 'S', 'W'];
const SUITS = ['C', 'D', 'H', 'S'];
const SIDE = { N: 0, S: 0, E: 1, W: 1 };
const NEXT = { N: 'E', E: 'S', S: 'W', W: 'N' };

function result(status, call = null, ruleId = null, explanation = '', extra = {}) {
  return { status, call, ruleId, explanation, ...extra };
}

function isContract(call) {
  return /^[1-7][CDHSN]$/.test(call || '');
}

function validateAuction(auction) {
  const errors = [];
  if (!auction || !SEATS.includes(auction.dealer)) {
    return { valid: false, ended: false, errors: [{ code: 'BAD_DEALER' }] };
  }
  const calls = Array.isArray(auction.calls) ? auction.calls : [];
  let expected = auction.dealer;
  let contract = null;
  let contractSide = null;
  let doubled = 0;
  let passes = 0;
  let ended = false;
  const rank = call => Number(call[0]) * 5 + 'CDHSN'.indexOf(call[1]);

  calls.forEach((entry, index) => {
    if (ended) {
      errors.push({ index, code: 'AFTER_END' });
      return;
    }
    const { seat, call } = entry || {};
    if (!SEATS.includes(seat)) {
      errors.push({ index, code: 'BAD_SEAT' });
      return;
    }
    if (seat !== expected) errors.push({ index, code: 'TURN_ORDER' });
    expected = NEXT[seat];

    if (call === 'P') {
      passes++;
      if ((!contract && passes === 4) || (contract && passes === 3)) ended = true;
      return;
    }
    passes = 0;
    if (isContract(call)) {
      if (contract && rank(call) <= rank(contract)) errors.push({ index, code: 'BID_NOT_HIGHER' });
      contract = call;
      contractSide = SIDE[seat];
      doubled = 0;
      return;
    }
    if (call === 'X') {
      if (!contract || SIDE[seat] === contractSide || doubled !== 0) errors.push({ index, code: 'ILLEGAL_DOUBLE' });
      else doubled = 1;
      return;
    }
    if (call === 'XX') {
      if (!contract || SIDE[seat] !== contractSide || doubled !== 1) errors.push({ index, code: 'ILLEGAL_REDOUBLE' });
      else doubled = 2;
      return;
    }
    errors.push({ index, code: 'UNKNOWN_CALL' });
  });
  return { valid: errors.length === 0, ended, errors, contract, contractSide, doubled, nextToCall: ended ? null : expected };
}

function isBalanced(lengths) {
  if (!lengths || !SUITS.every(s => Number.isInteger(lengths[s]) && lengths[s] >= 0 && lengths[s] <= 13)) return null;
  if (SUITS.reduce((sum, s) => sum + lengths[s], 0) !== 13) return null;
  const shape = SUITS.map(s => lengths[s]).sort((a, b) => b - a).join('-');
  return ['4-3-3-3', '4-4-3-2', '5-3-3-2'].includes(shape);
}

function decide(state) {
  if (!state || !state.auction || !state.hand) return result('INVALID_STATE', null, null, 'Expected auction and hand.');
  const audit = validateAuction(state.auction);
  if (!audit.valid) return result('INVALID_AUCTION', null, null, 'Auction structure is invalid.', { errors: audit.errors });
  if (audit.ended) return result('AUCTION_ENDED', null, null, 'Auction has ended.');
  if (state.hand.seat !== audit.nextToCall) return result('WRONG_TURN', null, null, 'Hand seat is not next to call.');
  const hp = state.hand.hp;
  if (!Number.isFinite(hp) || hp < 0 || hp > 37) return result('INVALID_HAND', null, null, 'HP must be a number from 0 to 37.');

  // First explicit v2 rule: balanced 15–17 HP opens 1NT.
  if (state.auction.calls.length === 0) {
    const balanced = isBalanced(state.hand.lengths);
    if (balanced === null) return result('UNDEFINED', null, 'V2_OPENING_SHAPE_MISSING', 'Exact four-suit shape is required; no shape is inferred.');
    if (balanced && hp >= 15 && hp <= 17) {
      return result('BID', '1N', 'NS_OPEN_1NT_15_17_BALANCED', 'Balanced 15–17 HP opens 1NT.');
    }
  }

  return result('UNDEFINED', null, 'V2_RULE_NOT_IMPLEMENTED', 'This sequence is not implemented in the independent v2 engine yet; no bid is invented.');
}

module.exports = { decide, validateAuction, isBalanced };

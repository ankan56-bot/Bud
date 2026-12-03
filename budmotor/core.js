'use strict';

/** Shared auction and result primitives for the new engine. */
const SUITS = ['C', 'D', 'H', 'S', 'N'];
const SEATS = ['N', 'E', 'S', 'W'];
const PARTNER = { N: 'S', E: 'W', S: 'N', W: 'E' };
const SIDE = { N: 0, S: 0, E: 1, W: 1 };

function isContractBid(call) { return /^[1-7][CDHSN]$/.test(call || ''); }
function rank(call) {
  if (!isContractBid(call)) return -1;
  return Number(call[0]) * 5 + SUITS.indexOf(call[1]);
}
function nextSeat(seat) { return { N: 'E', E: 'S', S: 'W', W: 'N' }[seat] || null; }
function decision(status, call, ruleId, explanation, extras = {}) {
  return { status, call: call || null, ruleId: ruleId || null, explanation: explanation || '', ...extras };
}

/**
 * Validates turn order, contract ranking, doubles and auction closure.
 * The validator reports errors but does not silently repair malformed input.
 */
function validateAuction(auction) {
  const dealer = auction.dealer;
  const calls = auction.calls || [];
  const errors = [];
  if (!SEATS.includes(dealer)) errors.push({ index: -1, code: 'BAD_DEALER', message: 'Dealer must be N/E/S/W.' });
  let expected = dealer, contract = null, contractSide = null, doubled = 0, passes = 0, ended = false;
  calls.forEach((entry, index) => {
    const { seat, call } = entry || {};
    if (ended) { errors.push({ index, code: 'AFTER_END', message: 'Call occurs after auction ended.' }); return; }
    if (!SEATS.includes(seat)) { errors.push({ index, code: 'BAD_SEAT', message: 'Unknown seat.' }); return; }
    if (seat !== expected) errors.push({ index, code: 'TURN_ORDER', message: `Expected ${expected}, got ${seat}.` });
    expected = nextSeat(seat);
    if (call === 'P') {
      passes++;
      if ((!contract && passes === 4) || (contract && passes === 3)) ended = true;
      return;
    }
    passes = 0;
    if (isContractBid(call)) {
      if (contract && rank(call) <= rank(contract)) errors.push({ index, code: 'BID_NOT_HIGHER', message: 'Contract bid must outrank the current contract.' });
      contract = call; contractSide = SIDE[seat]; doubled = 0; return;
    }
    if (call === 'X') {
      if (!contract || SIDE[seat] === contractSide || doubled !== 0)
        errors.push({ index, code: 'ILLEGAL_DOUBLE', message: 'Double is not legal in this position.' });
      else doubled = 1;
      return;
    }
    if (call === 'XX') {
      if (!contract || SIDE[seat] !== contractSide || doubled !== 1)
        errors.push({ index, code: 'ILLEGAL_REDOUBLE', message: 'Redouble is not legal in this position.' });
      else doubled = 2;
      return;
    }
    errors.push({ index, code: 'UNKNOWN_CALL', message: `Unknown call: ${call}.` });
  });
  return { valid: errors.length === 0, ended, errors, contract, contractSide, doubled, nextToCall: ended ? null : expected };
}

function selectModule(auction) {
  const calls = auction.calls || [];
  let ourSide = null;
  for (const { seat, call } of calls) {
    if (SIDE[seat] === 0 && isContractBid(call)) { ourSide = 0; break; }
    if (SIDE[seat] === 1 && isContractBid(call)) { ourSide = 1; break; }
  }
  if (ourSide === null) return 'OPENING';
  const oursOpened = SIDE[calls.find(x => isContractBid(x.call))?.seat] === 0;
  if (!oursOpened) return 'MOTHAND';
  const opponentIntervened = calls.some((x, i) => SIDE[x.seat] === 1 && (x.call === 'X' || x.call === 'XX' || isContractBid(x.call)));
  return opponentIntervened ? 'STORD' : 'OSTORD';
}

module.exports = { SUITS, SEATS, PARTNER, SIDE, isContractBid, rank, nextSeat, decision, validateAuction, selectModule };

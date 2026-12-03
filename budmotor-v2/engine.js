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

  // Explicit opening rules: 1NT 15–17 has priority; balanced 20–21 opens 2NT.
  if (state.auction.calls.length === 0) {
    const balanced = isBalanced(state.hand.lengths);
    if (balanced === null) return result('UNDEFINED', null, 'V2_OPENING_SHAPE_MISSING', 'Exact four-suit shape is required; no shape is inferred.');
    if (balanced && hp >= 15 && hp <= 17) {
      return result('BID', '1N', 'NS_OPEN_1NT_15_17_BALANCED', 'Balanced 15–17 HP opens 1NT, including a balanced 5-card major shape.');
    }
    if (balanced && hp >= 20 && hp <= 21) {
      return result('BID', '2N', 'NS_OPEN_2NT_20_21_BALANCED', 'Balanced 20–21 HP opens 2NT.');
    }
  }

  return result('UNDEFINED', null, 'V2_RULE_NOT_IMPLEMENTED', 'This sequence is not implemented in the independent v2 engine yet; no bid is invented.');
}

/**
 * Assess a proposed call in the recovered competitive-response family after
 * a strong 2C opening. This is a validator, not a bidding selector: V14 does
 * not provide enough detail to choose among all legal actions.
 *
 * state.ruleFacts may include:
 *   aces: integer 0..4
 *   stopperInInterferenceSuit: boolean
 *   lengthThreshold: 'source' (5-card minimum) or 'automatic' (6-card minimum)
 */
function assessStrong2CInterference(state, proposedCall) {
  if (!state || !state.auction || !state.hand) return result('INVALID_STATE', null, null, 'Expected auction and hand.');
  const calls = state.auction.calls || [];
  const first = calls[0];
  const interference = calls[1];
  if (!first || first.call !== '2C' || !interference || SIDE[first.seat] === SIDE[interference.seat] || interference.call === 'P') {
    return result('UNDEFINED', null, 'V14_STRONG_2C_INTERFERENCE_CONTEXT', 'This is not the documented immediate opponent-interference sequence after our 2C opening.');
  }
  if (calls.length !== 2 || state.hand.seat !== NEXT[interference.seat] || SIDE[state.hand.seat] !== SIDE[first.seat]) {
    return result('UNDEFINED', null, 'V14_STRONG_2C_INTERFERENCE_POSITION', 'Only the immediate partner response is assessed; later positions are not reconstructed.');
  }

  const hp = state.hand.hp;
  const lengths = state.hand.lengths;
  const facts = state.ruleFacts || {};
  const rule = 'V14_STRONG_2C_AFTER_INTERFERENCE';
  if (!Number.isFinite(hp) || hp < 0 || hp > 37) return result('INVALID_HAND', null, null, 'HP must be a number from 0 to 37.');

  // A semantic assessment must not bless a call that is illegal at this
  // actual level. Pass remains legal; all non-pass actions are checked against
  // the opponent's interference contract before their meaning is assessed.
  const callRank = call => isContract(call) ? Number(call[0]) * 5 + 'CDHSN'.indexOf(call[1]) : -1;
  if (proposedCall !== 'P') {
    if (interference.call === 'X' || interference.call === 'XX') {
      return result('UNDEFINED', null, rule, 'The recorded interference is not a contract; this validator does not infer a legal competitive response.');
    }
    if (proposedCall === 'X') {
      if (!isContract(interference.call)) return result('REJECTED', 'X', rule, 'A penalty double is not legal over a pass or a non-contract call.');
    } else if (!isContract(proposedCall) || !isContract(interference.call) || callRank(proposedCall) <= callRank(interference.call)) {
      return result('REJECTED', proposedCall, rule, 'The proposed contract is not legally higher than the opponent interference.');
    }
  }

  if (proposedCall === 'P') {
    if (!Number.isInteger(facts.aces) || facts.aces < 0 || facts.aces > 4) {
      return result('UNDEFINED', null, rule, 'Pass is only documented for 0–4 HP with no ace; ace count is required.');
    }
    return hp <= 4 && facts.aces === 0
      ? result('ALLOWED', 'P', rule, 'V14 source condition met: 0–4 HP and no ace.')
      : result('REJECTED', 'P', rule, 'Pass does not meet the documented 0–4 HP, no-ace condition.');
  }
  if (proposedCall === 'X') {
    return result('ALLOWED', 'X', rule, 'V14 identifies the double in this response family as a penalty double, not a takeout double.', { meaning: 'PENALTY' });
  }
  if (/^[1-7][CDHS]$/.test(proposedCall)) {
    const suit = proposedCall[1];
    const minimum = facts.lengthThreshold === 'automatic' ? 6 : 5;
    if (!lengths || !Number.isInteger(lengths[suit])) {
      return result('UNDEFINED', null, rule, 'Suit length is required to assess the natural suit response.');
    }
    if (facts.lengthThreshold !== 'source' && facts.lengthThreshold !== 'automatic') {
      return result('UNDEFINED', null, rule, 'Choose the documented source minimum (5 cards) or the automatic motor minimum (6 cards); they are distinct thresholds.');
    }
    return hp >= 5 && lengths[suit] >= minimum
      ? result('ALLOWED', proposedCall, rule, 'Natural suit response meets the selected V14 strength and length minimum.', { minimumLength: minimum, lengthThreshold: facts.lengthThreshold })
      : result('REJECTED', proposedCall, rule, 'Natural suit response requires at least 5 HP and the selected suit-length minimum.', { minimumLength: minimum, lengthThreshold: facts.lengthThreshold });
  }
  if (proposedCall === '2N') {
    const balanced = isBalanced(lengths);
    if (balanced === null || typeof facts.stopperInInterferenceSuit !== 'boolean') {
      return result('UNDEFINED', null, rule, '2NT requires a known balanced shape and an explicit stopper assessment.');
    }
    return balanced && hp >= 5 && facts.stopperInInterferenceSuit
      ? result('ALLOWED', '2N', rule, 'Balanced hand, 5+ HP and stopper in the interference suit are present.')
      : result('REJECTED', '2N', rule, '2NT requires a balanced hand, 5+ HP and a stopper in the interference suit.');
  }
  return result('UNDEFINED', null, rule, 'V14 does not provide a complete response table for this call or position.');
}

/**
 * V14 shared fit/point-type gate. This does not calculate support points:
 * the source explicitly leaves the 11+ trump-length adjustment unresolved.
 */
function assessFitAndPointType(handA, handB, trumpSuit, trumpFixed) {
  const validLengths = lengths => lengths && SUITS.every(s =>
    Number.isInteger(lengths[s]) && lengths[s] >= 0 && lengths[s] <= 13
  ) && SUITS.reduce((sum, s) => sum + lengths[s], 0) === 13;
  if (!validLengths(handA) || !validLengths(handB) ||
      !SUITS.includes(trumpSuit) || typeof trumpFixed !== 'boolean') {
    return { status: 'INVALID_INPUT', fitStatus: 'UNRESOLVED', pointType: null };
  }
  const combinedTrumpLength = handA[trumpSuit] + handB[trumpSuit];
  const fitConfirmed = combinedTrumpLength >= 8;
  if (trumpFixed && !fitConfirmed) {
    return {
      status: 'UNRESOLVED',
      fitStatus: 'NOT_CONFIRMED',
      combinedTrumpLength,
      pointType: null,
      reason: 'V14 requires at least 8 combined trumps for confirmed fit; fixed-trump point type cannot be inferred here.'
    };
  }
  return {
    status: 'ASSESSED',
    fitStatus: fitConfirmed ? 'FIT_CONFIRMED' : 'NOT_CONFIRMED',
    combinedTrumpLength,
    pointType: trumpFixed && fitConfirmed ? 'STP' : 'HP',
    reason: trumpFixed && fitConfirmed
      ? 'Confirmed fit and fixed trump: use support points.'
      : 'Trump is not fixed: use high-card points.'
  };
}

/**
 * Classify the auction module from the V14 trigger rules.
 * Perspective is the partnership containing perspectiveSeat.
 * This only classifies the state; it does not interpret calls or choose a bid.
 */
function classifyAuctionMode(auction, perspectiveSeat) {
  if (!auction || !SEATS.includes(auction.dealer) || !SEATS.includes(perspectiveSeat) || !Array.isArray(auction.calls)) {
    return { mode: 'UNRESOLVED', reason: 'Missing/invalid auction or perspective seat.' };
  }
  const firstContractIndex = auction.calls.findIndex(entry => entry && isContract(entry.call));
  if (firstContractIndex < 0) return { mode: 'UNRESOLVED', reason: 'No opening contract has been made.' };
  const opening = auction.calls[firstContractIndex];
  const perspectiveSide = SIDE[perspectiveSeat];
  const openingSide = SIDE[opening.seat];
  const laterCalls = auction.calls.slice(firstContractIndex + 1);
  const opponentIntervened = laterCalls.some(entry =>
    entry && SIDE[entry.seat] !== openingSide && entry.call !== 'P'
  );
  if (openingSide === perspectiveSide) {
    if (opponentIntervened) {
      return { mode: 'STORD', openingSeat: opening.seat, reason: 'Our side opened and opponents subsequently acted.' };
    }
    return { mode: 'OSTORD', openingSeat: opening.seat, reason: 'Our side opened; opponents have only passed so far.' };
  }
  const ourSideActed = laterCalls.some(entry => entry && SIDE[entry.seat] === perspectiveSide);
  if (ourSideActed) {
    return { mode: 'MOTHAND', openingSeat: opening.seat, reason: 'Opponents opened and our side subsequently acted.' };
  }
  return { mode: 'UNRESOLVED', openingSeat: opening.seat, reason: 'Opponents opened; our side has not acted yet.' };
}

module.exports = { decide, validateAuction, isBalanced, assessStrong2CInterference, assessFitAndPointType, classifyAuctionMode };

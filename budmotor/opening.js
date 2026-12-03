'use strict';
const { decision } = require('./core');

const SUIT_ORDER = ['C', 'D', 'H', 'S'];
const SUIT_BID = { C: '1C', D: '1D', H: '1H', S: '1S' };
const HONOR_ORDER = ['A', 'K', 'Q', 'J'];

function validLengths(lengths) {
  return lengths && SUIT_ORDER.every(s => Number.isInteger(lengths[s]) && lengths[s] >= 0 && lengths[s] <= 13)
    && SUIT_ORDER.reduce((sum, s) => sum + lengths[s], 0) === 13;
}
function classifyShape(lengths) {
  const shape = SUIT_ORDER.map(s => lengths[s]).sort((a,b) => b-a).join('-');
  if (['4-3-3-3','4-4-3-2','5-3-3-2'].includes(shape)) return 'BALANCED';
  if (['5-4-2-2','6-3-2-2'].includes(shape)) return 'SEMIBALANCED';
  return 'UNBALANCED';
}
function isFourthAfterThreePasses(auction) {
  const calls = auction.calls || [];
  return calls.length === 3 && calls.every(x => x.call === 'P');
}
function suitHp(hand, suit) {
  const values = hand.honors && hand.honors[suit];
  if (Array.isArray(values)) return values.reduce((n, v) => n + ({A:4,K:3,Q:2,J:1}[String(v).toUpperCase()] || 0), 0);
  return Number.isFinite(hand.suitHp && hand.suitHp[suit]) ? hand.suitHp[suit] : null;
}
function honorVector(hand, suit) {
  const values = hand.honors && hand.honors[suit];
  if (Array.isArray(values)) return HONOR_ORDER.map(h => values.map(v => String(v).toUpperCase()).includes(h) ? 1 : 0);
  return null;
}
function chooseLongest(hand) {
  const lengths = hand.lengths;
  const max = Math.max(...SUIT_ORDER.map(s => lengths[s]));
  let tied = SUIT_ORDER.filter(s => lengths[s] === max);
  if (max < 4) return null;
  if (max === 4 && tied.length > 1) {
    // Explicit 4-4-4-1 special rule: lowest four-card suit.
    if (SUIT_ORDER.map(s => lengths[s]).sort((a,b) => a-b).join(',') === '1,4,4,4') {
      return SUIT_ORDER.find(s => lengths[s] === 4);
    }
    if (tied.includes('H')) return 'H';
    if (tied.includes('S')) return 'S';
    if (tied.includes('C') && tied.includes('D')) {
      const cHp = suitHp(hand, 'C'), dHp = suitHp(hand, 'D');
      if (cHp !== null && dHp !== null && cHp !== dHp) return cHp > dHp ? 'C' : 'D';
      const cHonors = honorVector(hand, 'C'), dHonors = honorVector(hand, 'D');
      if (cHonors && dHonors) {
        for (let i=0;i<4;i++) if (cHonors[i] !== dHonors[i]) return cHonors[i] > dHonors[i] ? 'C' : 'D';
      }
      return null; // Missing/equal tie-break evidence is not permission to assume clubs.
    }
  }
  // For equal 5-5 or 6-6 lengths, choose the higher-ranking suit.
  return tied.sort((a,b) => SUIT_ORDER.indexOf(b)-SUIT_ORDER.indexOf(a))[0];
}

function honorCount(hand, suit) {
  const values = hand.honors && hand.honors[suit];
  if (!Array.isArray(values)) return null;
  return values.map(v => String(v).toUpperCase()).filter(v => ['A','K','Q'].includes(v)).length;
}
function choosePreemptSuit(hand, minLength) {
  const tied = SUIT_ORDER.filter(s => hand.lengths[s] >= minLength);
  if (!tied.length) return null;
  return tied.sort((a,b) => hand.lengths[b]-hand.lengths[a] || SUIT_ORDER.indexOf(b)-SUIT_ORDER.indexOf(a))[0];
}
function preemptDecision(hand, hp) {
  if (hp < 6 || hp > 10) return null;
  const lengths = hand.lengths;
  const suit8 = choosePreemptSuit(hand, 8);
  const sevenFour = SUIT_ORDER.some(s => lengths[s] === 7 && SUIT_ORDER.some(t => t !== s && lengths[t] === 4));
  if (suit8 || sevenFour) {
    const suit = suit8 || choosePreemptSuit(hand, 7);
    return decision('BID', '4' + suit, 'OSTORD-OPEN-PREEMPT-4', 'OSTÖRD v14: 6–10 HP with an eight-card suit or 7–4 shape opens four in the suit.', {module:'OPENING',sourceStatus:'SOURCE_RULE',chosenSuit:suit});
  }
  const sevenCandidates = SUIT_ORDER.filter(s => lengths[s] === 7)
    .map(s => ({s, honors: honorCount(hand, s)}));
  const qualifiedSeven = sevenCandidates.filter(x => x.honors !== null && x.honors >= 2)
    .sort((a,b) => SUIT_ORDER.indexOf(b.s)-SUIT_ORDER.indexOf(a.s))[0];
  if (qualifiedSeven) return decision('BID', '3' + qualifiedSeven.s, 'OSTORD-OPEN-PREEMPT-3', 'OSTÖRD v14: 6–10 HP with a seven-card suit and at least two of A/K/Q opens three in the suit.', {module:'OPENING',sourceStatus:'SOURCE_RULE',chosenSuit:qualifiedSeven.s});
  if (sevenCandidates.some(x => x.honors === null)) return decision('UNDEFINED', null, 'OSTORD-OPEN-PREEMPT-HONORS-MISSING', 'A seven-card suit may qualify for the three-level preempt, but A/K/Q data is missing.', {module:'OPENING',sourceStatus:'INCOMPLETE_INPUT'});
  const sixCandidates = ['D','H','S'].filter(s => lengths[s] === 6)
    .filter(s => !((lengths.H >= 4 && s !== 'H') || (lengths.S >= 4 && s !== 'S')))
    .map(s => ({s, honors: honorCount(hand, s)}));
  const qualifiedSix = sixCandidates.filter(x => x.honors !== null && x.honors >= 2)
    .sort((a,b) => SUIT_ORDER.indexOf(b.s)-SUIT_ORDER.indexOf(a.s))[0];
  if (qualifiedSix) return decision('BID', '2' + qualifiedSix.s, 'OSTORD-OPEN-PREEMPT-2', 'OSTÖRD v14: 6–10 HP with exactly six cards in diamonds/hearts/spades, at least two of A/K/Q, and no four-card unbid major opens two in the suit.', {module:'OPENING',sourceStatus:'SOURCE_RULE',chosenSuit:qualifiedSix.s});
  if (sixCandidates.some(x => x.honors === null)) return decision('UNDEFINED', null, 'OSTORD-OPEN-PREEMPT-HONORS-MISSING', 'A six-card minor/major preempt may qualify, but A/K/Q data is missing.', {module:'OPENING',sourceStatus:'INCOMPLETE_INPUT'});
  return null;
}

/** Opening priority tree migrated from the OSTÖRD v14 rulebook. */
function decide(state) {
  const hand = state.hand || {};
  const hp = hand.hp;
  const shapeClass = validLengths(hand.lengths) ? classifyShape(hand.lengths) : null;
  const balanced = shapeClass === 'BALANCED';
  if (!Number.isFinite(hp) || hp < 0 || hp > 37) {
    return decision('INVALID_HAND', null, 'OPENING_HP_INVALID', 'Hand must contain a numeric HP total from 0 to 37.');
  }
  if (!validLengths(hand.lengths)) {
    return decision('UNDEFINED', null, 'OPENING_SHAPE_REQUIRED', 'Opening selection requires four suit lengths totaling 13; no shape is inferred.');
  }
  if (typeof hand.balanced === 'boolean' && hand.balanced !== balanced) {
    return decision('INVALID_HAND', null, 'OPENING_SHAPE_CONFLICT', 'The supplied balanced flag conflicts with the exact shape definitions in the rulebook.', { shapeClass });
  }

  // Priority 1: 1NT overrides a five-card major.
  if (balanced && hp >= 15 && hp <= 17) {
    return decision('BID', '1N', 'OSTORD-OPEN-1NT-15-17', 'OSTÖRD v14: balanced 15–17 HP opens 1NT before a suit opening, including with a five-card major.', {module:'OPENING',sourceStatus:'SOURCE_RULE'});
  }
  // Priority 2: strictly balanced 20–21 HP.
  if (balanced && hp >= 20 && hp <= 21) {
    return decision('BID', '2N', 'OSTORD-OPEN-2NT-20-21', 'OSTÖRD v14: strictly balanced 20–21 HP opens 2NT.', {module:'OPENING',sourceStatus:'SOURCE_RULE'});
  }
  // Priority 3: strong 2C.
  if ((balanced && hp >= 22) || (shapeClass !== 'BALANCED' && hp >= 20)) {
    return decision('BID', '2C', 'OSTORD-OPEN-STRONG-2C', 'OSTÖRD v14: 2C is the strong opening for 22+ balanced or 20+ unbalanced/semi-balanced hands.', {module:'OPENING',sourceStatus:'SOURCE_RULE'});
  }

  const preempt = preemptDecision(hand, hp);
  if (preempt) return preempt;

  // Natural one-level opening: 12–19 HP; 11 only in fourth seat after three passes.
  const allowed11 = hp === 11 && isFourthAfterThreePasses(state.auction || {});
  if ((hp >= 12 && hp <= 19) || allowed11) {
    const suit = chooseLongest(hand);
    if (!suit) return decision('UNDEFINED', null, 'OSTORD-OPEN-4-4-CLUB-DIAMOND-TIE-INCOMPLETE', 'The source tie-break between four-card clubs and diamonds requires suit HP and then honor comparison; the required comparison data is missing or tied.', {module:'OPENING',sourceStatus:'INCOMPLETE_INPUT'});
    if (suit) return decision('BID', SUIT_BID[suit], allowed11 ? 'OSTORD-OPEN-11-FOURTH' : 'OSTORD-OPEN-1-SUIT-12-19', allowed11
      ? 'OSTÖRD v14: 11 HP opens in fourth hand after three passes.'
      : 'OSTÖRD v14: open 1 in the selected longest suit with 12–19 HP and at least four cards.', {module:'OPENING',sourceStatus:'SOURCE_RULE',chosenSuit:suit});
  }
  if (hp < 11) {
    return decision('PASS', 'P', 'OSTORD-OPEN-PASS-BELOW-11', 'No opening threshold is met; pass.', {module:'OPENING',sourceStatus:'SOURCE_RULE'});
  }
  if (hp === 11 && !allowed11) {
    return decision('UNDEFINED', null, 'OSTORD-OPEN-11-OTHER-SEAT', 'OSTÖRD v14 marks 11 HP outside fourth hand after three passes for manual correction; the automatic opening rule is not specified here.', {module:'OPENING',sourceStatus:'SOURCE_GAP'});
  }
  return decision('UNDEFINED', null, 'OSTORD-OPEN-SPARES-PENDING', 'The source does not establish an automatic opening for this exact hand; no rule is inferred.', {module:'OPENING'});
}
module.exports = { decide };

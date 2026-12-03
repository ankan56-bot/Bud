'use strict';
const { decision } = require('./core');

/**
 * Source-backed opening slice from OSTÖRD v14:
 * balanced 15–17 HP opens 1NT with priority over a suit opening,
 * including when the hand has a five-card major.
 * Other opening families remain explicitly unmigrated.
 */
function decide(state) {
  const hand = state.hand || {};
  if (Number.isFinite(hand.hp) && hand.balanced === true && hand.hp >= 15 && hand.hp <= 17) {
    return decision('BID', '1N', 'OSTORD-OPEN-1NT-15-17', 'OSTÖRD v14: balanced 15–17 HP opens 1NT before a suit opening.', {
      module: 'OSTORD',
      evidence: { hp: hand.hp, balanced: true },
      sourceStatus: 'SOURCE_RULE'
    });
  }
  return decision('UNDEFINED', null, 'OSTORD-OPENING-FAMILY-PENDING', 'This opening hand does not match the migrated 1NT rule. Other opening families are not yet implemented; no bid is invented.', {
    module: 'OPENING',
    missing: ['remaining opening priority tree']
  });
}
module.exports = { decide };

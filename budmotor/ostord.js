'use strict';
const { decision, SIDE } = require('./core');

/** First migration slice: safe, explicit boundaries. Detailed OSTÖRD nodes are added in sequenced increments. */
function decide(state) {
  const calls = state.auction.calls || [];
  const opponentActed = calls.some(x => SIDE[x.seat] === 1 && x.call !== 'P');
  if (opponentActed) {
    return decision('MODULE_MISMATCH', null, 'OSTORD_GUARD', 'OSTÖRD cannot decide after an opponent action.');
  }
  return decision('UNDEFINED', null, 'OSTORD_RULES_PENDING', 'This OSTÖRD sequence is not yet migrated. No system bid is invented.', { module: 'OSTORD' });
}
module.exports = { decide };

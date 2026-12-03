'use strict';
const { decision, SIDE } = require('./core');

/** STÖRD is activated after opponents act following our opening and remains active for the auction. */
function decide(state) {
  const calls = state.auction.calls || [];
  const ourOpening = calls.findIndex(x => SIDE[x.seat] === 0 && /^[1-7][CDHSN]$/.test(x.call || ''));
  const opponentIntervention = calls.some((x, i) => i > ourOpening && SIDE[x.seat] === 1 && x.call !== 'P');
  if (ourOpening < 0 || !opponentIntervention) {
    return decision('MODULE_MISMATCH', null, 'STORD_GUARD', 'STÖRD requires our side to have opened and opponents to have acted afterward.');
  }
  return decision('UNDEFINED', null, 'STORD_RULES_PENDING', 'This STÖRD sequence is not yet migrated. No system bid is invented.', { module: 'STORD' });
}
module.exports = { decide };

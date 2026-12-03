'use strict';
const { decision, validateAuction, selectModule } = require('./core');
const ostord = require('./ostord');
const stord = require('./stord');

/**
 * New engine entry point. State shape:
 * { auction: { dealer, calls: [{seat, call}] }, hand: { seat, hp, lengths, balanced, holds } }
 * Calls use P/X/XX or contract codes such as 1H and 3N.
 */
function decide(state) {
  if (!state || !state.auction || !state.hand) {
    return decision('INVALID_STATE', null, null, 'Expected auction and hand state.');
  }
  const audit = validateAuction(state.auction);
  if (!audit.valid) return decision('INVALID_AUCTION', null, null, 'Auction failed structural validation.', { errors: audit.errors });
  if (audit.ended) return decision('AUCTION_ENDED', null, null, 'No further call is legal after the auction has ended.');
  const module = selectModule(state.auction);
  if (module === 'OSTORD') return ostord.decide(state);
  if (module === 'STORD') return stord.decide(state);
  return decision('UNDEFINED', null, 'OPENING_NOT_YET_MIGRATED', 'Opening rules are not yet migrated into the new engine.', { module });
}
module.exports = { decide };

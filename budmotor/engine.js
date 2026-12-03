'use strict';
const { decision, validateAuction, selectModule } = require('./core');
const ostord = require('./ostord');
const stord = require('./stord');
const opening = require('./opening');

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
  if (state.hand.seat !== audit.nextToCall) {
    return decision('WRONG_TURN', null, 'ENGINE_WRONG_TURN', `Expected ${audit.nextToCall} to call, received ${state.hand.seat}.`);
  }
  const module = selectModule(state.auction);
  if (module === 'OSTORD') return ostord.decide(state);
  if (module === 'STORD') return stord.decide(state);
  return opening.decide(state);
}
module.exports = { decide };

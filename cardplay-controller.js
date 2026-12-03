/* Pure controller for card-play progression; UI and room transport call its transitions. */
(function (root, factory) {
  const api = factory(root && root.BudPlay, root && root.BudPlayAdapter);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BudPlayController = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Play, Adapter) {
  "use strict";

  function requireModules() {
    if (!Play || !Adapter) throw new Error("Ladda cardplay-core.js och cardplay-adapter.js först.");
  }
  function start(config) {
    requireModules();
    const session = Adapter.startFromAuction(config);
    if (!session) return null;
    return { session, history: [] };
  }
  function restore(config, history) {
    const game = start(config);
    if (!game) return null;
    (history || []).forEach(entry => {
      if (!entry || entry.seat !== game.session.turn) throw new Error("Spelhistoriken har fel turordning.");
      game.session = Play.playCard(game.session, entry.seat, entry.card);
      game.history.push({ seat: entry.seat, card: entry.card });
    });
    return game;
  }
  function play(game, seat, card) {
    requireModules();
    if (!game || !game.session) throw new Error("Ingen pågående spelrunda.");
    const session = Play.playCard(game.session, seat, card);
    return { session, history: game.history.concat([{ seat, card }]) };
  }
  function botPlay(game, seat) {
    requireModules();
    const card = Adapter.chooseBotCard(game.session, seat);
    return card ? play(game, seat, card) : game;
  }
  function visible(game, seat) {
    requireModules();
    return Play.viewForSeat(game.session, seat);
  }
  return { start, restore, play, botPlay, visible };
});

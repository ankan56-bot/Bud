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
      // Older room/save payloads encode each play as "seat|card".
      // Normalize that persisted format before validating turn order.
      let play = entry;
      if (typeof entry === "string") {
        const separator = entry.indexOf("|");
        play = separator > 0 && separator < entry.length - 1
          ? { seat: entry.slice(0, separator), card: entry.slice(separator + 1) }
          : null;
      }
      if (!play || typeof play.seat !== "string" || typeof play.card !== "string" ||
          play.seat !== game.session.turn) {
        throw new Error("Spelhistoriken har fel turordning.");
      }
      game.session = Play.playCard(game.session, play.seat, play.card);
      game.history.push({ seat: play.seat, card: play.card });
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

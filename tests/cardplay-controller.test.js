const assert = require("node:assert/strict");
const Play = require("../cardplay-core.js");
global.BudPlay = Play;
global.BudPlayAdapter = require("../cardplay-adapter.js");
const Controller = require("../cardplay-controller.js");

const suits = ["S", "H", "D", "C"];
const deck = suits.flatMap(s => Array.from({ length: 13 }, (_, i) => s + (i + 2)));
const hands = { N: [], E: [], S: [], W: [] };
deck.forEach((card, i) => hands[["N", "E", "S", "W"][i % 4]].push(card));
const bids = [
  { s: "N", c: "1H" }, { s: "E", c: "P" },
  { s: "S", c: "2H" }, { s: "W", c: "P" },
  { s: "N", c: "4H" }, { s: "E", c: "P" },
  { s: "S", c: "P" }, { s: "W", c: "P" }
];
const config = { id: "controller-test", bids, hands };
let game = Controller.start(config);
assert.equal(game.session.turn, "E");
assert.deepEqual(Object.keys(Controller.visible(game, "N").visibleHands), ["N"]);
assert.throws(() => Controller.play(game, "N", hands.N[0]), /inte N/);
game = Controller.botPlay(game, "E");
assert.equal(game.history.length, 1);
assert.equal(game.session.turn, "S");
assert.deepEqual(Object.keys(Controller.visible(game, "N").visibleHands).sort(), ["N", "S"]);
const restored = Controller.restore(config, game.history);
assert.deepEqual(restored.history, game.history);
assert.equal(restored.session.turn, game.session.turn);

// Room/save payloads persist plays as "seat|card" strings; restore both formats.
const serializedHistory = game.history.map(play => play.seat + "|" + play.card);
const restoredFromStrings = Controller.restore(config, serializedHistory);
assert.deepEqual(restoredFromStrings.history, game.history);
assert.equal(restoredFromStrings.session.turn, game.session.turn);
assert.throws(() => Controller.restore(config, [{ seat: "N", card: hands.N[0] }]), /fel turordning/);
assert.throws(() => Controller.restore(config, ["malformed"]), /fel turordning/);
while (game.session.status === "playing") game = Controller.botPlay(game, game.session.turn);
assert.equal(game.history.length, 52);
assert.equal(game.session.status, "complete");
const finished = Controller.restore(config, game.history);
assert.equal(finished.session.status, "complete");
assert.equal(finished.session.tricksWon.NS + finished.session.tricksWon.EW, 13);
console.log("cardplay-controller: all tests passed");

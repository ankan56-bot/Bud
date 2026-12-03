const assert = require("node:assert/strict");
const Play = require("../cardplay-core.js");

const suits = ["S", "H", "D", "C"];
const ranks = "23456789TJQKA";
const deck = suits.flatMap(s => [...ranks].map(r => s + r));
const hands = { N: [], E: [], S: [], W: [] };
deck.forEach((card, i) => hands[["N", "E", "S", "W"][i % 4]].push(card));

// Bud's existing deal generator emits numeric ranks 2–14, not face letters.
const numericDeck = suits.flatMap(s => Array.from({ length: 13 }, (_, i) => s + (i + 2)));
const numericHands = { N: [], E: [], S: [], W: [] };
numericDeck.forEach((card, i) => numericHands[["N", "E", "S", "W"][i % 4]].push(card));
assert.equal(Play.createPlaySession({ hands: numericHands, declarer: "S", contract: { level: 1, trump: "N" } }).turn, "W");
assert.throws(() => Play.createPlaySession({
  hands: { N: ["SA", ...numericHands.N.slice(1)], E: numericHands.E, S: numericHands.S, W: numericHands.W },
  declarer: "S", contract: { level: 1, trump: "N" }
}), /52 unika/);

let state = Play.createPlaySession({ hands, declarer: "S", contract: { level: 4, trump: "H" } });
assert.equal(state.turn, "W");
assert.equal(state.dummy, "N");
assert.deepEqual(Object.keys(Play.viewForSeat(state, "S").visibleHands).sort(), ["S"]);
assert.throws(() => Play.playCard(state, "N", state.hands.N[0]), /tur/);

// Opening lead exposes dummy, but never the other defender's hand.
state = Play.playCard(state, "W", Play.legalCards(state, "W")[0]);
const declarerView = Play.viewForSeat(state, "S");
assert.deepEqual(Object.keys(declarerView.visibleHands).sort(), ["N", "S"]);
assert.equal(declarerView.visibleHands.E, undefined);
assert.equal(declarerView.visibleHands.W, undefined);
const defenderView = Play.viewForSeat(state, "E");
assert.deepEqual(Object.keys(defenderView.visibleHands).sort(), ["E", "N"]);
assert.equal(defenderView.visibleHands.W, undefined);

// Complete all 13 tricks using only legal choices; count the opening lead too.
const played = state.currentTrick.map(play => play.card);
while (state.status === "playing") {
  const seat = state.turn;
  const card = Play.legalCards(state, seat)[0];
  played.push(card);
  state = Play.playCard(state, seat, card);
}
assert.equal(state.tricks.length, 13);
assert.equal(state.tricksWon.NS + state.tricksWon.EW, 13);
assert.equal(new Set(played).size, 52);
assert.equal(state.status, "complete");
assert.throws(() => Play.playCard(state, state.turn, state.hands[state.turn][0]), /avslutat/);

// Following suit is enforced when the player has the led suit.
let follow = Play.createPlaySession({ hands, declarer: "S", contract: { level: 1, trump: "N" } });
const lead = Play.legalCards(follow, "W").find(c => c[0] === "S");
follow = Play.playCard(follow, "W", lead);
const nextSeat = follow.turn;
const ledSuit = lead[0];
const hand = follow.hands[nextSeat];
const offSuit = hand.find(c => c[0] !== ledSuit);
if (offSuit && hand.some(c => c[0] === ledSuit)) {
  assert.throws(() => Play.playCard(follow, nextSeat, offSuit), /följa färg/);
}

console.log("cardplay-core: all tests passed");

const assert = require("node:assert/strict");
const Play = require("../cardplay-core.js");
global.BudPlay = Play;
const Adapter = require("../cardplay-adapter.js");

const suits = ["S", "H", "D", "C"];
const ranks = Array.from({ length: 13 }, (_, i) => i + 2);
const hands = { N: [], E: [], S: [], W: [] };
suits.forEach(s => ranks.forEach(r => hands.N.length < 13 ? hands.N.push(s + r) : null));
// Use a complete unique deck split into four hands.
const deck = suits.flatMap(s => ranks.map(r => s + r));
const deal = { N: [], E: [], S: [], W: [] };
deck.forEach((card, i) => deal[["N", "E", "S", "W"][i % 4]].push(card));

const auction = [
  { s: "N", c: "1H" }, { s: "E", c: "P" },
  { s: "S", c: "2H" }, { s: "W", c: "P" },
  { s: "N", c: "4H" }, { s: "E", c: "P" },
  { s: "S", c: "P" }, { s: "W", c: "P" }
];
assert.deepEqual(Adapter.contractFromAuction(auction), {
  level: 4, trump: "H", declarer: "N", dummy: "S", leader: "E"
});
const session = Adapter.startFromAuction({ bids: auction, hands: deal, id: "adapter-test" });
assert.equal(session.declarer, "N");
assert.equal(session.dummy, "S");
assert.equal(session.turn, "E");
assert.equal(Adapter.contractFromAuction([{ s: "N", c: "P" }, { s: "E", c: "P" }]), null);
assert.equal(Adapter.startFromAuction({ bids: [], hands: deal }), null);
const card = Adapter.chooseBotCard(session, "E");
assert.ok(Play.legalCards(session, "E").includes(card));
assert.equal(Adapter.chooseBotCard(session, "N"), null);
console.log("cardplay-adapter: all tests passed");

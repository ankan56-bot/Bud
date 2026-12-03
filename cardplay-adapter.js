/* Bridge bidding-to-play adapter. Keeps auction interpretation separate from UI and transport. */
(function (root, factory) {
  const api = factory(root && root.BudPlay);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BudPlayAdapter = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Play) {
  "use strict";

  const SEATS = ["N", "E", "S", "W"];
  const SUITS = ["S", "H", "D", "C", "N"];

  function side(seat) {
    return seat === "N" || seat === "S" ? "NS" : "EW";
  }
  function nextSeat(seat) {
    return SEATS[(SEATS.indexOf(seat) + 1) % 4];
  }

  // Bidding calls use the trainer's format: "4S", "3N", "P", "X", "XX".
  // Returns null when the auction is passed out or has no valid final contract.
  function contractFromAuction(bids) {
    if (!Array.isArray(bids)) throw new Error("Budgivningen måste vara en lista.");
    let finalBid = null;
    for (const bid of bids) {
      if (!bid || !SEATS.includes(bid.s) || typeof bid.c !== "string") continue;
      if (/^[1-7][SHDCN]$/.test(bid.c)) finalBid = { seat: bid.s, call: bid.c };
    }
    if (!finalBid) return null;

    const level = Number(finalBid.call[0]);
    const trump = finalBid.call[1];
    // Declarer is the first player on the winning side to have bid the final strain.
    const declaringSide = side(finalBid.seat);
    const declarerBid = bids.find(bid =>
      bid && side(bid.s) === declaringSide &&
      typeof bid.c === "string" && bid.c[1] === trump &&
      /^[1-7][SHDCN]$/.test(bid.c)
    );
    if (!declarerBid) return null;
    return {
      level,
      trump,
      declarer: declarerBid.s,
      dummy: nextSeat(nextSeat(declarerBid.s)),
      leader: nextSeat(declarerBid.s)
    };
  }

  function startFromAuction(config) {
    if (!Play || typeof Play.createPlaySession !== "function") {
      throw new Error("BudPlay måste laddas före BudPlayAdapter.");
    }
    const contract = contractFromAuction(config && config.bids);
    if (!contract) return null;
    return Play.createPlaySession({
      id: config.id,
      hands: config.hands,
      declarer: contract.declarer,
      contract: { level: contract.level, trump: contract.trump }
    });
  }

  // Deliberately simple legal fallback until the stronger card-play bot is connected.
  function chooseBotCard(state, seat) {
    if (!Play || typeof Play.legalCards !== "function") {
      throw new Error("BudPlay måste laddas före BudPlayAdapter.");
    }
    const legal = Play.legalCards(state, seat);
    if (!legal.length) return null;
    return legal.slice().sort((a, b) => {
      const suitA = a[0], suitB = b[0];
      const rankA = Number(a.slice(1)), rankB = Number(b.slice(1));
      return suitA.localeCompare(suitB) || rankA - rankB;
    })[0];
  }

  return { contractFromAuction, startFromAuction, chooseBotCard };
});

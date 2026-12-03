/* Bridge card-play core. Pure state transitions; transport/UI remain separate.
 * Cards use the existing Bud format: "SA", "HT", "D2", "C9".
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BudPlay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const SEATS = ["N", "E", "S", "W"];
  const SUITS = ["S", "H", "D", "C"];
  const RANKS = "23456789TJQKA";
  const SIDES = { N: "NS", S: "NS", E: "EW", W: "EW" };

  function assertSeat(seat) {
    if (!SEATS.includes(seat)) throw new Error("Ogiltig plats: " + seat);
  }
  function nextSeat(seat) {
    assertSeat(seat);
    return SEATS[(SEATS.indexOf(seat) + 1) % 4];
  }
  function otherSide(side) { return side === "NS" ? "EW" : "NS"; }
  function cardParts(card) {
    if (typeof card !== "string" || card.length < 2) throw new Error("Ogiltigt kort.");
    const suit = card[0], rank = card.slice(1);
    let value;
    if (/^(?:[2-9]|10|1[1-4])$/.test(rank)) value = Number(rank) - 2;
    else value = RANKS.indexOf(rank);
    if (!SUITS.includes(suit) || value < 0 || value > 12) throw new Error("Ogiltigt kort: " + card);
    return { suit, rank, value };
  }
  function validateHands(hands) {
    if (!hands || !SEATS.every(s => Array.isArray(hands[s]) && hands[s].length === 13)) {
      throw new Error("En giltig giv med 13 kort per spelare krävs.");
    }
    const cards = SEATS.flatMap(s => hands[s]);
    const identities = cards.map(card => {
      const parts = cardParts(card);
      return parts.suit + parts.value;
    });
    if (new Set(identities).size !== 52) throw new Error("Given måste innehålla 52 unika kort.");
  }
  function clone(state) {
    return {
      version: state.version, id: state.id, contract: Object.assign({}, state.contract),
      declarer: state.declarer, dummy: state.dummy, trump: state.trump,
      hands: Object.fromEntries(SEATS.map(s => [s, state.hands[s].slice()])),
      turn: state.turn, leader: state.leader,
      currentTrick: state.currentTrick.map(p => Object.assign({}, p)),
      tricks: state.tricks.map(t => Object.assign({}, t, { cards: t.cards.map(p => Object.assign({}, p)) })),
      tricksWon: Object.assign({}, state.tricksWon),
      status: state.status, openingLeadMade: state.openingLeadMade,
      lastTrick: state.lastTrick ? Object.assign({}, state.lastTrick, { cards: state.lastTrick.cards.map(p => Object.assign({}, p)) }) : null
    };
  }
  function createPlaySession(config) {
    config = config || {};
    const contract = config.contract || {};
    const level = Number(contract.level);
    const trump = contract.trump;
    const declarer = config.declarer;
    assertSeat(declarer);
    if (!Number.isInteger(level) || level < 1 || level > 7) throw new Error("Kontraktsnivån måste vara 1–7.");
    if (trump !== "N" && !SUITS.includes(trump)) throw new Error("Ogiltig trumf.");
    validateHands(config.hands);
    const dummy = nextSeat(nextSeat(declarer));
    const leader = nextSeat(declarer);
    return {
      version: 1, id: config.id || null, contract: { level, trump },
      declarer, dummy, trump, hands: Object.fromEntries(SEATS.map(s => [s, config.hands[s].slice()])),
      turn: leader, leader, currentTrick: [], tricks: [],
      tricksWon: { NS: 0, EW: 0 }, status: "playing",
      openingLeadMade: false, lastTrick: null
    };
  }
  function legalCards(state, seat) {
    if (!state || state.status !== "playing") return [];
    assertSeat(seat);
    if (state.turn !== seat) return [];
    const hand = state.hands[seat];
    if (!hand || !hand.length) return [];
    if (!state.currentTrick.length) return hand.slice();
    const ledSuit = cardParts(state.currentTrick[0].card).suit;
    const following = hand.filter(card => cardParts(card).suit === ledSuit);
    return (following.length ? following : hand).slice();
  }
  function winnerOf(cards, trump) {
    const ledSuit = cardParts(cards[0].card).suit;
    let winner = cards[0];
    function beats(candidate, incumbent) {
      const c = cardParts(candidate.card), w = cardParts(incumbent.card);
      if (c.suit === w.suit) return c.value > w.value;
      if (trump !== "N") {
        if (c.suit === trump && w.suit !== trump) return true;
        if (w.suit === trump && c.suit !== trump) return false;
      }
      return c.suit === ledSuit && w.suit !== ledSuit;
    }
    for (let i = 1; i < cards.length; i++) if (beats(cards[i], winner)) winner = cards[i];
    return winner.seat;
  }
  function playCard(state, seat, card) {
    if (!state || state.status !== "playing") throw new Error("Spelet är avslutat.");
    assertSeat(seat);
    if (seat !== state.turn) throw new Error("Det är inte " + seat + "s tur.");
    const legal = legalCards(state, seat);
    if (!legal.includes(card)) {
      if (!state.hands[seat].includes(card)) throw new Error("Kortet finns inte på spelarens hand.");
      throw new Error("Du måste följa färg om du kan.");
    }
    const next = clone(state);
    next.hands[seat] = next.hands[seat].filter(c => c !== card);
    next.currentTrick.push({ seat, card });
    if (!next.openingLeadMade) next.openingLeadMade = true;
    next.lastTrick = null;
    if (next.currentTrick.length < 4) {
      next.turn = nextSeat(seat);
      return next;
    }
    const winner = winnerOf(next.currentTrick, next.trump);
    const completed = { number: next.tricks.length + 1, leader: next.leader, cards: next.currentTrick, winner };
    next.tricks.push(completed);
    next.tricksWon[SIDES[winner]]++;
    next.lastTrick = completed;
    next.currentTrick = [];
    next.leader = winner;
    next.turn = winner;
    if (next.tricks.length === 13) next.status = "complete";
    return next;
  }
  // Returns only what a seat may currently see. Dummy is exposed after the opening lead.
  function viewForSeat(state, seat) {
    assertSeat(seat);
    const dummyVisible = state.openingLeadMade || state.status === "complete";
    const visibleHands = {};
    visibleHands[seat] = state.hands[seat].slice();
    if (dummyVisible) visibleHands[state.dummy] = state.hands[state.dummy].slice();
    return {
      version: state.version, id: state.id, contract: Object.assign({}, state.contract),
      declarer: state.declarer, dummy: state.dummy, trump: state.trump,
      turn: state.turn, leader: state.leader, currentTrick: state.currentTrick.map(p => Object.assign({}, p)),
      tricks: state.tricks.map(t => Object.assign({}, t, { cards: t.cards.map(p => Object.assign({}, p)) })),
      tricksWon: Object.assign({}, state.tricksWon), status: state.status,
      openingLeadMade: state.openingLeadMade, lastTrick: state.lastTrick,
      visibleHands
    };
  }
  return { version: "1.0.0", seats: SEATS.slice(), nextSeat, createPlaySession, legalCards, playCard, winnerOf, viewForSeat };
});

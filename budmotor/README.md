# Ny budmotor – regelstyrd arkitektur

Detta är den nya, separata implementationen. Den gamla `rattningsmotor.js` lämnas orörd tills migreringen har täckning och regressionstester.

## Källor och företräde
- OSTÖRD v14 styr vår budgivning när motståndarna endast passar.
- STÖRD v1 styr vår budgivning efter att motståndarna agerat efter vår öppning.
- MOTHAND är separat och aktiveras när motståndarna öppnar.
- Gemensamma definitioner hör hemma i CORE. Ingen modul får hitta på betydelser där källan saknar regel; returnera då `UNDEFINED`.

## Första inkrementet
Implementerar endast modulval, auktionens laglighet/avslut, budkodernas ordning och en explicit beslutskontraktform. Det är arkitekturbas, inte full täckning av regelböckerna.

## Kör tester
```sh
node --test budmotor/*.test.js
```

## Opening module coverage (OSTÖRD v14)

Migrated and source-labeled opening rules:
- Exact shape classification: balanced 4-3-3-3 / 4-4-3-2 / 5-3-3-2; semi-balanced 5-4-2-2 / 6-3-2-2.
- 15–17 HP balanced: 1NT, priority over a five-card major.
- 20–21 HP strictly balanced: 2NT.
- 22+ HP balanced, or 20+ HP non-balanced (including the defined semi-balanced shapes): strong 2C.
- 12–19 HP: one-level longest-suit opening, with source tie-breaks including the 4-4-4-1 exception.
- 11 HP: fourth hand after three passes opens; elsewhere the source marks manual correction, so the engine returns SOURCE_GAP.
- Below 11 HP: pass.

The engine rejects a contradictory supplied `balanced` flag rather than allowing shape metadata to override the rulebook. It also checks that the hand being evaluated is the next seat to call.

## Verification status

Tests are added in `core.test.js`, but have not been executed in this environment. No claim of passing tests is made. The new engine remains isolated on `work/ny-budmotor`; legacy main and the backup branch are untouched.

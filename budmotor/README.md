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

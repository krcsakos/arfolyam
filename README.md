# Árfolyam – valutaváltó

Élő oldal: https://krcsakos.github.io/arfolyam/

Gyors, mobilbarát valutaváltó a világ kb. 160 pénznemével.

- Átváltás bármely két pénznem között, kereséssel (magyarul és angolul) és kedvencekkel
- Árfolyam-grafikon: 1 hét, 1 hónap, 1 év, 5 év
- Becsült vételi és eladási ár állítható árréssel (a középárfolyam valós adat)
- Magyar és angol nyelv, világos és sötét mód
- Telepíthető a telefon kezdőképernyőjére (PWA), offline is mutatja az utolsó árfolyamot

## Adatforrások (ingyenes, kulcs nélkül)

- [Frankfurter](https://frankfurter.dev) – az Európai Központi Bank referencia-árfolyamai (~30 fő pénznem, 1999-től)
- [currency-api](https://github.com/fawazahmed0/exchange-api) – napi árfolyamok ~160 pénznemre (történeti adat 2024 márciusától)
- [ExchangeRate-API Open Access](https://www.exchangerate-api.com/docs/free) – tartalék forrás

## Felépítés

Sima statikus oldal, build lépés nélkül: `index.html`, `style.css`, `app.js`, `sw.js` (offline gyorsítótár), `manifest.webmanifest`.
Helyi futtatás: `npx http-server .` és nyisd meg a kiírt címet.

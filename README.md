# Collector

Skener a portfólio Pokémon kariet s cenami v eurách. Webová aplikácia (PWA), ktorá sa na iPhone pridá na plochu. Nemá server, účet ani zostavovanie (build).

## Inštalácia na iPhone
1. Zverejni priečinok na HTTPS adrese (napr. GitHub Pages: Settings → Pages → Deploy from a branch → `main`, `/ (root)`).
2. Otvor adresu v Safari, klepni na Zdieľať → Pridať na plochu.
3. Spusti Collector z plochy a povoľ fotoaparát. Skenuj až tam: aplikácia na ploche má vlastné úložisko.

## Ako to funguje
- **Rozpoznanie** (`js/looks.js`, `js/match.js`, `js/scan.js`): fotka sa porovná s vizuálnym indexom kariet (`data/looks.*`). Ak má podobný obrázok viac kariet (reedície), prečíta sa číslo a názov (Tesseract). Všetko beží v telefóne, fotky sa nikam neposielajú.
- **Celá strana** (`js/multi.js`, `js/page.js`, `js/page-worker.js`): v obraze nájde obrysy kariet, každú porovná s indexom a z nájdených kariet odvodí susedné miesta v albume. Hľadanie beží vo workeri, štítky s cenou sledujú karty na hlavnom vlákne.
- **Databáza**: TCGdex API, obnovuje sa raz denne. Odtlačky kariet z nových edícií si telefón dopočíta sám.
- **Ceny** (`js/prices.js`): Cardmarket trend v EUR. Ak chýba, použije sa TCGplayer prepočítaný kurzom z frankfurter.dev. Každá verzia karty má vlastnú cenu.
- **Údaje**: IndexedDB v telefóne, história po jednom bode za deň, keď sa aplikácia otvorí. Záloha je v Nastaveniach.

## Vývoj
`npm start` (http://localhost:8080), `npm test`. Po zmene súborov vo `vendor/`, `data/` alebo `fonts/` zvýš `shell-2` v `sw.js`.

Neoficiálny projekt, nespojený s The Pokémon Company, Nintendo ani Cardmarketom.

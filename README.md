# Cardarian

© 2026 Darian. Všetky práva vyhradené, podrobnosti sú v súbore [LICENSE](LICENSE).

Skener a portfólio Pokémon kariet a zapečatených produktov s cenami v eurách. Webová aplikácia (PWA) pre iPhone aj Android. Hovorí po slovensky, česky a anglicky. Funguje bez účtu, server potrebuje iba chat.

## Inštalácia
- **iPhone**: otvor adresu v Safari, Zdieľať → Pridať na plochu. Skenuj až z ikony na ploche, má vlastné úložisko.
- **Android**: otvor adresu v Chrome a klepni na Nainštalovať (alebo ponuka ⋮ → Pridať na plochu).

## Ako to funguje
- **Karty** (`js/looks.js`, `js/match.js`, `js/scan.js`): fotka sa porovná s vizuálnym indexom (`data/looks.*`). Ak má podobný obrázok viac kariet, prečíta sa číslo a názov (Tesseract). Výročné reprinty s pôvodným číslom vždy potvrdí používateľ.
- **Celá strana** (`js/multi.js`, `js/page.js`, `js/page-worker.js`): nájde obrysy kariet a ku každej ukáže cenu.
- **Krabica** (`js/box.js`, `js/eye.js`): telefón leží na podstavci nad krabicou. Porovná záber pred dopadom karty a po ňom, zmenená plocha je nová karta. Pozná posunutú, vybratú aj druhú rovnakú kartu, neisté odloží na výber.
- **Produkty** (`js/products.js`, `js/barcode.js`): čiarový kód, nápisy na obale alebo názov. Kód, ktorý v databáze chýba, sa priradí pri prvom potvrdení a zapamätá v telefóne.
- **Databáza kariet**: TCGdex API, obnovuje sa raz denne. Odtlačky nových kariet si telefón dopočíta sám. Chýbajúce obrázky dopĺňa `feed/images.json`.
- **Ceny**: Cardmarket trend v EUR. Pri kartách bez ceny TCGplayer prepočítaný kurzom z frankfurter.dev.
- **Zdieľanie** (`js/share.js`, `js/social.js`): zbierka je zbalená priamo v odkaze za znakom `#`, na server sa neposiela. Odkaz je snímka v čase odoslania a nedá sa odvolať.
- **Pullfolio**: karty a sealed produkty majú vlastnú hodnotu aj graf, spolu ich ukazuje Prehľad.
- **Chat** (`js/chat.js`, `js/sealed.js`, `server/`): správy sú šifrované medzi telefónmi (ECDH P-256, AES-GCM), server v EÚ ich len prenáša a po 30 dňoch maže. Prihlásením je náhodné tajomstvo v telefóne, priateľa pridá pozvánka odkazom. Zobrazí sa len tam, kde server beží (`SERVER` v `js/config.js`).
- **Jazyky** (`js/i18n.js`, `js/lang.js`): kľúčom je slovenský text, ``T`Máš ${a} z ${b}` `` má v slovníku kľúč `Máš {0} z {1}`. Chýbajúci preklad odhalí `npm test`.
- **Údaje**: IndexedDB v telefóne. Záloha je v Nastaveniach a obsahuje aj kľúč k chatu.

## Zverejnenie
- **GitHub Pages**: priamo z vetvy `main`, bez chatu.
- **Cloudflare Workers** (`wrangler.jsonc`): Workers & Pages → Create application → repozitár z GitHubu, názov projektu `cardarian`, Save and Deploy. `tools/build.mjs` pritom zostaví zmenšenú verziu do `dist/`. Po prvom nasadení doplň presnú adresu do `js/config.js`.

## Denné údaje
`.github/workflows/products.yml` každý deň spustí `tools/products.mjs` (katalóg a ceny produktov z Cardmarketu) a `tools/images.mjs` (chýbajúce obrázky a čiarové kódy) a uloží ich do `feed/`. Ručne: Actions → Ceny a nové produkty → Run workflow.
Rovnaký robot ukladá aj históriu cien (`tools/trend.mjs` do `feed/trend/`: produkty denne, karty raz za týždeň) a logá s dátumami vydania edícií (`tools/sets.mjs` do `feed/sets.json`). Staršie americké ceny kariet číta appka z verejného archívu Rarebox Price History (TCGplayer cez TCGCSV).

Príspevky na Instagram kreslí `js/post.js` (tri šablóny, hlášky v troch jazykoch sú v `js/lines.js`), obrazovka k nim je `js/studio.js`. Profilovky sú v `js/avatars.js`, profil v `js/profile.js`.

## Vývoj
`npm install`, `npm start` (http://localhost:8080, bez chatu), `npm run server` (http://localhost:8787, aj s chatom), `npm test`, `npm run test:server`. Po zmene súborov vo `vendor/`, `data/` alebo `fonts/` zvýš číslo `shell-` v `sw.js`. Názov a autor sú v `js/config.js`, `index.html` a `manifest.webmanifest`.

Neoficiálny projekt, nespojený s The Pokémon Company, Nintendo, Cardmarketom ani TCGplayerom.

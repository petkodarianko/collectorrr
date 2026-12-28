// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Právne texty v aplikácii. Po podstatnej zmene zvýš APP.terms v config.js, aplikácia si vyžiada nový súhlas.
import { APP } from './config.js';
const A = APP.name, contact = `<a target="_blank" rel="noopener" href="${APP.contact}">stránke projektu</a>`;
export const LEGAL = {
  terms: ['Podmienky používania', `
    <p>Platné od 28. decembra 2026. Aplikáciu ${A} prevádzkuje jej autor ${APP.author} (ďalej „autor“). Otázky a reklamácie prijíma na ${contact}.</p>
    <h3>Na čo aplikácia slúži</h3><p>${A} je bezplatný nástroj pre zberateľov. Pomáha rozpoznať karty a zapečatené produkty, evidovať zbierku a sledovať orientačné ceny. Smieš ju používať na osobné, nekomerčné účely.</p>
    <h3>Ceny sú orientačné</h3><p>Ceny pochádzajú od tretích strán a predpokladajú kartu v bežnom dobrom stave. Skutočná predajná cena závisí od stavu, jazyka a dopytu. Rozpoznanie karty môže byť chybné, preto si pred predajom alebo výmenou over edíciu a verziu. Údaje nie sú finančným ani investičným odporúčaním.</p>
    <h3>Výmeny a predaj medzi používateľmi</h3><p>Aplikácia iba pomáha pripraviť správu. Nie je trhoviskom, nesprostredkúva platby ani doručenie a autor nie je stranou žiadnej dohody. Výmenu alebo kúpu si dohaduješ priamo s druhou osobou a na vlastnú zodpovednosť. Ak nemáš 18 rokov, dohodni sa najprv s rodičom.</p>
    <h3>Tvoja zbierka a záloha</h3><p>Zbierka je uložená v tvojom telefóne. Za zálohu zodpovedáš ty, stratené údaje autor nevie obnoviť.</p>
    <h3>Čo nie je dovolené</h3><p>Bez písomného súhlasu autora nesmieš:</p><ul>
      <li>kopírovať, upravovať, predávať alebo prenajímať aplikáciu ani jej časti,</li>
      <li>prevádzkovať jej kópiu na inej adrese alebo ju vložiť do inej stránky či aplikácie,</li>
      <li>použiť jej kód, dizajn, texty, logá alebo názvy ${A}, ${APP.scanner} a ${APP.portfolio} v inom produkte,</li>
      <li>hromadne alebo automaticky sťahovať jej databázy a súbory na rozpoznávanie kariet,</li>
      <li>odstrániť údaje o autorovi alebo obchádzať ochranu proti kopírovaniu.</li></ul>
      <p>Nesmieš ju ani zneužívať na obťažovanie iných alebo na preťažovanie služieb, z ktorých čerpá údaje. Zákonné výnimky, ktoré sa nedajú zmluvne vylúčiť, tým nie sú dotknuté.</p>
    <h3>Porušenie podmienok</h3><p>Pri porušení ti autor môže používanie aplikácie zakázať, žiadať odstránenie kópie od prevádzkovateľa stránky alebo obchodu s aplikáciami a uplatniť nároky podľa zákona.</p>
    <h3>Dostupnosť a zodpovednosť</h3><p>Aplikácia sa poskytuje tak, ako je, a autor ju môže zmeniť alebo ukončiť. Autor nezodpovedá za škodu spôsobenú nepresnou cenou, výpadkom alebo stratou údajov, v rozsahu, v akom to zákon dovoľuje. Tvoje práva spotrebiteľa tým nie sú dotknuté.</p>
    <h3>Rozhodné právo</h3><p>Podmienky sa riadia právom Slovenskej republiky. Ak žiješ v inom štáte EÚ, platí aj ochrana spotrebiteľa tvojho štátu.</p>`],
  privacy: ['Ochrana súkromia', `
    <p><b>Stručne:</b> aplikácia nemá účty, reklamy ani sledovanie. Zbierka, fotky a priatelia zostávajú v tvojom telefóne.</p>
    <h3>Čo je uložené v telefóne</h3><p>Karty, produkty, ceny a ich história, tvoje meno alebo prezývka, voliteľný e-mail, mená a e-maily priateľov, vlastné fotky kariet a nastavenia. Vymažeš ich v Nastaveniach alebo odstránením aplikácie. Autor k nim nemá prístup.</p>
    <h3>Fotoaparát</h3><p>Obraz sa spracúva iba v telefóne a nikam sa neposiela. Uloží sa len malý náhľad karty alebo produktu, ktorému v databáze chýba obrázok.</p>
    <h3>Zdieľanie</h3><p>Keď zdieľaš zbierku, vznikne odkaz, ktorý ju celú obsahuje: tvoje meno, karty, počty a podľa tvojej voľby aj ceny a e-mail. Uvidí ju každý, kto odkaz má, a už odoslaný odkaz sa nedá vziať späť. Posielaš ho ty cez svoju poštu alebo správy. E-maily priateľov pridávaj, len ak s tým súhlasia.</p>
    <h3>Komu sa telefón pripája</h3><p>Aplikácia sťahuje údaje z GitHub Pages (samotná aplikácia a ceny produktov), TCGdex (karty a ceny), Pokémon TCG API a TCGplayer (niektoré obrázky) a Frankfurter (kurz eura). Tieto služby vidia tvoju IP adresu a to, aký údaj si žiadaš, napríklad ktorú kartu. Riadia sa vlastnými pravidlami, môžu byť aj mimo EÚ.</p>
    <h3>Tvoje práva</h3><p>Keďže autor tvoje údaje nemá, spravuješ si ich ty: zobrazenie a prenos cez zálohu, vymazanie v Nastaveniach. S otázkami sa ozvi na ${contact}. Sťažnosť môžeš podať na Úrade na ochranu osobných údajov SR.</p>`],
  rights: ['Autorské práva', `
    <p><b>© ${APP.year} ${APP.author}. Všetky práva vyhradené.</b></p>
    <p>Názvy ${A}, ${APP.scanner} a ${APP.portfolio}, logá, vzhľad, texty a zdrojový kód tejto aplikácie patria autorovi v rozsahu, v akom ich chráni zákon. Bez jeho písomného súhlasu ich nemožno kopírovať, upravovať, šíriť ani komerčne využívať. To, že je kód viditeľný na internete, neznamená súhlas s jeho použitím.</p>
    <p>Autor si vyhradzuje práva na vyťažovanie textov a údajov z tejto aplikácie vrátane trénovania umelej inteligencie (čl. 4 ods. 3 smernice (EÚ) 2019/790).</p>
    <p>Našiel si kópiu aplikácie? Napíš na ${contact}.</p>
    <h3>Čo patrí iným</h3><p>Pokémon, názvy postáv, obrázky kariet a balení sú majetkom spoločností Nintendo, Creatures Inc., GAME FREAK inc. a The Pokémon Company. Aplikácia je neoficiálna, nie je s nimi spojená ani nimi schválená. Obrázky slúžia iba na rozpoznanie karty alebo produktu.</p>
    <p>Údaje a ceny: TCGdex, Cardmarket, TCGplayer, Pokémon TCG API, Frankfurter. Značky patria ich vlastníkom.</p>
    <h3>Použité súčasti</h3><p>Tesseract.js a Tesseract OCR (Apache 2.0), zxing-wasm (MIT) a zxing-cpp (Apache 2.0), písmo Onest (SIL Open Font License 1.1). Na ne sa vzťahujú ich vlastné licencie, ktoré sú priložené v priečinkoch vendor a fonts.</p>`],
};

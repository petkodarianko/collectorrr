// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Právne texty v troch jazykoch. Po podstatnej zmene zvýš APP.terms v config.js, aplikácia si vyžiada nový súhlas.
import { APP } from './config.js';
import { LANG } from './i18n.js';
const A = APP.name, page = t => `<a target="_blank" rel="noopener" href="${APP.contact}">${t}</a>`, names = and => `${A}, ${APP.scanner} ${and} ${APP.portfolio}`;
const sk = () => ({
  terms: ['Podmienky používania', `
    <p>Platné od 2. januára 2027. Aplikáciu ${A} prevádzkuje jej autor ${APP.author} (ďalej „autor“). Otázky a reklamácie prijíma na ${page('stránke projektu')}.</p>
    <h3>Na čo aplikácia slúži</h3><p>${A} je bezplatný nástroj pre zberateľov. Pomáha rozpoznať karty a zapečatené produkty, evidovať zbierku, sledovať orientačné ceny a písať si s priateľmi. Smieš ju používať na osobné, nekomerčné účely.</p>
    <h3>Ceny sú orientačné</h3><p>Ceny pochádzajú od tretích strán a predpokladajú kartu v bežnom dobrom stave. Skutočná predajná cena závisí od stavu, jazyka a dopytu. Rozpoznanie karty môže byť chybné, preto si pred predajom alebo výmenou over edíciu a verziu. Údaje nie sú finančným ani investičným odporúčaním.</p>
    <h3>Chat s priateľmi</h3><p>Chat je dobrovoľný a zapínaš si ho sám alebo sama. Ak máš menej ako 16 rokov, zapni si ho spolu s rodičom. Neposielaj obsah, ktorý je nezákonný, obťažuje iných, je sexuálny, nenávistný alebo podvodný, ani spam. Správy sú zašifrované, autor ich nevidí a nevie ich kontrolovať. Človeka, ktorý sa správa nevhodne, odstráň a zablokuj v jeho profile. Vážne prípady nahlás polícii a autorovi.</p>
    <h3>Výmeny a predaj medzi používateľmi</h3><p>Aplikácia iba pomáha dohodnúť sa. Nie je trhoviskom, nesprostredkúva platby ani doručenie a autor nie je stranou žiadnej dohody. Výmenu alebo kúpu si dohaduješ priamo s druhou osobou a na vlastnú zodpovednosť. Ak nemáš 18 rokov, dohodni sa najprv s rodičom.</p>
    <h3>Tvoja zbierka a záloha</h3><p>Zbierka je uložená v tvojom telefóne. Za zálohu zodpovedáš ty, stratené údaje autor nevie obnoviť. Záloha obsahuje aj kľúč k tvojmu chatu, preto ju nikomu neposielaj.</p>
    <h3>Čo nie je dovolené</h3><p>Bez písomného súhlasu autora nesmieš:</p><ul>
      <li>kopírovať, upravovať, predávať alebo prenajímať aplikáciu ani jej časti,</li>
      <li>prevádzkovať jej kópiu na inej adrese alebo ju vložiť do inej stránky či aplikácie,</li>
      <li>použiť jej kód, dizajn, texty, logá alebo názvy ${names('a')} v inom produkte,</li>
      <li>hromadne alebo automaticky sťahovať jej databázy a súbory na rozpoznávanie kariet,</li>
      <li>používať jej server z inej aplikácie alebo ho preťažovať,</li>
      <li>odstrániť údaje o autorovi alebo obchádzať ochranu proti kopírovaniu.</li></ul>
      <p>Nesmieš ju ani zneužívať na obťažovanie iných alebo na preťažovanie služieb, z ktorých čerpá údaje. Zákonné výnimky, ktoré sa nedajú zmluvne vylúčiť, tým nie sú dotknuté.</p>
    <h3>Porušenie podmienok</h3><p>Pri porušení ti autor môže používanie aplikácie alebo chatu zakázať, žiadať odstránenie kópie od prevádzkovateľa stránky alebo obchodu s aplikáciami a uplatniť nároky podľa zákona.</p>
    <h3>Dostupnosť a zodpovednosť</h3><p>Aplikácia sa poskytuje tak, ako je, a autor ju môže zmeniť alebo ukončiť. Doručenie správ a upozornení nie je zaručené. Autor nezodpovedá za škodu spôsobenú nepresnou cenou, výpadkom alebo stratou údajov, v rozsahu, v akom to zákon dovoľuje. Tvoje práva spotrebiteľa tým nie sú dotknuté.</p>
    <h3>Rozhodné právo</h3><p>Podmienky sa riadia právom Slovenskej republiky. Ak žiješ v inom štáte EÚ, platí aj ochrana spotrebiteľa tvojho štátu.</p>`],
  privacy: ['Ochrana súkromia', `
    <p><b>Stručne:</b> aplikácia nemá reklamy ani sledovanie. Zbierka a fotky zostávajú v tvojom telefóne. Na server ide len to, čo potrebuje chat, a len keď si ho zapneš. Obsah správ je zašifrovaný a autor ho neprečíta.</p>
    <h3>Čo je uložené v telefóne</h3><p>Karty, produkty, ceny a ich história, tvoj profil (meno alebo prezývka, profilovka, voliteľný e-mail), nákupné ceny, mená a e-maily priateľov, správy, vlastné fotky kariet a nastavenia. Vymažeš ich v časti Viac alebo odstránením aplikácie.</p>
    <h3>Fotoaparát</h3><p>Obraz sa spracúva iba v telefóne a nikam sa neposiela. Uloží sa len malý náhľad karty alebo produktu, ktorému v databáze chýba obrázok.</p>
    <h3>Chat a upozornenia</h3><p>Ak si chat zapneš, server v EÚ uchováva: náhodné číslo tvojej schránky, čísla schránok priateľov, zašifrované správy, čas a druh správy (správa alebo nové karty) a ak povolíš upozornenia, adresu, na ktorú ich tvoj telefón prijíma. Nepozná tvoje meno, telefónne číslo ani e-mail. Zoznam nových kariet dostanú priatelia, iba keď to zapneš.</p><p>Správy sa zo servera mažú po 30 dňoch, celá schránka po roku nepoužívania alebo hneď, keď chat vypneš. Dôvodom spracúvania je poskytnutie služby, o ktorú žiadaš zapnutím chatu. Server prevádzkuje Cloudflare, Inc. ako sprostredkovateľ. Upozornenia doručuje výrobca tvojho telefónu alebo prehliadača (Apple, Google, Mozilla alebo Microsoft), ich obsah je zašifrovaný.</p>
    <h3>Zdieľanie odkazom</h3><p>Keď zdieľaš zbierku, vznikne odkaz, ktorý ju celú obsahuje: tvoje meno, karty, počty a podľa tvojej voľby aj ceny a e-mail. Uvidí ju každý, kto odkaz má, a už odoslaný odkaz sa nedá vziať späť. E-maily priateľov pridávaj, len ak s tým súhlasia.</p>
    <h3>Príspevky na Instagram</h3><p>Obrázok aj video vzniknú v telefóne. Nikam sa neposielajú, kým ich nezdieľaš cez okno Zdieľať. Potom platia pravidlá aplikácie, ktorú si vyberieš. V príspevku je karta, podľa tvojej voľby cena, meno a profilovka, v šablóne Album aj ďalšie karty z tvojej zbierky.</p>
    <h3>Komu sa telefón pripája</h3><p>Aplikácia sťahuje údaje z GitHub Pages alebo Cloudflare (samotná aplikácia a ceny produktov), TCGdex (karty a ceny), Pokémon TCG API, Scrydex a TCGplayer (niektoré obrázky a logá), archív Rarebox na GitHube (staršie ceny edície, ktorej kartu otvoríš) a Frankfurter (kurz eura). Tieto služby vidia tvoju IP adresu a to, aký údaj si žiadaš, napríklad ktorú kartu. Riadia sa vlastnými pravidlami, môžu byť aj mimo EÚ.</p>
    <h3>Tvoje práva</h3><p>Máš právo na prístup k údajom, opravu, vymazanie, obmedzenie, prenos a námietku. Väčšinu vybavíš priamo v aplikácii: zobrazenie a prenos cez zálohu, vymazanie v časti Viac alebo vypnutím chatu. S otázkami sa ozvi na ${page('stránke projektu')}. Sťažnosť môžeš podať na Úrade na ochranu osobných údajov SR.</p>`],
  rights: ['Autorské práva', `
    <p><b>© ${APP.year} ${APP.author}. Všetky práva vyhradené.</b></p>
    <p>Názvy ${names('a')}, logá, vzhľad, texty a zdrojový kód tejto aplikácie patria autorovi v rozsahu, v akom ich chráni zákon. Bez jeho písomného súhlasu ich nemožno kopírovať, upravovať, šíriť ani komerčne využívať. To, že je kód viditeľný na internete, neznamená súhlas s jeho použitím.</p>
    <p>Autor si vyhradzuje práva na vyťažovanie textov a údajov z tejto aplikácie vrátane trénovania umelej inteligencie (čl. 4 ods. 3 smernice (EÚ) 2019/790).</p>
    <p>Kópiu aplikácie nahlás na ${page('stránke projektu')}.</p>
    <h3>Čo patrí iným</h3><p>Pokémon, názvy postáv, obrázky kariet a balení sú majetkom spoločností Nintendo, Creatures Inc., GAME FREAK inc. a The Pokémon Company. Aplikácia je neoficiálna, nie je s nimi spojená ani nimi schválená. Obrázky slúžia na rozpoznanie karty alebo produktu a na ukázanie tvojej zbierky. Príspevky zverejňuješ ty. Na reklamu alebo predaj v nich použi vlastnú fotku.</p>
    <p>Údaje a ceny: TCGdex, Cardmarket, TCGplayer, Pokémon TCG API, Scrydex, Frankfurter, ECB, Rarebox Price History (TCGCSV). Značky patria ich vlastníkom.</p>
    <h3>Použité súčasti</h3><p>Tesseract.js a Tesseract OCR (Apache 2.0), zxing-wasm (MIT) a zxing-cpp (Apache 2.0), písma Onest, Titan One a Jersey 15 (SIL Open Font License 1.1). Na ne sa vzťahujú ich vlastné licencie, ktoré sú priložené v priečinkoch vendor a fonts.</p>`],
});
const cs = () => ({
  terms: ['Podmínky používání', `
    <p>Platné od 2. ledna 2027. Aplikaci ${A} provozuje její autor ${APP.author} (dále „autor“). Dotazy a reklamace přijímá na ${page('stránce projektu')}. Při rozporu platí slovenské znění.</p>
    <h3>K čemu aplikace slouží</h3><p>${A} je bezplatný nástroj pro sběratele. Pomáhá rozpoznat karty a zapečetěné produkty, evidovat sbírku, sledovat orientační ceny a psát si s přáteli. Smíš ji používat k osobním, nekomerčním účelům.</p>
    <h3>Ceny jsou orientační</h3><p>Ceny pocházejí od třetích stran a předpokládají kartu v běžném dobrém stavu. Skutečná prodejní cena závisí na stavu, jazyku a poptávce. Rozpoznání karty může být chybné, proto si před prodejem nebo výměnou ověř edici a verzi. Údaje nejsou finančním ani investičním doporučením.</p>
    <h3>Chat s přáteli</h3><p>Chat je dobrovolný a zapínáš si ho sám nebo sama. Pokud je ti méně než 16 let, zapni si ho spolu s rodičem. Neposílej obsah, který je nezákonný, obtěžuje ostatní, je sexuální, nenávistný nebo podvodný, ani spam. Zprávy jsou zašifrované, autor je nevidí a neumí je kontrolovat. Člověka, který se chová nevhodně, odstraň a zablokuj v jeho profilu. Vážné případy nahlas policii a autorovi.</p>
    <h3>Výměny a prodej mezi uživateli</h3><p>Aplikace jen pomáhá domluvit se. Není tržištěm, nezprostředkovává platby ani doručení a autor není stranou žádné dohody. Výměnu nebo koupi si domlouváš přímo s druhou osobou a na vlastní odpovědnost. Pokud ti není 18 let, domluv se nejdřív s rodičem.</p>
    <h3>Tvoje sbírka a záloha</h3><p>Sbírka je uložená ve tvém telefonu. Za zálohu odpovídáš ty, ztracené údaje autor neumí obnovit. Záloha obsahuje i klíč k tvému chatu, proto ji nikomu neposílej.</p>
    <h3>Co není dovoleno</h3><p>Bez písemného souhlasu autora nesmíš:</p><ul>
      <li>kopírovat, upravovat, prodávat nebo pronajímat aplikaci ani její části,</li>
      <li>provozovat její kopii na jiné adrese nebo ji vložit do jiné stránky či aplikace,</li>
      <li>použít její kód, design, texty, loga nebo názvy ${names('a')} v jiném produktu,</li>
      <li>hromadně nebo automaticky stahovat její databáze a soubory pro rozpoznávání karet,</li>
      <li>používat její server z jiné aplikace nebo ho přetěžovat,</li>
      <li>odstranit údaje o autorovi nebo obcházet ochranu proti kopírování.</li></ul>
      <p>Nesmíš ji ani zneužívat k obtěžování ostatních nebo k přetěžování služeb, ze kterých čerpá údaje. Zákonné výjimky, které nejde smluvně vyloučit, tím nejsou dotčené.</p>
    <h3>Porušení podmínek</h3><p>Při porušení ti autor může používání aplikace nebo chatu zakázat, žádat odstranění kopie od provozovatele stránky nebo obchodu s aplikacemi a uplatnit nároky podle zákona.</p>
    <h3>Dostupnost a odpovědnost</h3><p>Aplikace se poskytuje tak, jak je, a autor ji může změnit nebo ukončit. Doručení zpráv a upozornění není zaručené. Autor neodpovídá za škodu způsobenou nepřesnou cenou, výpadkem nebo ztrátou údajů, v rozsahu, v jakém to zákon dovoluje. Tvoje práva spotřebitele tím nejsou dotčená.</p>
    <h3>Rozhodné právo</h3><p>Podmínky se řídí právem Slovenské republiky. Pokud žiješ v jiném státě EU, platí i ochrana spotřebitele tvého státu.</p>`],
  privacy: ['Ochrana soukromí', `
    <p><b>Stručně:</b> aplikace nemá reklamy ani sledování. Sbírka a fotky zůstávají ve tvém telefonu. Na server jde jen to, co potřebuje chat, a jen když si ho zapneš. Obsah zpráv je zašifrovaný a autor ho nepřečte.</p>
    <h3>Co je uložené v telefonu</h3><p>Karty, produkty, ceny a jejich historie, tvůj profil (jméno nebo přezdívka, profilovka, volitelný e-mail), nákupní ceny, jména a e-maily přátel, zprávy, vlastní fotky karet a nastavení. Vymažeš je v části Více nebo odstraněním aplikace.</p>
    <h3>Fotoaparát</h3><p>Obraz se zpracovává jen v telefonu a nikam se neposílá. Uloží se jen malý náhled karty nebo produktu, kterému v databázi chybí obrázek.</p>
    <h3>Chat a upozornění</h3><p>Když si chat zapneš, server v EU uchovává: náhodné číslo tvojí schránky, čísla schránek přátel, zašifrované zprávy, čas a druh zprávy (zpráva nebo nové karty) a pokud povolíš upozornění, adresu, na kterou je tvůj telefon přijímá. Nezná tvoje jméno, telefonní číslo ani e-mail. Seznam nových karet dostanou přátelé, jen když to zapneš.</p><p>Zprávy se ze serveru mažou po 30 dnech, celá schránka po roce nepoužívání nebo hned, když chat vypneš. Důvodem zpracování je poskytnutí služby, o kterou žádáš zapnutím chatu. Server provozuje Cloudflare, Inc. jako zpracovatel. Upozornění doručuje výrobce tvého telefonu nebo prohlížeče (Apple, Google, Mozilla nebo Microsoft), jejich obsah je zašifrovaný.</p>
    <h3>Sdílení odkazem</h3><p>Když sdílíš sbírku, vznikne odkaz, který ji celou obsahuje: tvoje jméno, karty, počty a podle tvojí volby i ceny a e-mail. Uvidí ji každý, kdo odkaz má, a už odeslaný odkaz nejde vzít zpět. E-maily přátel přidávej, jen pokud s tím souhlasí.</p>
    <h3>Příspěvky na Instagram</h3><p>Obrázek i video vzniknou v telefonu. Nikam se neposílají, dokud je nesdílíš přes okno Sdílet. Potom platí pravidla aplikace, kterou si vybereš. V příspěvku je karta, podle tvé volby cena, jméno a profilovka, v šabloně Album i další karty z tvé sbírky.</p>
    <h3>Ke komu se telefon připojuje</h3><p>Aplikace stahuje údaje z GitHub Pages nebo Cloudflare (samotná aplikace a ceny produktů), TCGdex (karty a ceny), Pokémon TCG API, Scrydex a TCGplayer (některé obrázky a loga), archiv Rarebox na GitHubu (starší ceny edice, jejíž kartu otevřeš) a Frankfurter (kurz eura). Tyto služby vidí tvoji IP adresu a to, jaký údaj žádáš, například kterou kartu. Řídí se vlastními pravidly, můžou být i mimo EU.</p>
    <h3>Tvoje práva</h3><p>Máš právo na přístup k údajům, opravu, výmaz, omezení, přenos a námitku. Většinu vyřídíš přímo v aplikaci: zobrazení a přenos přes zálohu, výmaz v části Více nebo vypnutím chatu. S dotazy se ozvi na ${page('stránce projektu')}. Stížnost můžeš podat u Úřadu na ochranu osobních údajů Slovenské republiky nebo u úřadu ve svém státě.</p>`],
  rights: ['Autorská práva', `
    <p><b>© ${APP.year} ${APP.author}. Všechna práva vyhrazena.</b></p>
    <p>Názvy ${names('a')}, loga, vzhled, texty a zdrojový kód této aplikace patří autorovi v rozsahu, v jakém je chrání zákon. Bez jeho písemného souhlasu je nelze kopírovat, upravovat, šířit ani komerčně využívat. To, že je kód viditelný na internetu, neznamená souhlas s jeho použitím.</p>
    <p>Autor si vyhrazuje práva na vytěžování textů a dat z této aplikace včetně trénování umělé inteligence (čl. 4 odst. 3 směrnice (EU) 2019/790).</p>
    <p>Kopii aplikace nahlas na ${page('stránce projektu')}.</p>
    <h3>Co patří jiným</h3><p>Pokémon, názvy postav, obrázky karet a balení jsou majetkem společností Nintendo, Creatures Inc., GAME FREAK inc. a The Pokémon Company. Aplikace je neoficiální, není s nimi spojená ani jimi schválená. Obrázky slouží k rozpoznání karty nebo produktu a k ukázání tvé sbírky. Příspěvky zveřejňuješ ty. Na reklamu nebo prodej v nich použij vlastní fotku.</p>
    <p>Údaje a ceny: TCGdex, Cardmarket, TCGplayer, Pokémon TCG API, Scrydex, Frankfurter, ECB, Rarebox Price History (TCGCSV). Značky patří jejich vlastníkům.</p>
    <h3>Použité součásti</h3><p>Tesseract.js a Tesseract OCR (Apache 2.0), zxing-wasm (MIT) a zxing-cpp (Apache 2.0), písma Onest, Titan One a Jersey 15 (SIL Open Font License 1.1). Vztahují se na ně jejich vlastní licence, přiložené ve složkách vendor a fonts.</p>`],
});
const en = () => ({
  terms: ['Terms of use', `
    <p>Valid from 2 January 2027. ${A} is run by its author ${APP.author} (the “author”). Send questions and complaints through the ${page('project page')}. If versions differ, the Slovak text applies.</p>
    <h3>What the app is for</h3><p>${A} is a free tool for collectors. It helps you recognise cards and sealed products, keep track of your collection, follow approximate prices and chat with friends. You may use it for personal, non-commercial purposes.</p>
    <h3>Prices are approximate</h3><p>Prices come from third parties and assume a card in ordinary good condition. The real selling price depends on condition, language and demand. A card may be recognised incorrectly, so check the set and version before you sell or trade. Nothing here is financial or investment advice.</p>
    <h3>Chat with friends</h3><p>Chat is optional and you turn it on yourself. If you are under 16, do it together with a parent. Do not send content that is illegal, harassing, sexual, hateful or fraudulent, and do not send spam. Messages are encrypted; the author cannot see or check them. If someone behaves badly, remove and block them in their profile. Report serious cases to the police and to the author.</p>
    <h3>Trades and sales between users</h3><p>The app only helps you reach an agreement. It is not a marketplace, it does not handle payment or delivery and the author is not a party to any deal. You arrange trades and purchases directly with the other person and at your own risk. If you are under 18, talk to a parent first.</p>
    <h3>Your collection and backup</h3><p>Your collection is stored on your phone. Backups are your responsibility; the author cannot restore lost data. A backup also contains the key to your chat, so do not send it to anyone.</p>
    <h3>What is not allowed</h3><p>Without the author’s written consent you may not:</p><ul>
      <li>copy, modify, sell or rent the app or its parts,</li>
      <li>run a copy at another address or embed it in another site or app,</li>
      <li>use its code, design, texts, logos or the names ${names('and')} in another product,</li>
      <li>download its databases and card recognition files in bulk or automatically,</li>
      <li>use its server from another app or overload it,</li>
      <li>remove author information or bypass copy protection.</li></ul>
      <p>You also may not use it to harass others or to overload the services it gets data from. Statutory exceptions that cannot be excluded by contract are not affected.</p>
    <h3>Breaking the terms</h3><p>If you break these terms, the author may stop you using the app or chat, ask a site host or app store to remove a copy and pursue claims under the law.</p>
    <h3>Availability and liability</h3><p>The app is provided as is and the author may change or end it. Delivery of messages and notifications is not guaranteed. To the extent the law allows, the author is not liable for damage caused by an inaccurate price, an outage or loss of data. Your consumer rights are not affected.</p>
    <h3>Governing law</h3><p>These terms are governed by the law of the Slovak Republic. If you live in another EU country, the consumer protection of your country applies too.</p>`],
  privacy: ['Privacy policy', `
    <p><b>In short:</b> no ads and no tracking. Your collection and photos stay on your phone. Only what chat needs goes to a server, and only if you turn chat on. Message content is encrypted and the author cannot read it.</p>
    <h3>What is stored on your phone</h3><p>Cards, products, prices and their history, your profile (name or nickname, picture, optional e-mail), purchase prices, friends’ names and e-mails, messages, your own card photos and settings. Delete them under More or by removing the app.</p>
    <h3>Camera</h3><p>Images are processed only on your phone and are not sent anywhere. Only a small preview is saved for a card or product that has no picture in the database.</p>
    <h3>Chat and notifications</h3><p>If you turn chat on, a server in the EU stores: a random number for your mailbox, your friends’ mailbox numbers, encrypted messages, the time and kind of each message (message or new cards) and, if you allow notifications, the address where your phone receives them. It does not know your name, phone number or e-mail. Friends get a list of your new cards only if you turn that on.</p><p>Messages are deleted from the server after 30 days, the whole mailbox after a year without use or immediately when you turn chat off. The reason for processing is to provide the service you ask for by turning chat on. The server is operated by Cloudflare, Inc. as a processor. Notifications are delivered by the maker of your phone or browser (Apple, Google, Mozilla or Microsoft) and their content is encrypted.</p>
    <h3>Sharing by link</h3><p>When you share your collection, the link contains all of it: your name, cards, quantities and, if you choose, prices and your e-mail. Anyone with the link can see it and a sent link cannot be taken back. Add friends’ e-mails only with their consent.</p>
    <h3>Instagram posts</h3><p>The image and the video are made on your phone. They are not sent anywhere until you share them through the Share window. After that, the rules of the app you choose apply. A post contains the card and, if you choose, the price, your name and picture. The Binder template also shows other cards from your collection.</p>
    <h3>Who your phone connects to</h3><p>The app downloads data from GitHub Pages or Cloudflare (the app itself and product prices), TCGdex (cards and prices), Pokémon TCG API, Scrydex and TCGplayer (some pictures and logos), the Rarebox archive on GitHub (older prices for the set whose card you open) and Frankfurter (euro exchange rate). These services see your IP address and what you request, for example which card. They follow their own rules and may be outside the EU.</p>
    <h3>Your rights</h3><p>You have the right to access, correct, delete, restrict, move and object to the use of your data. You can do most of it in the app: view and move data with a backup, delete it under More or by turning chat off. For questions use the ${page('project page')}. You can complain to the Slovak Office for Personal Data Protection or to the authority in your country.</p>`],
  rights: ['Copyright', `
    <p><b>© ${APP.year} ${APP.author}. All rights reserved.</b></p>
    <p>The names ${names('and')}, the logos, design, texts and source code of this app belong to the author to the extent the law protects them. They may not be copied, modified, distributed or used commercially without the author’s written consent. Code being visible on the internet does not mean consent to its use.</p>
    <p>The author reserves the rights to text and data mining of this app, including AI training (Art. 4(3) of Directive (EU) 2019/790).</p>
    <p>Report a copy of the app through the ${page('project page')}.</p>
    <h3>What belongs to others</h3><p>Pokémon, character names and pictures of cards and packaging are the property of Nintendo, Creatures Inc., GAME FREAK inc. and The Pokémon Company. This app is unofficial and is not affiliated with or approved by them. Pictures are used to recognise a card or product and to show your collection. You are the one publishing posts. For ads or sales, use your own photo in them.</p>
    <p>Data and prices: TCGdex, Cardmarket, TCGplayer, Pokémon TCG API, Scrydex, Frankfurter, ECB, Rarebox Price History (TCGCSV). Trademarks belong to their owners.</p>
    <h3>Components used</h3><p>Tesseract.js and Tesseract OCR (Apache 2.0), zxing-wasm (MIT) and zxing-cpp (Apache 2.0), the Onest, Titan One and Jersey 15 typefaces (SIL Open Font License 1.1). Their own licences apply and are included in the vendor and fonts folders.</p>`],
});
export const LEGAL = { sk, cs, en }[LANG]();

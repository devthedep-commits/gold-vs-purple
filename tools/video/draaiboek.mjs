// Draaiboek van de twee video's: wat komt er wanneer, met welke tekst. s = geel, em = paars.
const A8 = [0, 1, 2, 3, 4, 5, 6, 7], BN = ['PAWN BOSS', 'MAD BISHOP', 'SHERIFF HOOF', 'ROCK &amp; ROLLER', 'LADY VENOM', 'TICK TOCK', 'THE SHADOW', 'KING K.O.'];
/* uitsnede van de eigen koning, zodat de band goed te zien is */
const BAND = [.03, .262, .43, .2];
export const LANG = [
  { k: 'titel', sec: 4.2, n: A8.map(i => 'ko' + i + '.n'), h: 'Alles wat er veranderd is', p: 'Links oud, rechts nieuw. Alles is echt opgenomen in de game.', fx: 'sfx_title_slam' },

  { k: 'kaart', t: 'De eerste 30 seconden' },
  { k: 'paar', o: 'start.o', n: 'start.n', sec: 14.6, klok: { o: 'mijn', n: true, nav: 1 }, h: 'Meteen raak', p: ['Oud: titel, menu en een praatje. Je eerste zet komt pas na <em>13 seconden</em>.', 'Nieuw: je begint met een zet die raak is. In dezelfde tijd ligt de <s>eerste baas</s>.'], go: .25 },
  { k: 'solo', n: ['mis.n'], sec: 4.6, v: [.5], h: 'Mis? Geen straf', p: ['De allereerste klap mag misgaan. Dat kost geen hart, en de <s>hand</s> wijst meteen opnieuw.'], oud: false },

  { k: 'paar', o: 'begin.o', n: 'begin.n', sec: 9.4, klok: { o: 'mijn', n: 'mijn', van: .3 }, h: 'Sneller aan zet', p: ['Ken je de game al, dan valt het praatje weg. Van FIGHT tot je eerste zet duurt nu <s>ruim 2 seconden</s>.', 'Dat was <em>bijna 8</em>.'], go: .2 },

  { k: 'kaart', t: 'K.O. RUSH' },
  { k: 'solo', n: ['klap.n'], sec: 12.5, h: 'Een nieuw spel: elke goede zet is een klap', p: ['Zoek mat en je koning slaat.', 'Acht bazen, drie levens en een klok.'] },
  { k: 'rooster', n: ['stukp.n', 'stukn.n', 'stukb.n', 'stukr.n', 'stukq.n'], l: ['PION', 'PAARD', 'LOPER', 'TOREN', 'DAME'], rij: 5, bw: 324, y: 196, snede: [0, 0, 1, 1], sec: 1.6, v: .3, h: 'Elk stuk slaat op zijn eigen manier', g: .8 },
  { k: 'rooster', n: A8.map(i => 'baas' + i + '.n'), l: BN, sec: 1.7, h: 'Fout? Dan slaat de baas terug', g: .7 },
  { k: 'rooster', n: A8.map(i => 'ko' + i + '.n'), l: BN, sec: 2.9, v: [0, 0, 0, 0, 0, 0, 0, 1.85], h: 'En elke baas gaat anders neer', g: .7 },
  { k: 'rooster', n: A8.map(i => 'band' + (i + 1) + '.n'), l: ['GEEL', 'ORANJE', 'GROEN', 'BLAUW', 'PAARS', 'BRUIN', 'ZWART', 'GOUD'], snede: BAND, sec: 2.3, h: 'Je koning verdient zijn banden', g: .7 },
  { k: 'solo', n: ['hoek.n', 'super.n'], l: ['IN DE HOEK', 'SUPER'], sec: 7, v: [1.6, 0], h: 'Keuzes en beloning', p: ['Na elke baas kies je <s>een van twee hulpjes</s>. De volgende baas komt intussen al binnen, dus je kunt meteen door.', 'Snel raak is dubbel. Vijf keer raak vult de meter voor een <s>super</s>.'], g: [.6, .6] },
  { k: 'solo', n: ['eindrush.n'], sec: 5.2, v: [.9], h: 'Verloren? Nog een keer', p: ['Je ziet je <s>band</s>, de klap die je miste en hoeveel bazen je nodig hebt voor de volgende band.'] },
  { k: 'solo', n: ['kampioen.n', 'schim.n'], l: ['KAMPIOEN', 'TEGEN EEN VRIEND'], sec: 7, v: [1.2, 0], h: 'Om voor terug te komen', p: ['Versla King K.O. en de <s>riem</s> is van jou. Daarna komen ze terug voor <s>revanche</s>.', 'Stuur een link en een vriend speelt tegen <s>jouw score</s>, met dezelfde stellingen.'], g: [.8, .3] },

  { k: 'kaart', t: 'Samen op een telefoon' },
  { k: 'solo', n: ['duel.n', 'riem.n'], l: ['FACE OFF', 'DE RIEM'], sec: 8.5, v: [.3, 0], h: 'Tegenover elkaar', p: ['Dezelfde stelling voor allebei. Wie het eerst mat ziet, slaat.', 'Wie twee rondes wint, krijgt de <s>riem</s>.'], g: [.8, .3] },
  { k: 'solo', n: ['voorsprong.n'], sec: 3.8, h: 'Eerlijk tegen een beginner', p: ['Met een knop geef je de ander <s>extra levens</s>.'] },

  { k: 'kaart', t: 'Elke dag een gevecht' },
  { k: 'solo', n: ['dagmenu.n', 'daguit.n'], l: ['AFFICHE', 'UITSLAG'], sec: 8, v: [0, .2], h: 'TODAY\'S FIGHT', p: ['Elke dag tien rondes, voor iedereen <s>dezelfde</s>.', 'Een poging per ronde. Je kaart kun je delen.'], g: [.3, .8] },

  { k: 'kaart', t: 'De gewone partij' },
  { k: 'paar', o: 'vechters.o', n: 'vechters.n', sec: 7.4, vo: 1.7, vn: 1.7, h: 'De koningen vechten mee', p: ['Elk stuk dat je slaat is nu een klap in de ring. Een dame komt harder aan dan een pion.', 'Het bord zelf bleef zoals het was.'] },
  { k: 'paar', o: 'tik.o', n: 'tik.n', sec: 3.6, h: 'Geen tik meer kwijt', p: ['Tik je terwijl de ander nog bezig is, dan ging die tik verloren. Nu staat je stuk <s>klaar</s>.'] },
  { k: 'paar', o: 'pijl.o', n: 'pijl.n', sec: 4.6, h: 'Uitleg na een fout', p: ['Een <s>pijl</s> laat zien wat beter was, en de uitleg blijft staan tot je volgende zet.', 'Het spel kijkt nu twee keer voor het iets zegt. Onterechte kritiek op 300 zetten: van <em>16</em> naar <s>1</s>. En het woord past bij wat de zet kost.'] },
  { k: 'paar', o: 'hint.o', n: 'hint.n', sec: 3.2, h: 'Duidelijke hint', p: ['Nu zie je ook <s>waar</s> het stuk naartoe moet.'] },
  { k: 'solo', n: ['laatste.n'], sec: 5.4, h: 'De laatste klap', p: ['Kun je mat zetten, dan zakt je koning door zijn knieën en staat er <s>LAST HIT</s>. Alleen op niveau 1 en 2, zodat een beginner zijn kans ziet.'], oud: 'GEEN SEINTJE' },
  { k: 'paar', o: 'pat.o', n: 'pat.n', sec: 5.6, h: 'Winst niet weggeven', p: ['Zou je per ongeluk gelijkspel maken, dan vraagt de game nu eerst of je het <s>zeker weet</s>.'] },
  { k: 'paar', o: 'rust.o', n: 'rust.n', sec: 5.8, vo: .6, vn: .6, h: 'NORMAL is gewoon schaken', p: ['Midden in een partij ging er een <em>gesprek</em> over het hele bord. Nu valt alleen de stempel en speel je <s>door</s>.', 'In CHAOS praten ze nog wel.'] },
  { k: 'paar', o: 'klok.o', n: 'klok.n', sec: 5.2, h: 'Het bord blijft vrij', p: ['In partijen met een klok vielen stempels over het bord. Nu staan ze <s>ernaast</s>.'] },
  { k: 'paar', o: 'spring.o', n: 'spring.n', sec: 6, h: 'Het bord springt niet meer', p: ['Bij een langere tekst schoof het bord omhoog, tot 25 beeldpunten. Nu staat het <s>stil</s>.'] },
  { k: 'solo', n: ['rokade.n', 'verder.n'], l: ['ROKEREN', 'OPEN PARTIJ'], sec: 4.4, h: 'Het doet wat je verwacht', p: ['Tik op je koning en dan op je toren, en je <s>rokeert</s>.', 'Een partij die nog openstaat, zie je in het menu. Je gaat verder waar je <s>gebleven was</s>.'], g: [.3, .3], oud: false },
  { k: 'solo', n: ['handdoek.n', 'zetten.n'], l: ['THE TOWEL', 'MOVE LIST'], sec: 6.6, v: [.2, 0], h: 'Opgeven en verzamelen', p: ['Sta je hopeloos achter, dan gooi je de <s>handdoek</s> in de ring.', 'Elk mooi matpatroon komt op je lijst. Er zijn er <s>18</s>.'], g: [.8, 0] },

  { k: 'kaart', t: 'Chaos' },
  { k: 'paar', o: 'trein.o', n: 'trein.n', sec: 6, so: [[200, 1], [160, 2.4]], klok: { o: 'klaar', n: 'klaar', van: .2 }, h: 'Kortere onderbrekingen', p: ['Ken je een gebeurtenis al, dan duurt hij nu gemiddeld <s>3,6 seconden</s>. Dat was <em>11,1</em>.', 'Ook de eerste keer is het praatje korter. De oude versie spoelt hier even door.'] },
  { k: 'paar', o: 'reus.o', n: 'reus.n', sec: 6.8, h: 'De reuzenkoning in beeld', p: ['Hij stond half achter de balk. Nu neemt hij de plek van de vechters in en is hij <s>helemaal te zien</s>.'] },
  { k: 'solo', n: ['bonus.n'], sec: 5, h: 'Maak het af', p: ['Sta je gewonnen, dan telt de slotbonus terug. Hoe sneller mat, hoe meer punten.'] },

  { k: 'kaart', t: 'Het einde' },
  { k: 'paar', o: 'slot.o', n: 'slot.n', sec: 10.4, so: [[440, 1], [184, 3.2]], klok: { o: 'eind', n: 'eind', van: .56 }, h: 'Van mat naar de uitslag', p: ['Oud: <em>17 seconden</em> wachten, met twee keer CHECKMATE.', 'Nieuw: één klap, één afmaker en na <s>7 seconden</s> kun je weer.'] },
  { k: 'paar', o: 'verlies.o', n: 'verlies.n', sec: 6, vo: 16.65, vn: 8.7, h: 'Doorgaan na verlies', p: ['CONTINUE telde af en deed <em>niets</em>.', 'Nu sta je echt weer op, tegen een baas die zijn <s>schade houdt</s>. Hier vecht hij zonder dame.'] },
  { k: 'paar', o: 'einde.o', n: 'einde.n', sec: 3.2, h: 'De uitslag past altijd', p: ['Op een kleine telefoon vielen de onderste knoppen <em>buiten beeld</em>. Nu past alles, ook gekanteld.'] },
  { k: 'paar', o: 'door.o', n: 'door.n', sec: 3.6, vo: .4, vn: .4, h: 'Meteen door', p: ['Na een hi-score stond je in de HALL OF FAME met alleen een <em>pijl terug</em>. Nu brengt <s>NEXT ROUND</s> je meteen naar de volgende partij.'] },
  { k: 'paar', o: 'gelijk.o', n: 'gelijk.n', sec: 2.8, h: 'Gelijkspel met reden', p: ['Er stond alleen DRAW. Nu lees je <s>waarom</s>: hier zijn er te weinig stukken over om te winnen.'] },

  { k: 'kaart', t: 'De toren' },
  { k: 'paar', o: 'torenin.o', n: 'torenin.n', sec: 5.6, vo: .4, vn: .4, h: 'Een knop minder', p: ['Oud: na de plattegrond nog een scherm met <em>twee knoppen</em>.', 'Nieuw: de baas komt op en het gevecht <s>begint vanzelf</s>.'] },
  { k: 'paar', o: 'kamer.o', n: 'kamer.n', sec: 5, h: 'Vechten in zijn kamer', p: ['Elke baas heeft nu zijn <s>eigen ruimte</s> achter het bord, en zijn naam past helemaal.'] },
  { k: 'solo', n: ['toren.n'], sec: 5.4, h: 'Later verder', p: ['Een torengevecht blijft bewaard, per verdieping. Ook de <s>truc</s> waar de baas mee bezig was.', 'Eerst was je het kwijt als je de pagina sloot.'], oud: 'GEVECHT KWIJT' },

  { k: 'kaart', t: 'Tegenstanders' },
  { k: 'paar', o: 'handen.o', n: 'handen.n', sec: 4.8, h: 'Niveau 4 in drie stappen', p: ['Versla hem en hij gaat van <s>één hand</s> op zijn rug naar twee, en dan naar NO MERCY. Te makkelijk? <s>Tik nog eens op 4</s>.', 'Oud: meteen op <em>volle kracht</em>.'] },
  { k: 'cijfers', sec: 6.5, h: 'Wie wint er tegen de computer?', r: [['Beginner tegen niveau 1', 0, 100, '0%', '100%', 100], ['Hobbyspeler tegen niveau 2', 0, 86, '0%', '86%', 100], ['Clubspeler tegen niveau 3', 7, 50, '7%', '50%', 100], ['Vreemde zetten per partij', 1.6, .4, '1,6', '0,4', 1.8], ['Koning loopt zomaar het bord op', 8.9, 2, '9 van de 100', '2 van de 100', 12], ['Koning staat na 15 zetten veilig', 39, 58, '39 van de 100', '58 van de 100', 100]], voet: 'BOVENSTE DRIE: NAGEBOOTSTE SPELERS, 12 TOT 14 PARTIJEN PER REGEL' },
  { k: 'trap', sec: 7, h: 'Hij groeit met je mee', p: 'Win je twee keer achter elkaar, dan wordt hij een stapje sterker. Verlies je, dan gaat hij terug.', o: [['2', 975], ['3', 1590], ['4', 2600, 'VOL']], n: [['2', 1030], ['2', 1250], ['2', 1420], ['3', 1530], ['3', 1750], ['4', 1950, '1 HAND'], ['4', 2200, '2 HANDEN'], ['4', 2600, 'VOL']], voet: 'SPEELSTERKTE GESCHAT IN PARTIJEN TEGEN EEN SCHAAKPROGRAMMA. VOLLE KRACHT IS NIET GEMETEN' },

  { k: 'kaart', t: 'Menu' },
  { k: 'paar', o: 'titel.o', n: 'titel.n', sec: 5, h: 'Het titelscherm leeft', p: ['Je ziet meteen waar het om gaat: twee koningen die <s>vechten</s>.'] },
  { k: 'solo', n: ['weinig.n'], sec: 3, h: 'Een rustig eerste menu', p: ['Wie nog niet speelde, ziet alleen de <s>spellen</s>. De rest komt na je eerste partij.'], oud: 'METEEN ACHT KNOPPEN' },
  { k: 'paar', o: 'menu.o', n: 'menu.n', sec: 5.4, h: 'Alles op een plek', p: ['K.O. RUSH staat bovenaan, met <s>FACE OFF</s> voor twee spelers eronder en TODAY\'S FIGHT ernaast.', 'De menukaart onthoudt wat je <s>het laatst</s> speelde.'] },

  { k: 'paar', o: 'lijn.o', n: 'lijn.n', sec: 7.4, vo: 2.2, vn: 2.2, h: 'Het dagspel legt zich uit', p: ['De regels staan er nu echt: jij zet, zij stappen, bewaak de <s>rode rij</s>.', 'Bij je eerste zet zie je waar je dame heen kan.'] },

  { k: 'kaart', t: 'Geluid' },
  { k: 'geluid', o: 'geluid.o', n: 'geluid.n', sec: 7.6, h: 'Elk stuk klinkt anders', p: 'Eerst hoor je oud, dan nieuw. Oud: elke slag hetzelfde, en bij veel tegelijk kraakt het. Nieuw: zwaarder stuk, zwaardere klap, zonder kraken.', m: [[.3, 'PION'], [1.2, 'PAARD'], [2.1, 'TOREN'], [3, 'DAME'], [4.4, 'ALLES TEGELIJK'], [6, 'KNOCK-OUT']] },

  { k: 'kaart', t: 'Op elk scherm' },
  { k: 'breed', n: ['bureau.o', 'bureau.n'], l: ['OUD', 'NIEUW'], v: [1.7, 1.7], sec: 5, h: 'Computer', p: ['Links en rechts van het bord was leeg. Nu staan daar de twee vechters.'] },
  { k: 'breed', n: ['bureaurush.n'], l: ['NIEUW'], sec: 5.5, bw: 1160, h: 'K.O. RUSH op groot scherm', p: ['Het bord links, de ring rechts. Muis en toetsenbord werken.'] },
  { k: 'breed', n: ['kantel.o', 'kantel.n'], l: ['OUD', 'NIEUW'], v: [1.7, 1.7], sec: 4.2, h: 'Gekantelde telefoon', p: ['Naast het bord staan nu de twee vechters.'] },
  { k: 'breed', n: ['kleinkantel.o', 'kleinkantel.n'], l: ['OUD', 'NIEUW'], sec: 2.6, h: 'Kleine telefoon, gekanteld', p: ['Hier was het bord <em>niet te zien</em>. Nu vult het de <s>hele hoogte</s>.'] },
  { k: 'paar', o: 'tabpot.o', n: 'tabpot.n', sec: 4.4, vo: 1.7, vn: 1.7, maat: 'tablet', h: 'Tablet', p: ['Ook hier staan de vechters nu boven het bord.'] },
  { k: 'solo', n: ['tablet.n'], sec: 4, h: 'K.O. RUSH op een tablet', p: ['Het spel vult het hele scherm.'] },

  { k: 'kaart', t: 'Techniek' },
  { k: 'paar', o: 'laden.o', n: 'laden.n', sec: 4.8, so: [[250, 2], [165, 1]], sn: [[250, 2], [165, 1]], h: 'Trage verbinding', p: ['Oud: een <em>leeg bord</em> dat niets doet, en dan pas de titel.', 'Nieuw: een balk die laat zien hoe ver hij is, en daarna kun je meteen <s>slaan</s>. De rest laadt terwijl je speelt.'] },
  { k: 'paar', o: 'boor.o', n: 'boor.n', sec: 4, h: 'Rustiger licht', p: ['Geen scène flitst nog meer dan <s>drie keer per seconde</s>, de grens voor mensen die slecht tegen flitsen kunnen.'] },
  { k: 'solo', n: ['verkeer.n'], sec: 4.2, h: 'Nooit een lege ring', p: ['Is een baas nog aan het laden, dan laat hij dat weten.'], oud: false },
  { k: 'cijfers', sec: 9, h: 'Gemeten', r: [['Openen tot je eerste zet', 13.4, 1.2, '13 s', '1,2 s'], ['Van PLAY tot je eerste zet', 9.5, 3.4, '9,5 s', '3,4 s'], ['Van mat tot de uitslag', 17, 7.3, '17 s', '7,3 s'], ['Gemiddelde gebeurtenis in Chaos', 11.1, 3.6, '11,1 s', '3,6 s'], ['Geladen na de eerste tik', 3551, 2260, '3,6 MB', '2,3 MB'], ['Velden achter een stempel', 32, 0, '32', '0'], ['Gekraak bij een knock-out', 167, 0, '167 pieken', '0']], voet: 'EIGEN METINGEN OP EEN TELEFOONSCHERM VAN 390 BIJ 844, 4G NAGEBOOTST' },
  { k: 'lijst', sec: 9.5, h: 'En verder in de partij', l: ['Je winst blijft staan, ook als je de pagina meteen na mat sluit.', 'Herlaad je midden in een zet, dan is die zet bewaard.', 'Snel doortikken koopt of kiest niets meer per ongeluk.', 'Een tweede vinger op het bord doet geen zet meer.', 'UNDO neemt ook de bonus van die zet terug.', 'Weglopen uit een verloren partij kost je reeks.', 'CONTINUE werkt nu ook in de toren.', 'De hint rekent altijd op volle kracht.', 'Een gemist mat wordt nu genoemd, met de pijl erbij.', 'GREAT krijg je alleen nog voor een zet die het verdient.', 'De tweede tik sluit een hele praatscene af.', 'Een scene wacht tot je vinger van het scherm is.', 'Ken je een scene al, dan zie je de korte versie.', 'De stukken van Sheriff Hoof lijken niet meer op de jouwe.'] },
  { k: 'lijst', sec: 9.5, h: 'En verder eromheen', l: ['Alle 1.122 puzzels zijn nagekeken, tien met twee oplossingen zijn eruit.', 'De eerste keer legt K.O. RUSH uit wat een snelle klap oplevert.', 'Na een misser staat er in gewone woorden wat er misging.', 'Zit je vast in K.O. RUSH, dan wijst hij na 12 seconden het stuk aan.', 'Elke baas heeft nu zes teksten in plaats van twee.', 'Kleine letters in winkel, scorelijst en stickers zijn groter.', 'Cijfers en letters langs het bord zijn beter leesbaar.', 'Het grote BLUNDER-bord valt niet meer na elke fout.', 'Valt de verbinding weg, dan speel je gewoon door.', 'Achter een open venster is niets meer aan te tikken.', 'De uitslag van FACE OFF en TODAY\'S FIGHT kun je sturen.', 'Wie al speelde houdt zijn scores, munten, stickers en toren.', 'De statistieken tellen de nieuwe spellen mee.', 'Muis, toetsenbord en schermlezer werken in alle spellen.'] },
  { k: 'titel', sec: 3.6, n: A8.map(i => 'ko' + i + '.n'), h: 'Er staat nog niets live', p: 'Jij beslist na deze video en de speelbare versie.', lh: 240 },
];
export const KORT = [
  { k: 'titel', sec: 2.4, n: A8.map(i => 'ko' + i + '.n'), h: 'De grootste verbeteringen', p: 'Links oud, rechts nieuw.', fx: 'sfx_title_slam' },
  { k: 'paar', o: 'start.o', n: 'start.n', sec: 9, vo: 0, vn: 0, klok: { o: 'mijn', n: true, nav: 1 }, kop: 'DE EERSTE SECONDEN', h: 'Meteen raak', p: ['Oud: je eerste zet komt na <em>13 seconden</em>.', 'Nieuw: in dezelfde tijd ligt de <s>eerste baas</s>.'], go: .2 },
  { k: 'solo', n: ['klap.n'], sec: 6.5, v: [.6], kop: 'NIEUW SPEL', h: 'K.O. RUSH', p: ['Elke goede zet is een klap.', 'Acht bazen, drie levens en een klok.'] },
  { k: 'rooster', n: ['stukp.n', 'stukn.n', 'stukb.n', 'stukr.n', 'stukq.n'], l: ['PION', 'PAARD', 'LOPER', 'TOREN', 'DAME'], rij: 5, bw: 324, y: 196, snede: [0, 0, 1, 1], sec: 1.5, v: .4, kop: 'K.O. RUSH', h: 'Elk stuk slaat anders', g: .8 },
  { k: 'rooster', n: A8.map(i => 'baas' + i + '.n'), l: BN, sec: 1.7, kop: 'K.O. RUSH', h: 'Elke baas slaat anders terug', g: .7 },
  { k: 'rooster', n: A8.map(i => 'ko' + i + '.n'), l: BN, sec: 2.9, v: [0, 0, 0, 0, 0, 0, 0, 1.85], kop: 'K.O. RUSH', h: 'En gaat anders neer', g: .7 },
  { k: 'rooster', n: A8.map(i => 'band' + (i + 1) + '.n'), l: ['GEEL', 'ORANJE', 'GROEN', 'BLAUW', 'PAARS', 'BRUIN', 'ZWART', 'GOUD'], snede: BAND, sec: 2, kop: 'K.O. RUSH', h: 'Je koning verdient zijn banden', g: .7 },
  { k: 'solo', n: ['super.n', 'kampioen.n'], l: ['SUPER', 'KAMPIOEN'], sec: 5.5, v: [.5, 2], kop: 'K.O. RUSH', h: 'Om door te blijven gaan', p: ['Vul de meter voor een <s>super</s>.', 'Versla King K.O. en de <s>riem</s> is van jou.'], g: [.5, .6] },
  { k: 'solo', n: ['duel.n', 'riem.n'], l: ['FACE OFF', 'DE RIEM'], sec: 7, v: [1, .4], kop: 'SAMEN', h: 'Twee spelers, een telefoon', p: ['Dezelfde stelling. Wie het eerst mat ziet, slaat.'], g: [.8, .3] },
  { k: 'solo', n: ['dagmenu.n', 'daguit.n'], l: ['AFFICHE', 'UITSLAG'], sec: 5, v: [.4, 1.4], kop: 'ELKE DAG', h: 'TODAY\'S FIGHT', p: ['Tien rondes, voor iedereen <s>dezelfde</s>.'], g: [.3, .8] },
  { k: 'paar', o: 'vechters.o', n: 'vechters.n', sec: 6, vo: 1.7, vn: 1.7, kop: 'DE GEWONE PARTIJ', h: 'De koningen vechten mee', p: ['Elk stuk dat je slaat is nu een klap.'] },
  { k: 'paar', o: 'trein.o', n: 'trein.n', sec: 4.6, so: [[150, 1], [126, 3.3]], klok: { o: 'klaar', n: 'klaar', van: .2 }, kop: 'CHAOS', h: 'Minder wachten', p: ['Ken je een gebeurtenis, dan duurt hij <s>3,6</s> in plaats van <em>11,1 seconden</em>.'] },
  { k: 'paar', o: 'slot.o', n: 'slot.n', sec: 8.6, so: [[330, 1], [186, 3.9]], klok: { o: 'eind', n: 'eind', van: .56 }, kop: 'HET EINDE', h: 'Van mat naar de uitslag', p: ['Van <em>17</em> naar <s>7 seconden</s>.'] },
  { k: 'breed', n: ['bureaurush.n'], l: ['NIEUW'], sec: 4, kop: 'OP ELK SCHERM', h: 'Ook op de computer', p: ['Het bord links, de ring rechts.'] },
  { k: 'breed', n: ['kleinkantel.o', 'kleinkantel.n'], l: ['OUD', 'NIEUW'], sec: 2.9, kop: 'OP ELK SCHERM', h: 'Kleine telefoon, gekanteld', p: ['Het bord was <em>niet te zien</em>. Nu vult het de <s>hele hoogte</s>.'] },
  { k: 'cijfers', sec: 5.5, kop: 'GEMETEN', h: 'Alles gaat vlotter', r: [['Openen tot je eerste zet', 13.4, 1.2, '13 s', '1,2 s'], ['Van PLAY tot je eerste zet', 9.5, 3.4, '9,5 s', '3,4 s'], ['Van mat tot de uitslag', 17, 7.3, '17 s', '7,3 s'], ['Gemiddelde gebeurtenis in Chaos', 11.1, 3.6, '11,1 s', '3,6 s'], ['Geladen na de eerste tik', 3551, 2260, '3,6 MB', '2,3 MB']], voet: 'EIGEN METINGEN OP EEN TELEFOONSCHERM VAN 390 BIJ 844, 4G NAGEBOOTST' },
  { k: 'titel', sec: 3.2, n: A8.map(i => 'ko' + i + '.n'), h: 'Er staat nog niets live', p: 'Jij beslist.', lh: 260 },
];
/* klein stukje om de opmaak te bekijken */
export const TEST = [
  { k: 'kaart', t: 'De eerste 30 seconden' },
  { k: 'rooster', n: ['stukp.n', 'stukn.n', 'stukp.n', 'stukn.n', 'stukp.n'], l: ['PION', 'PAARD', 'LOPER', 'TOREN', 'DAME'], rij: 5, bw: 330, y: 330, sec: 1.2, v: .6, h: 'Elk stuk slaat op zijn eigen manier', g: .8 },
  { k: 'paar', o: 'slot.o', n: 'slot.o', sec: 2, so: [[60, 1], [60, 3.2]], klok: { o: 'eind', n: 'eind', van: .56 }, h: 'Van mat naar de uitslag', p: ['Oud: <em>17 seconden</em> wachten, met twee keer CHECKMATE.', 'Nieuw: één klap, één afmaker en na <s>7 seconden</s> kun je weer.'] },
  { k: 'cijfers', sec: 2, h: 'Gemeten', r: [['Openen tot je eerste zet', 13.4, 1.2, '13 s', '1,2 s'], ['Van PLAY tot je eerste zet', 9.5, 3.4, '9,5 s', '3,4 s'], ['Van mat tot de uitslag', 17, 7.3, '17 s', '7,3 s'], ['Gemiddelde gebeurtenis in Chaos', 11.1, 3.6, '11,1 s', '3,6 s'], ['Geladen na de eerste tik', 3551, 2260, '3,6 MB', '2,3 MB'], ['Velden achter een stempel', 32, 0, '32', '0'], ['Gekraak bij een knock-out', 167, 0, '167 pieken', '0']], voet: 'EIGEN METINGEN OP EEN TELEFOONSCHERM VAN 390 BIJ 844, 4G NAGEBOOTST' },
  { k: 'geluid', o: 'geluid.o', n: 'geluid.o', sec: 2, h: 'Elk stuk klinkt anders', p: 'Eerst hoor je oud, dan nieuw. Oud: elke slag hetzelfde, en bij veel tegelijk kraakt het. Nieuw: zwaarder stuk, zwaardere klap, zonder kraken.', m: [[.3, 'PION'], [1.2, 'PAARD']] },
  { k: 'solo', n: ['stukp.n', 'stukn.n'], l: ['IN DE HOEK', 'SUPER'], sec: 1, h: 'Keuzes en beloning', p: ['Na elke baas kies je <s>een van twee hulpjes</s>, zoals extra kracht of een extra hart.', 'Snel raak is dubbel. Vijf keer raak vult de meter voor een <s>super</s>.'] },
  { k: 'solo', n: ['stukp.n'], sec: 1, h: 'Een nieuw spel: elke goede zet is een klap', p: ['Zoek mat en je koning slaat.', 'Acht bazen, drie levens en een klok.'] },
  { k: 'titel', sec: 1, n: ['stukp.n', 'stukn.n', 'stukp.n', 'stukn.n', 'stukp.n', 'stukn.n', 'stukp.n', 'stukn.n'], h: 'Alles wat er veranderd is', p: 'Links oud, rechts nieuw. Alles is echt opgenomen in de game.' },
];

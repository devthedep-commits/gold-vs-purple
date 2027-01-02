# CHECK ATTACK (heette eerst Gold vs Purple) — arcade chess

Arcade-schaakspel in retro-vechtspelstijl (inspiratie: arcadematechess.com, TikTok "arcade chess"-video's).
Speler (goud, wit) tegen Mat-Bot (paars, zwart). Live: https://gold-vs-purple.vercel.app

## Werkafspraken
- Communiceer in het Nederlands met de eigenaar: direct, kort, geen AI-taal.
- **Alle tekst in de game is Engels** (callouts, knoppen, voice lines).
- Bouw een nieuw visueel onderdeel eerst als ontwerp (de eigenaar kiest uit varianten in het Claude Design-canvas
  "Gold vs Purple – screens", borden 1–26), daarna pas in de game. Vraag bij twijfel.
- Commit en push naar `main` pas als de eigenaar dat wil; daarna live checken.

## Structuur
- `public/index.html` — de hele game, één bestand (~1000 regels, HTML+CSS+JS, chess.js 0.10.3 via cdnjs).
  Het script staat in een block scope `{ ... }`; variabelen zijn dus niet globaal. Voor tests met Playwright:
  maak een kopie en zet vlak voor de sluitende `}` iets als `window.__x={...}` om interne functies te bereiken.
- `public/ko-engine.js` — eigen schaakcomputer van King K.O. (Web Worker, zelf geschreven, geen GPL-code), niveaus in `LV` in index.html.
  Het spel in de browser gebruikt geen Stockfish meer; `public/engine/` wordt bij de build nog gemaakt voor oude open tabbladen en hoort niet in de app.
  Stockfish draait alleen nog op de server voor het beoordelen van zetten (`api/classify`).
- `public/audio/*.mp3` — 101 bestanden, gemaakt met ElevenLabs (stem "Arcade Announcer", Eleven v4):
  `op_*` openingsnamen (25), `sfx_*` effecten (27), `vo_*` voice lines (49).
- `api/` — Vercel-functions: `classify` (Stockfish 19 lite + regels uit schaakroute → brilliant/great/best/…/blunder),
  `game` (start/einde partij, opslag in Supabase), `health`. Zie README.md.
- `lib/` — engine, evaluatie, classificatie (GPL, uit schaakroute `src/lib/review.ts`), Supabase-client.
- `db/schema.sql` — Supabase-tabellen `gvp_evals`, `gvp_games`, `gvp_moves` (RLS dicht, alleen via `gvp_*`-functies).
- `tools/attack-frames/` — render-script voor stilstaande frames van de aanvalsscènes (zie onder).

## Deploy
Vercel-project `gold-vs-purple` (team `team_UjsaEG1kQksobdRLBYROmmgQ`), build `npm run build`
(kopieert de Stockfish-engine naar `public/engine/`), output `public/`. Push naar `main` = production deploy;
start anders handmatig een deploy vanuit `main`. Env: `SUPABASE_URL`, `SUPABASE_KEY`.
De game praat met `/api/*` op dezelfde host (op een andere host valt hij terug op gold-vs-purple.vercel.app).

## Belangrijke systemen in index.html
- **Callouts: één per zet.** `openSlot/closeSlot/flushSlot/dropSlot` + prioriteitenmap `PRI`. `callout()` buffert
  zolang een slot open is; late callouts worden gedropt (`spent`). Backend GREAT MOVE = 90, heuristisch = 65.
- **Achtergrond:** `SCN` (sunset/storm/night/inferno/neon/gold), `bgCache(scene)` gecachete lagen,
  `floorFrame(k,i)` met `FLN=96` en een periode van 2 rijen (anders springt het schaakbordpatroon bij de loop).
- **Audio:** `audPreload`, `playBuf`, `SFXF`-map (buffer of synth-fallback), `VO`-map van genormaliseerde tekst
  naar bestand, `say()` → wachtrij `voQ` met ducking; `sayFile` wacht tot 2,5 s op de buffer, geen TTS-fallback.
- **Muziek:** chiptune-sequencer, tracks `TR.cab/fight/tension`; `musPlay`, `musStop`, `musMood`, `musDuck`, `musSting`.
- **Eindscherm (variant A):** `#end` met ids eRnd, eT, eP, eF1/eF2, eRk (rang S≥90 A≥80 B≥70 C≥55 D), eS, eM, eB…
  Knop "NEXT ROUND"/"REMATCH" zonder pijltje.
- **Dialoog-cutscenes:** `playCut(steps,done)`, `cutIntro` (A CHALLENGER APPEARS), `cutQueen`, `cutDown`;
  elk max 1× per partij (`fired.cutQ`, `fired.cutD`).
- **Aanvalsscènes:** `<canvas id="cs">`, `playCS({att:{t,c},vic:{t,c},hits,ko},done)`, `csIdle()`, `csN`.
  Max **3 per partij**: 2 via `csCapture(mv)` (damenslag of slag met schaak), 1 gereserveerd voor de matzet in
  `end()` (60 HITS, K.O.!). Mat-Bot wacht met `await csIdle()`. Tikken = overslaan.
  HITS-tiers: <10 COMBO, <25 HOT, <45 BLAZING, anders INFERNO. Hits per geslagen stuk: p 8, n/b 18, r 30, q 50.
- **Big events + punten** (blok `BIG EVENTS + PUNTEN`, ontwerp op canvasborden 15–17): `EVS` per partij (`evReset` in `newGame`).
  Na elke zet van King K.O. kijkt `evTurn()`/`evDue()` of er iets komt: vanaf zet 7, daarna om de 8–10 zetten, max 3 per partij, één van
  meteor, swap, skydrop, blackout, bounty, coin, chal (elk max 1× per partij); sudden death vanaf zet 18 als de klok aan staat.
  `evMove(mv,who)` aan het eind van `play()` regelt pakken (kist/munt/bounty), opdrachten en tellers. Punten via `evAdd` (teller `#evHud`),
  ze komen in `scoreCalc` als losse regels en gaan als `bonus` naar `/api/scores` (max 30 000). `evTally` toont de telling vóór het eindscherm.
  Meteor en swap veranderen de stelling: `evCommit` laadt de stelling opnieuw en plakt de oude zetten voor `history()`/`pgn()`;
  terugnemen over zo'n moment heen kan niet. Overlays: `#evL` (scherm) en `#evB` (in `#board`, wordt na elke `render()` teruggezet).

## De vernieuwing van januari 2027 (live sinds 2 januari 2027, gemaakt op branch `next`)
- **K.O. RUSH** (`public/rush.js`, stellingen in `public/rush-data.js`): mat in 1 of 2 is een klap. `Ring` = de vechters, `Board` = het bord,
  `Fight` = de regels. `RUSH_INIT(X)` krijgt alles uit index.html en geeft `RSH` terug. De eerste klap is het eerste wat een nieuwe speler ziet (`FRESH`).
  Stellingen maken en narekenen: `tools/rush/zoek.mjs`, `kies.mjs`, `bouw.mjs`. `schoon.mjs` haalt stellingen weg waar een tweede zet ook mat zet. Uitdaging met schim: link `?r=...`.
- **Houdingen en aanvallen in de ring:** tekenwerk staat tussen `/*<poses>*/` en `/*</poses>*/`. `PZ(i,p)`: 3 uithalen, 4 slaan, 5 geraakt, 6 hard geraakt.
  Jij slaat per stuk anders (`atk`, raakmoment in `HITW`), elke baas slaat (`stk`, raakt altijd op .27 s), rust (`REST`) en gaat K.O. (`koDraw`) op zijn eigen manier.
- **De hoek (`PK`, `offer`, `take`, `corner`):** na elke baas kies je 1 van 2 hulpjes. De aanbiedingen hangen aan het startgetal, dus een uitgedaagde vriend krijgt dezelfde.
  Levens en tijden zijn daarop afgestemd; rondes na de titel worden taaier met `taai(lp)`. Narekenen: `node tools/qa/model.mjs`.
- **Kampioen (`crown`, `champ`):** na King K.O. riem, confetti en de acht koppen, daarna "REVENGE". `ST.rush.ch` = aantal keer kampioen.
- **Wachten op een scene:** `cutLater(fn,keep)` houdt een scene tegen zolang er een vinger op het scherm is of net een tik viel; `bufTap` bewaart een tik die tijdens een scene valt.
- **Korte scenes:** `ST.cseen` telt hoe vaak iemand een scene zag; daarna komt de korte versie. `ST.xh` = welk groen vraagteken al is uitgelegd.
- **Na een fout:** pijl en gewone woorden (`arwSet`, `sanTx`), groene plek voor een hint (`hto`), reden bij gelijkspel (`drWhy`).
- **Tekstvak onder de namen heeft een vaste hoogte** (`#txt`, `l2`, `l3`), anders springt het bord. Het eindscherm past altijd (`fitEnd`, klas `tt`).
- **THE TOWEL:** opgeven is een handdoek in de ring (`towel`).
- **TODAY'S FIGHT** (`class Bout extends Fight` in `public/rush.js`): elke dag tien rondes, voor iedereen dezelfde stellingen (`dayD(n)`) en dezelfde baas
  (`dayB(n)`: maandag Pawn Boss, zondag King K.O.). Gevecht 1 = 1 januari 2027. Een poging per ronde; 8 of meer = K.O. Alleen de eerste keer per dag telt.
  Record in `ST.rush.d`, half gevecht in `ST.rush.d.p`. In het menu onder DAILY, knop FIGHT. Link om te delen: `?d=...`.
- **FACE OFF** (`public/duo.js`, laadt pas als iemand op FACE OFF tikt; de keuze staat er alleen op een aanraakscherm, onder VS PEOPLE): twee spelers, een telefoon, zelfde stelling, eerste mat slaat.
  Elke speler heeft een eigen assenstelsel; speler 2 is hetzelfde plaatje 180 graden gedraaid. Op zijn kant draait alles een kwartslag mee.
  Eerst naar 2 wint (`BO`), daarna hangt de riem om bij wie won (`D.belt`) en is er een volgende partij. Voorsprong voor een beginner: knop onderaan (+3 of +6 levens, `P.x`).
  De winnaar kan de uitslag versturen (`sendVs`); de link `?vs=1` opent FACE OFF meteen, ook voor wie de game niet kent.
- **Vechters bij het gewone bord:** `RSH.corner` op canvas `#duo`. De schade is de waarde van het geslagen stuk. `hudSpot()` bepaalt de plek.
- **Toren:** je vecht in de kamer van de baas (`roomBG`, zelfde tekening als in de toren). Een gevecht blijft per verdieping bewaard (vakje `t0` tot `t7`, `bs` in `svGame`) en gaat verder via
  GO ON in de toren of CONTINUE in het menu. Een dreiging die liep (touw, gif, vuur) komt niet terug.
- **Reuzenkoning:** neemt de plek van de vechters in (`giantPose` rekent vanaf `#duo`).
- **MOVE LIST:** 18 matpatronen (`MVS`, `special()`), opgeslagen in `ST.rush.mv`. Telt ook in gewone partijen (`MT5`).
- **Niveaus:** `LV` en per torenbaas `TWB[i].e`. Nagerekend met `node tools/rush/niveau.cjs beginner 14 1 -13 2 -` (leek, beginner, hobby, club).
  Streef: beginner wint niveau 1, hobby niveau 2, club niveau 3. Onder 0 doet de computer af en toe een rustige verkeerde zet (`nap`).
- **Niveau 4 in drie stappen** (`HAND`, `hd4()`, `hdL`): ONE HAND, BOTH HANDS, NO MERCY. Winnen is een stap omhoog, drie keer op rij verliezen een stap terug.
  Nog een tik op 4 kiest zelf de volgende stap. Stap staat in `ST.h4`; wie de sticker BOSS SLAYER! al had begint op vol. De hint rekent altijd op volle kracht (`LV[5]`). Sterkte meten tegen een andere motor: zie `proeven/sterkte.cjs`.
- **Koning van de computer:** `kk` in `go()` (ko-engine.js) laat hem rokeren en niet zomaar met zijn koning lopen (niveau 1 tot en met stap BOTH HANDS).
- **Laden:** `#ld` is het laadscherm (staat bovenaan de body, `LD(0..1)` = balk, `LD(2)` = weg, `LD(-1)` = mislukt, `LD(-2)` = traag). Een eerste bezoek wacht alleen op `TWR.rdy0`
  (stukken, koningen en de eerste baas), de rest komt erachteraan (`TWR.rdy`). Het openingenboek staat in `public/openings.bin` en laadt pas bij een gewone partij (`opnLoad`).
  De bazen zijn acht losse plaatjes in `public/boss/`; het bronbestand staat in `tools/klein/bron/`. Kleiner maken zonder verlies: `node tools/klein/png8.mjs in.png uit.png [x y b h]`.
  Geluid: eerst `AUD1`, de rest pas bij een gewone partij (`audPreload(true)`), drie tegelijk; op een trage of zuinige lijn alleen wat nodig is. Meten: `proeven/laden.mjs`.
- **Eerste misser is gratis:** bij de allereerste klap kost een verkeerde zet geen hart en komt de wijzende hand terug.
- **Woorden voor fouten:** `graad` in `index.html` en in `lib/classify.js` zijn dezelfde schaal (kleine fout, fout, blunder naar wat de zet kost). Pas ze altijd samen aan. Het grote BLUNDER-bord valt hooguit een keer per acht eigen zetten.
- **Na de Hall of Fame meteen door:** knop NEXT ROUND of REMATCH onderaan (`#hof.go`).
- **Uitslag staat vast bij mat:** `pendSet` schrijft hem meteen in `ST.pend`; `fin`/`bsFin` halen hem weg, `pendPay` telt hem alsnog als de pagina tussendoor dichtging.
- **Doortikken:** een reeks snelle tikken op dezelfde plek telt niet voor een scherm dat daarna pas openging (`dof`, `tpS`). In K.O. RUSH zijn de knoppen van een uitslag 0,6 s dicht, CONTINUE 1,15 s.
- **Achter K.O. RUSH, FACE OFF en het dagspel doet niets mee** (`inert`, `shield()` en de lagenregelaar boven `render()`).
- **Flitsen:** hooguit drie per seconde over een groot vlak. Nameten met `node tools/qa/flits.mjs BASE ko0 super mat cs:hammer ev:blackout` (`RM=1` = minder beweging).
- **Houdingen klaarzetten:** `warm(i)` maakt de poses van de volgende baas een voor een, zodat een trage telefoon niet hapert.
- **Bonusteller in Chaos:** `endTag` toont MATE NOW met wat de slotbonus nu nog waard is; elke eigen zet kost 150.
- **CONTINUE:** na verlies blijft de schade (`DG`): hij mist het duurste stuk dat je sloeg. Maximaal 4. De score telt een niveau lager per 6,5 pion aan stukken (`lvD`).
- **UNDO** neemt ook de bonus van die zet terug, een fout blijft staan. Een verloren partij laten liggen en een nieuwe beginnen kost je reeks (`svLost`).
- **Stempels met een klok erbij** staan klein bij de vechters (`bzSide`), niet over het bord: de klok loopt door.
- **LAST HIT:** `finMo()` meldt mat in 1 op niveau 1 en 2 en op toren 1 tot 6. **Pat:** `stWarn()` waarschuwt als je op winst staat.
- **Geluid:** alles loopt via `OUT(c)` (begrenzer, dus nooit meer overstuurd). `capSnd()` maakt een slag zwaarder naarmate het stuk meer waard is.
- **Korte aankondiging:** het volle praatje alleen in partij 1 tot 3, op een nieuw niveau en elke vijfde partij (`cutIntro`). Punten tellen sneller na drie partijen.
- **Hoofdmenu (2 januari 2027, keuze van de eigenaar: rustig):** vijf keuzes (`MNG`): K.O. RUSH, VS PEOPLE (ONLINE, FACE OFF), VS KING K.O. (NORMAL, CHAOS), THE TOWER, DAILY (FIGHT, GAME).
  Een keuze met twee spellen krijgt twee knoppen in de balk onder het plaatje; `mnPick` bepaalt welke je eerst ziet. `mnSel(k)` en `ST.mnl` werken met de spelnaam (`online`, `chaos`, `day`, `mis`), `#mnL [data-k]` met de keuze (`ppl`, `kko`, `dly`).
  PLAY is de enige gouden knop. Winkel, ranglijst, stickers en instellingen staan als pictogram in `.mnN`; overwinningen en reeks staan in de ranglijst onder MY SCORES. Na elke wijziging: `node tools/qa/menu.mjs`.
- **Eerste menu:** zolang iemand niets speelde staan alleen de vier spellen en SETTINGS er (`#mnu.few`).
- **Video:** `tools/video/neem.mjs` neemt op met een eigen klok (60 beelden per seconde), `monteer.swift` plakt alles aan elkaar. `tekst.mjs` maakt tekstplaten in de lettertypes van de game, `kijk.swift` haalt losse beelden uit een film om na te kijken.
- **Oplevering (1 januari 2027):** video's, proefversie en overzicht staan in `oplevering/` (niet in git). Proefversie opnieuw bouwen: `node tools/preview/maak.mjs oplevering/preview`.
  Alle proefritten, wijzigingsscripts en losse opnames staan in `~/gold-vs-purple-oud/werkmap-2027-01-01` (zie LEESMIJ.md daar). De oude versie is tag `oud-2027-01-01`.
- King K.O. moet altijd zetten: `koWacht`/`koRed` in `public/index.html` nemen zijn beurt over als er iets stukgaat, en een filmpje heeft een maximale tijd (`csMax`). Na elke wijziging aan zijn beurt, de motor of de filmpjes: `node tools/qa/vast.mjs` (maakt van alles kapot en kijkt of hij blijft zetten).
- `db/rush.sql` is op 2 januari 2027 in Supabase gedraaid: /stats telt sindsdien ook eerste klap, K.O. Rush, gevecht van vandaag en Face Off. `app/copy-web.js` neemt rush.js, rush-data.js en duo.js vanzelf mee.

## ONLINE (gebouwd op 2 januari 2027, op branch `next`)
- **Wat het is:** tegen een echt mens, op het gewone bord. Zoeken (5 minuten, +2 seconden per zet) of een vriend uitdagen met een link (`?o=CODE`, 3, 5 of 10 minuten).
- **De server is de baas** over zetten, klok en uitslag: regels in `lib/online.js` (alleen rekenen), opslag in `api/online.js`, database in `db/online.sql` (tabel `gvp_online`, moet in Supabase gedraaid zijn voordat het live gaat; mag twee keer).
- **In de game:** `public/online.js` (laadt pas bij ONLINE) en `ON` in `index.html`. `ON` is null bij elk ander spel. Haakjes staan in `playerMove`, `end`, `newGame`, `clkTick`, `svGame`, de knoppen en `BSN()`.
- **Online is altijd chaos.** De server kiest de events en rekent de gevolgen uit (`lib/chaos.js`): na elke zet gaat er eventueel een regel in het logboek `s.e.log`, met `p` (na hoeveel zetten), `k` (soort), `f` (stelling erna) en `x` (geraakte velden). Beide spelers spelen datzelfde logboek af (`OEV` in `index.html`, `event()` in `online.js`), dus nooit zelf loten of punten tellen als `ON` staat. De velden van de server komen via `ONE` in de bestaande scenes terecht. Alles geldt voor beide kleuren.
- **Beloning is tijd, geen punten** (`SEC` in `lib/chaos.js`, `OSEC` in `index.html`: houd ze gelijk). Hoogstens vijf events per partij, het eerste na 10 tot 14 halve zetten.
- **De klok wacht zolang een scene duurt:** `DUR` in `lib/chaos.js`. Maak je een scene langer, meet hem dan met `online-chaos.mjs` en pas `DUR` aan, anders betaalt de speler aan zet.
- **Een zet stuurt mee hoeveel events je gezien hebt (`en`).** Klopt dat niet, dan antwoordt de server `ev` en bouwt de game het bord opnieuw op. Een oude versie in een open tabblad stuurt geen `en`: die partij krijgt geen events.
- **Verder staat online uit wat het bord stilzet of inzoomt** (filmpjes, `dive`, hints, undo): daar wacht de klok niet op. Alleen mat krijgt zijn filmpje. Maak je een nieuw effect dat het bord beweegt of `busy` zet, sluit het dan uit met `!ON`.
- **Regels:** klok loopt na de eerste zet van allebei, eerste zet binnen 40 seconden (anders telt de partij niet), 60 seconden weg is verloren, na een geweigerde remise tien zetten niet meer vragen, revanche wisselt van kleur. Geen punten voor de Hall of Fame; stand in `ST.onl`.
- **Terugkomen:** `gvp-on` in localStorage. Verversen brengt je terug in je partij.
- **Nooit doen alsof:** is er niemand, dan zegt het scherm dat het stil is. Geen nep-tegenstanders.
- **Testen:** `node tools/qa/online-chaos.mjs [event]` (elk event met twee browsers; bord, klok en server gelijk, en past de scene in `DUR`), `node tools/qa/online-regels.mjs` (regels en database, een seconde) en `node tools/qa/online-spel.mjs [naam]` (twee echte browsers). Zelf proberen: `ONLINE=1 node tools/qa/server.mjs 4420` en open `http://127.0.0.1:4420/twee` (twee telefoons naast elkaar). Eenmalig `npm install` in `tools/qa/pg`.

## Open werk (in deze volgorde, overleg eerst)
1. **Aanvallen per stuk** — ontwerp staat op canvasbord 26; nu speelt elke slag de bliksem. Kies de aanval op
   `o.att.t` in `playCS` (zelfde tijdlijn `T`, zelfde bouwstenen):
   pion THUNDER RUSH (bestaat), loper PRISM BEAM, paard DRILL + AIR JUGGLE, toren TWISTER,
   dame BLACK HOLE (ERASED!), koning OVERDRIVE STORM (ook de mat-finale met K.O.!), bonus ICE SHATTER bij en passant.
   `tools/attack-frames/render.js` bevat al tekencode per aanval (stilstaand) om op voort te bouwen.
2. Later, pas als de eigenaar het vraagt: replay van oude zetten + pijlen tekenen (één kleur; varianten E/F op bord 24),
   features van arcadematechess (special mates, momentcallouts, match score, resign, beroemde partijen, Player 2),
   boss ladder en Brilliant hunt (bord 'Ladder'/'Hunt').
3. Extra voice lines (cutscene-teksten, "50 HITS!") maakt de eigenaar in ElevenLabs; tegoed vernieuwt 19 dec.

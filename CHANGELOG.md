# Changelog

> Actueel gepubliceerd: [v5.20.2](https://github.com/eelbrethouwer-jpg/bbq_planner_card/releases/tag/v5.20.2) (1 januari 2027). Een open PR is nog geen gepubliceerde versie.

## v5.22.0 — Een verkeerde tik terugdraaien
- Op Live heeft elke begonnen gerechtkaart **↺ Terug naar …** (PR #90). Terug naar de BBQ of naar rusten houdt starttijd en kernmetingen, ook via **Planning aanpassen**; terug naar **Nog niet begonnen** wist die en vraagt eerst om bevestiging.
- Geen nieuwe opslagsleutels of velden; engine en MEATER/HA-koppeling ongewijzigd.
- Tests: nieuw `tests/v5220-terugdraaien.mjs` (in `tests/run-browser-suite.mjs`), met fixtures. CI op de PR groen. Niet getest op echte iPhone, Home Assistant, MEATER of tussen twee apparaten.

## v5.21.0 — Weer bij de bereiding
- Een bereiding in Home Assistant bewaart buitentemperatuur en wind uit een `weather.*`-entiteit (kaartoptie `weather_entity`) en toont die bij eerdere bereidingen en reviews (PR #86). Tijden en schattingen veranderen niet.
- Nieuwe optionele velden `weather` op review en gerecht; nieuw HA-document `bbq_planner_weather_v1`. Oude gegevens blijven geldig.
- Tests: nieuw `tests/v5210-weer.mjs` (in `tests/run-browser-suite.mjs`), met nagebootste Home Assistant. Niet getest op echte iPhone, Home Assistant of MEATER.
- Bekende, al bestaande fout: een bereiding zonder eindkern kan na synchroniseren dubbel in de historie staan (eindkern 0 °C).
- Niet apart gepubliceerd; zit in release v5.22.0.

## v5.20.2 — Uitloop schuift door naar het volgende gerecht
- Loopt een gerecht uit, dan schuiven de verwachte start- en serveertijd van het gerecht dat op dezelfde kamado wacht mee (PR #87, `dist/bbq-v5.js`). Tijdlijn, takenregels, **Samen serveren** en het planningsvoorstel rekenen daarmee; dit heft de beperking van v5.19.0 op.
- Ruimte in de planning vangt uitloop eerst op; gerechten die gepland tegelijk op het rooster liggen, schuiven niet. De planning wijzigt alleen na bevestigen. Opslag, recepten, reviews en HA-koppeling zijn ongewijzigd.
- Tests: nieuw `tests/v5202-uitloop-doorschuiven.mjs` (in `tests/run-browser-suite.mjs`), met nagebootste gegevens. CI op PR HEAD `bbe09af` groen. Niet getest op echte iPhone, Home Assistant of MEATER.

## v5.20.1 — Kerstdiner met één tik laden
- Vandaag toont alleen op 25 december 2026 de regel **Kerstdiner 2026 laden** (ingebouwd plan `V5201_KERSTPLAN`, `v5201PlanLaden` = de bestaande laadroute van `uploadPlanJson`). Bevestiging blijft verplicht; geen nieuwe opslagsleutel.
- Test: `tests/v5201-kerstplan.mjs` (in `tests/run-browser-suite.mjs`).

## v5.19.0 — Samen serveren
- Kook je op beide kamado's, dan toont Live een kaart **Samen serveren** (PR #78, `dist/bbq-v5.js` en `dist/bbq-v520.css`): de verwachte gezamenlijke serveertijd inclusief rusten, het verschil met de geplande tijd en per kamado wanneer het laatste gerecht klaar is.
- Geen kaart bij één kamado, bij aparte serveermomenten of als alles gereed is. De kaart schrijft niets; opslag, engine en MEATER/HA-koppeling zijn ongewijzigd.
- Beperking: wachten twee gerechten op dezelfde kamado, dan schuift een vertraging van het eerste niet door naar het tweede.
- Tests: nieuw `tests/samen-serveren.mjs` (in `tests/run-browser-suite.mjs`). CI op PR HEAD `b86bc13` groen. Niet getest op echte iPhone, Home Assistant of MEATER.

## v5.18.0 — Dezelfde bereiding op meerdere apparaten
- Kaart (`dist/bbq_planner_card.js`): nieuw HA-document `bbq_planner_session_v1` via `frontend/get_user_data`, `set_user_data` en `subscribe_user_data` (zelfde route als kookboek en reviews). `cleanSession` valideert; een schrijfactie met een oudere `updatedAt` dan wat HA heeft wordt niet opgeslagen (de nieuwere versie gaat terug naar de iframe). Maximaal 600 kB.
- Planner (`v518*` in de v4-pagina): na iedere `persist()` en iedere `saveMeta()` een volgorde-onafhankelijke inhoudsvergelijking; alleen bij een echte wijziging een nieuwe tijdstempel en (na 700 ms) een schrijfactie. Overname van een nieuwere versie vervangt de planning in place (behalve `v46Notify`, `v46NotifyService`, `v46AlertSent`), past de sessiestap toe via `b.v518Register` in `bbq-v5.js` en rendert opnieuw; tijdens typen pas na `focusout`. Eerste overname bewaart de eigen planning eenmalig (terugzetknop). Per apparaat uit te zetten.
- Nieuwe lokale sleutel `bbq-v518-sync-v1` (alleen in de HA-kaart). Publicatiebewaking: nieuwe identificatoren, twee `declaredStorageLines` en twee `replacedStorageLines` (`persist`, `saveMeta`); `declaredSinks` van v5.17 leeggemaakt.
- Tests: nieuw `tests/v5180-sync-apparaten.mjs` (Playwright, twee apparaten, echte kaart + planner, nagebootste HA-opslag; in `tests/run-browser-suite.mjs`).

## v5.17.1 — Live-kaart: stijging heet "Kern", niet meer naast de omgeving
- `cardSlots` in `dist/bbq-v5.js`: de helling uit `getTrend` (kernstijging van de ETA-module) staat nu als `Kern +x °C/min` vóór `Omgeving y °C`; zonder trend "kernstijging volgt". Voorheen stond het kale getal direct na de omgeving en las het als een omgevingstrend.
- Geen wijziging van berekening, opslag, `engine/`, `v6/` of HA-berichttypen. Versie 5.17.1 in de runtimebestanden en tests.
- Test: `tests/v530-live-card.mjs` controleert de nieuwe volgorde en het label.

## v5.17.0 — Voorraad zoals in de Familie Planner, kruiden en ophalen
- `v46PantryClean` geeft per product ook `loc` (bewaarplaats) en `cat` (categorie); terugval voor oude data: `voorraadkast` en `v517Guess(name)`. Opslag wordt bij laden niet herschreven.
- `v46PantryRender`: bewaarplaats-chips met aantallen (`data-v517-loc`), groepen per categorie, −/＋ (`data-v517-step`; g/ml per 100, anders per 1; bij 0 weg) en ✕ (`data-v46-stock-remove`, zoals voorheen). Toevoegen met `v517-pantry-loc` en `v517-pantry-cat`; samenvoegen per naam + eenheid + plaats.
- Nieuwe categorie "Kruiden & rubs" (`V517_CATS`, `V517_WORDS`).
- `v516Decode` leest optioneel `location`, `category` en `origin` uit `#fh-voorraad=`; `origin` wordt na bevestigen bewaard als `v517FamilyUrl`.
- `🔄 Ophalen uit Familie Planner` (`v517Sync`): navigeert naar `<v517FamilyUrl>/#/naar-bbq` (in een HA-iframe: nieuw venster). Hoort bij Familie Planner 0.5.2.
- Geen nieuwe opslagsleutel; optionele velden `v46Pantry[].loc`, `v46Pantry[].cat`, `v517FamilyUrl`. `engine/`, `v6/` en HA-berichttypen ongewijzigd.
- Publicatiebewaking: nieuw `declaredSinks` in `.github/publication-guard.json` (letterlijke coderegel) voor de ene navigatie van Ophalen; `tests/v5-publication-guard.mjs` telt die mee.
- Tests: nieuw `tests/v5170-voorraad.mjs` (Playwright, Chromium + WebKit, 320 en 390 px; in `tests/run-browser-suite.mjs`).

## v5.16.0 — Voorraad en boodschappen uitwisselen met de Familie Planner 
- Nieuw in de v4-pagina: `v516ImportFromHash` leest bij het laden `#fh-voorraad=<base64url-JSON>` (formaat `{v:1,kind:'pantry',items:[{name,quantity,unit}]}`), toont een bevestiging in de pagina (`v512Confirm`) en vervangt pas na bevestiging `state.v46Pantry`; de link wordt met `history.replaceState` uit de adresbalk gehaald. Eenheden: kg → g, l → ml, g/ml/el/tl blijven, overige → stuks; namen opgeschoond (geen HTML/stuurtekens, max. 100), samenvoegen per naam+eenheid, max. 120.
- `⧉ Kopieer voorraad` (`v516PantryText`) en een uitleg bij `⧉ Kopieer lijst` voor plakken in de Familie Planner.
- Geen nieuwe opslagsleutel of -regel, geen netwerkverzoek, geen nieuwe laad-/navigatiesink; `engine/`, `v6/` en HA-berichttypen ongewijzigd.
- Tests: nieuw `tests/v5160-familie.mjs` (Playwright, Chromium + WebKit, 390 px; in `tests/run-browser-suite.mjs`).

## v5.15.0 — Sessie afronden bewaart de bereidingen in de historie 
- Oorzaak (bevestigd): "Sessie afronden" (`dist/bbq-v5.js`, act `finish-confirm`) zette alleen `meta.active=false` en `stage='finished'`. "Vorige bereidingen" (`renderV46`) leest uitsluitend `savedReviews` (`kamado-reviews-v1`), en een review ontstond alleen via `saveReview` op de oude kookpagina. Daarnaast toonde de lijst alleen gerechten uit de huidige planning met een werkelijke duur.
- Het afrondpaneel (in de pagina, geen dialoog) toont per gestart gerecht (fase cooking/resting/done) naam, werkelijke tijd op de BBQ en eindkern met bron, met "Bewaar in bereidingshistorie" standaard aan, een optionele score per gerecht (standaard "Geen score") en een optionele opmerking. Bevestigen schrijft per gerecht een item via dezelfde route als `saveReview` (`cleanReviewItem` → `savedReviews` → `store(REVIEWS_KEY)` → `queueReviewSync` → `renderAll`); nieuwe functies `v515FinishPreview` / `v515SaveSession` in de v4-pagina, via de bridge `getFinishPreview` / `saveFinishReviews` / `getHistoryCount`.
- Duur: `v45ActualMinutes` (echte start- en rusttijd); zonder eindtijd blijft `actualMinutes` leeg. Eindkern: verse live MEATER-kern (dan ook `lastMeasured`/`ambient`), anders de laatste handmatige kern (v5.8; `lastMeasured` blijft leeg, nooit als MEATER getoond), anders leeg.
- Dedup: een gerecht staat er al als er een review met dezelfde naam bestaat met `createdAt` op of na het moment van op de BBQ leggen (handmatige review of eerder afronden). Een tweede afronding of een eerdere review maakt geen dubbel item.
- Score: `rating` mag nu leeg zijn (`null`) in `cleanReviewItem` en in `bbq_planner_card.js` (`cleanReview`); voorheen werd een lege score stilzwijgend 5. Het gemiddelde in "Vorige bereidingen" slaat lege scores over. Geen nieuwe sleutel, geen ander schema; bestaande reviews hebben altijd een score en blijven gelijk.
- "Vorige bereidingen": toont alle bewaarde gerechten (ook niet meer in de planning, ook zonder duur: "Werkelijke duur niet vastgelegd"); lege tekst "Historie verschijnt na je eerste afgeronde sessie of review." Vandaag: "Eerdere bereidingen (N)" en na afronden een melding met "Bekijk in bereidingshistorie". Geen vijfde tabblad.
- Tests: nieuw `tests/v5150-sessiehistorie.mjs` (Playwright, Chromium + WebKit, 390 en 320 px, nagebootste klok, gezaaide opslag; in `tests/run-browser-suite.mjs`).
- Niet gewijzigd: `engine/`, `v6/`, opslagsleutels, HA-berichttypen.

## v5.14.0 — Catalogus met meer variatie: 12 BBQ Junkie-recepten erbij 
- `V48_RECIPES` in `dist/BBQ_bereidingsplanner_MEATER_v4.html` van 23 naar 35 recepten (ids 24-35 achteraan; ids 1-23 ongewijzigd): zalm van een plankje, chimichurri-garnalen, gevlinderde kip, Coca Cola drumsticks, lamsrack (reverse sear), gerookte lamsbout (reverse sear), Texas style brisket, spareribs (3-1-1), short ribs, gepofte bieten, courgette bootjes en blauwe bessen crumble. Alleen feiten + korte eigen samenvatting + link + gelinkte foto (`og:image` van de receptpagina, voldoet aan `validV45Photo`); geen tekstkopie, geen foto-kopie.
- `V513_COMBO`: fase 2 voor de twee lamsrecepten (200 en 240 °C; duur 15 en 5 min en ombouwtijd 10 min zijn aannames, zie RELEASE). Alleen toegepast bij het bewuste toevoegen.
- Filters in de catalogus: "Type gerecht" kreeg Lam, Vis, Schaaldieren en Vegetarisch; "Bereidingswijze" kreeg Indirect → direct. Voorheen waren die categorieen alleen onder "Alle typen" te vinden. Geen andere UI-wijziging.
- Kerntemperaturen: kip 75 (gevlinderde kip: bron 70), zalm 52 (bron; zachter dan 63), lam 54/52 (bron), brisket 93, short ribs 95, spareribs 93; geen kern bij garnalen, bieten, courgette en dessert (bron noemt geen).
- Geen wijziging van opslag, sleutels, engine of v6. `tests/v5130-catalogus.mjs` uitgebreid (35 recepten, veiligheidsvloer low & slow, vis, lam, schaaldieren, groenten/dessert, verdeling per categorie, fase 2 bij lam, uniek id/slug/foto); `tests/smoke.mjs` en `tests/v501-smoke.mjs`: 23 -> 35, filter gevogelte 4 -> 6 en nieuwe categoriefilters. Versie overal 5.14.0; publicatiebewaking: release 5.14.0.

## v5.13.1 — Planningsmeldingen werken vanzelf bij 
- De meldingen "Je begint later dan gepland" (te laat / start nu), "Voorbereiding al voorbij" en de urgente conflicten van stap 2 (`BBQPlan.lateStart` / `prepOverdue` / `urgentIssues`, v5.7.0) werden alleen bij een render herberekend. Nu volgt `refreshPlanAlerts` (`dist/bbq-v5.js`) de klok terwijl de planner open staat.
- Aanpak: de bestaande ene 30-seconden-timer roept naast `refreshLiveSchedule` nu ook `refreshPlanAlerts` aan (geen tweede timer; het v5.2.3-contract "één 1-s- en één 30-s-timer" blijft gelden). De meldingen staan in vaste plekken (`<div data-v5-slot="late|overdue|urgent">`); alleen die plek wordt bijgewerkt, en alleen als de nieuwe inhoud verschilt (geen volledige herrender, geen nieuwe opslag, geen berichten).
- Pauze/rust: geen update als het tabblad verborgen is (`document.hidden`; bij weer zichtbaar volgt een update, op Live een herrender zoals voorheen). Geen update als de focus in de plek zelf staat, en een open bevestiging "Plan opnieuw vanaf nu" blijft staan tot bevestigen of annuleren (de nieuwe serveertijd wordt bij de tik opnieuw berekend). Invoervelden, bevestigingsvensters en uitklapstatus elders in de pagina worden niet aangeraakt. Verschijnt of verdwijnt een melding boven het zichtbare deel, dan corrigeert de scrollpositie met de hoogteverandering (de tijdlijn en hero op Live hebben hun eigen, bestaande verversing).
- De timer ruimt zich niet per render op omdat hij niet per render wordt gemaakt; er is één globale timer en een herrender vervangt alleen de plekken. De app wijzigt de planning nooit zelf: opnieuw plannen blijft een tik met bevestiging.
- Niet gewijzigd: opslag, sleutels, berichttypen, `engine/`, `v6/`, rekenregels van de meldingen. De overige aandachtspunten onder "bekijken" in stap 2 en de rest van stap 2 blijven bij render bijwerken.
- Tests: nieuw `tests/v5131-planning-live.mjs` (Playwright, Chromium + WebKit; Playwright-klok; faalt op de v5.13.0-code; in CI-job `mobile-browser`): de melding verschijnt zonder interactie, verdwijnt na "Plan opnieuw vanaf nu", niet bij verborgen tabblad, focus/invoer/bevestigingsvenster/scroll blijven staan, geen herrender, opslag byte-gelijk, "voorbereiding al voorbij" verschijnt vanzelf. Versie overal 5.13.1; publicatiebewaking: release 5.13.1.

## v5.13.0 — Catalogus uitgebreid met 12 BBQ Junkie-recepten 
- `V48_RECIPES` in `dist/BBQ_bereidingsplanner_MEATER_v4.html` van 11 naar 23 recepten (ids 12-23 achteraan; ids 1-11 ongewijzigd): rosbief en côte de boeuf (reverse sear), MOINK balls, pork belly burnt ends, butter chicken, Italiaanse gehaktbal-subs, rendang, Vlaams stoofvlees, pulled pork Boston butt, kip piri piri, sticky chicken wings, flat iron steak. Alleen feiten + korte eigen samenvatting + link + gelinkte foto; geen tekstkopie, geen foto-kopie. Rijindeling van 16 velden ongewijzigd.
- Foto: een `photoFile` met bestandsextensie wordt als volledige bestandsnaam gebruikt (het adres dat de receptpagina zelf als `og:image` opgeeft); zonder extensie blijft het oude `-recept-500x281.jpg`-patroon. Alle adressen voldoen aan `validV45Photo`.
- `V513_COMBO`: fase-2-gegevens (220/230 °C, 5 min, 10 min ombouw) voor de twee reverse-sear-recepten, omdat `cleanLibraryRecipe` anders `phase2Temp` op 0 zou zetten. Alleen toegepast bij het bewuste toevoegen; geen automatische import.
- Kerntemperaturen: kip >= 75 (wings 80), gehakt 72 (bron MOINK: 70), langzaam varken 93; waar de bron geen kern noemt bij kip of gehakt is de veilige waarde ingevuld.
- Geen wijziging van opslag, sleutels, engine of v6. Nieuwe test `tests/v5130-catalogus.mjs` (puur Node; in CI-job `html-javascript`): unieke id/slug/naam/foto, foto-regex, plausibele tijden en temperaturen, kernveiligheidsvloer per categorie, tekstlengte <= 400, linkformaat, fase 2 bij combo, geen automatische import. `tests/smoke.mjs`: aantallen 11 -> 23 en filter gevogelte 1 -> 4. Versie overal 5.13.0; publicatiebewaking: release 5.13.0.

## v5.12.1 — Paneel altijd in beeld 
- Reviewbevinding MIDDEL op PR #56: het paneel van v5.12.0 (`v512Dialog`, `.v512-overlay` is `position:fixed`) stond gecentreerd in de iframe-viewport en kon in een hoge kaart-iframe (automatische hoogte, `bbq-child-height-v1`) buiten beeld staan. Nu schuift `v5121Reveal(panel)` het paneel na het openen in beeld, ook op de buitenste pagina.
- Let op: `panel.scrollIntoView()` zelf doet dit niet, omdat een `position:fixed`-element de buitenste pagina niet meescrolt (aangetoond in Chromium en WebKit). `v5121Reveal` zet daarom een onzichtbare, niet-vaste markering op de plek van het paneel, roept daar `scrollIntoView({block:'center',behavior:'instant'})` op en verwijdert hem direct weer (in try/catch). Focus blijft `preventScroll`.
- Overige panelen/meldingen (v5.9-v5.12) gecontroleerd: `showNotice`, nieuwe-sessie-, sessie-afronden- en voorbereidingspaneel en `v512FieldError` gebruiken al `scrollIntoView` op een element in de pagina; ongewijzigd. De korte toast is niet aangepast.
- Alleen UI: geen opslag, sleutels, berichttypen of engine; v5.2.3-contract behouden.
- Tests: nieuw `tests/v5121-paneel-in-beeld.mjs` (Playwright, Chromium + WebKit, 390 en 320 px; nagebootste HA-kaart met iframe van 3000 px, pagina op `scrollY=0` en onderaan, plus schermhoog iframe; dialogen geblokkeerd; faalt op de v5.12.0-code); in CI-job `mobile-browser`. Versie overal 5.12.1; publicatiebewaking: release 5.12.1.

## v5.12.0 — Geen pop-up-dialogen meer 
- Alle `window.confirm`/`alert`/`prompt` op het gebruikerspad zijn vervangen door een in-pagina-paneel (`v512Dialog`/`v512Confirm` in `dist/BBQ_bereidingsplanner_MEATER_v4.html`, stijl in `dist/bbq-v520.css`): Voorbeeld herstellen, recepten importeren (samenvoegen/vervangen), recept verwijderen, Planning laden en "Kan planning niet laden", Deel de app (leesbaar veld + kopieerknop), boodschappenlijst kopiëren (tekstvak), en "Controleer de eindkerntemperatuur" (melding bij het veld). Alleen de PWA-installatievraag (`prompt.prompt()`) en de losse v6-voorbeeldpagina's (`v6/`, beschermd) blijven.
- Annuleren (knop, Escape, tik naast het paneel) = niets verandert, opslag byte-gelijk; bevestigen voert dezelfde code uit als voorheen. Geen nieuwe opslag of sleutels.
- Tests: nieuw `tests/v5120-geen-dialogen.mjs` (Playwright, Chromium + WebKit, 390 en 320 px; dialogen geblokkeerd, `page.on('dialog')` mag nooit afgaan); `tests/smoke.mjs` en `tests/v5100-fasedoelen.mjs` tikken nu op het paneel; versie overal 5.12.0; publicatiebewaking: release 5.12.0 (geen andere wijziging).

## v5.11.0 — Receptgenerator: reverse sear en kerndoel 
- Alleen parsinglogica in `analyzeRecipeText` (`dist/BBQ_bereidingsplanner_MEATER_v4.html`); geen nieuwe opslagvelden of -sleutels, geen wijziging van opgeslagen recepten.
- Kerndoel: een gelabelde kern (`kerntemperatuur`, `eindkern`, `doelkern`, `kern:`) gaat voor op een tussen-waarde; eind-labels gaan voor op `kerntemperatuur`. Zonder label is het doel de hoogste kernwaarde die ook de laatste is, anders blijft het veld leeg met herkomst "meerdere kernwaarden, controleer". Een "bij/vanaf NN °C kern" is bij reverse sear een opstook-trigger, geen doel.
- Reverse sear (`reverse sear`, of indirect gevolgd door opstoken/schroeien op ≥ 200 °C) geeft methode combo; de schroeitemperatuur is `phase2Temp`. Een kernwaarde wordt nooit BBQ- of fase-2-temperatuur. Fase-2-duur en ombouwtijd blijven leeg.
- Review (MIDDEL): bij reverse sear telt een kernwaarde NA de eerste opstook-/schroeizin (ook "bij NN °C kern" en "haal van de BBQ/het rooster bij NN °C") als eindkern; de waarde ervoor is het opstookdoel en wordt een voorstel voor `coreAt` bij de stap met die zin. Staat er alleen een waarde ervoor, dan blijft het veld leeg ("controleer"). LAAG: "Rust 10 minuten" zonder "laat" en "Rust 60 minuten. Bereidingstijd 600 minuten." (cook 600, rest 60) worden goed gelezen; "Bereidingstijd 9 uur. Rusttijd 1 uur." op één regel gaf rust 540.
- Bijvangst: "BBQ 120 °C" zonder "temperatuur" geeft BBQ-temperatuur 120; "Kerntemperatuur 54 °C" is geen BBQ-temperatuur meer; "80" uit "BBQ 180 °C" is geen fase 2 meer. Het v5.10-voorstel voor `coreAt` blijft een voorstel.
- Gedrag voor de bestaande testteksten (smoke, v5.1.0, pulled pork- en zalmrecept) is gelijk, behalve de "90" uit "BBQ temperatuur 190 °C" (bugfix). "tot 63 °C kern" zonder het woord "kerntemperatuur" geeft nu 63.
- Tests: nieuw `tests/v5110-generator.mjs` (Playwright, Chromium + WebKit; 16 teksten, 390 en 320 px); versie overal 5.11.0; publicatiebewaking: release 5.11.0 (geen andere wijziging).

## v5.10.0 — Vaste fasedoelen per recept 
- **Nieuw OPTIONEEL veld `coreAt`** (getal, 0–120 °C) op receptstappen (`recipeSteps[]`), naast de vrije tekst `trigger`; zelfde opslag (`kamado-bereidingsplanner-v1`, `kamado-recipe-book-v1`, `bbq_planner_cookbook_v1`), **geen nieuwe sleutel**. Oude data zonder het veld laadt ongewijzigd; een ongeldige waarde valt weg (`v510CoreAtParse`/`v510CoreAtClean`/`v510CoreAtField`, ook bij laden, import en bibliotheek).
- Standaardrecepten: Ribeye 500 g krijgt receptstappen (afgeleid van de bestaande tekst) met `coreAt` 47 (opstoken/schroeien; midden van "circa 46–48 °C", AANNAME) en 54 (eindkern); Pulled pork op brood 70 (saus) en 88 (malsheid testen). Zalm en overige standaardrecepten: geen `coreAt`.
- Fasedoelen op één plek (`v510PhasePlan`, bron `recept` of `aanname`): de ETA-module (`phaseTargets`), Live-kaart, hero en meldingen gebruiken `coreAt`; zonder `coreAt` blijft doel − 7 °C voor reverse sear (label "aanname"). Een `coreAt` op of boven het kerndoel telt niet als tussendoel. Live/hero tonen de bron ("uit recept" of "aanname") en de stapnaam.
- Meldingen via de bestaande `v46NotifySend`: het opstookdoel behoudt tekst en sleutel (`…|phase`); andere fasedoelen krijgen één melding met sleutel `…|phase|<temp>`. Alleen bij open planner (bestaande beperking).
- Receptbewerker en generator: veld "Kern bij deze stap (°C)" met melding in de pagina bij ongeldige invoer (geen dialoog); de generator doet een voorstel uit "bij/vanaf ongeveer NN °C" (met "kern" in de zin) dat de gebruiker moet overnemen.
- Publicatiebewaking: nieuwe sectie `optionalStepFields` met controle 7 (`OPTIONAL_STEP_FIELD`: gedeclareerd veld, opschoonfunctie, behoud in `cleanLibraryRecipe`, opschoning bij het laden) en vijf nieuwe negatieve mutatietests; release 5.10.0. Geen verzwakking; geen nieuwe `declaredStorageLines` of `replacedStorageLines`.
- Tests: nieuw `tests/v5100-fasedoelen.mjs` (Playwright, Chromium + WebKit; fixture `tests/fixtures/v5100-bibliotheek.json`), nieuw ETA-geval in `tests/eta-engine.mjs`.

## v5.9.0 — Opruimen 
- De oude kookpagina, het "Interactief draaiboek" en het "Uitgebreid stap-voor-stap draaiboek" zijn uit de gewone navigatie gehaald (de knop "MEATER & focus" op Live is weg) en bereikbaar onder **Meer → Geavanceerd** (nieuwe laatste groep van Meer; knoppen `v520-open-cooking`, `v520-open-board`, `v520-open-steps`). De pagina's zelf zijn ongewijzigd.
- Eén takenlijst in de gewone navigatie: "Volgende handelingen" op Live. De oude draaiboeken delen dezelfde afvinkstand en staan alleen nog onder Geavanceerd.
- "Nieuwe sessie" en "Sessie afronden" gebruiken een bevestigingspaneel in de pagina in plaats van `window.confirm`; ook de overige `window.alert`-meldingen van de v5-laag ("al gestart", "thermometer al gekoppeld", "reservekopie opslaan mislukt") staan in de pagina. Annuleren verandert niets (opslag byte-gelijk). Dialogen van de oude pagina's (Recepten-import, Planning laden, voorbeeld herstellen, enzovoort) zijn niet vervangen.
- Publicatiebewaking: nieuwe sectie `replacedStorageLines` (alleen een letterlijk gedeclareerd paar oud/nieuw mag een bestaande opslagregel vervangen) met drie nieuwe negatieve mutatietests; release 5.9.0.
- Tests: nieuw `tests/v590-cleanup.mjs`; bestaande suites bijgewerkt voor de nieuwe route en de bevestigingspanelen.
- Opslag: geen nieuwe sleutels of velden.

## v5.8.0 — Schatting zonder probe 
- Nieuwe bron `start` met bereik in `dist/bbq-eta.js`: echte start + receptduur geeft "Op tafel tussen HH:MM en HH:MM", label "geschat, geen meting". AANNAME: ±20 % van de resterende kooktijd, minimaal ±15 min (constanten `rangeFrac`/`rangeMinMin`). Bronvolgorde: eigen curve → MEATER-ETA → handmatig → start + receptduur → planning; een verse probe-meting heeft altijd voorrang.
- Knop "Kern invoeren" op de Live-gerechtkaart (paneel in de pagina, geen dialoog): 0–120 °C, komma of punt, `inputmode="decimal"`. Nieuwe bron `manual`: één invoer verfijnt de positie op een Newton-curve geijkt aan de planning, twee of meer geven een helling; label "handmatig, HH:MM", nooit LIVE; smaller bereik (AANNAME ±12 %/min. ±8 min, met helling ±8 %/min. ±5 min, nooit breder dan het bereik zonder meting).
- Eén afwijkende kamadotemperatuur ("Het is nu 140 °C"): schaalt de kooktijd vanaf het moment van invoer (Newton als kern- en kamadodoel dat toelaten, anders eenvoudige schaling op het verschil met 20 °C; AANNAME). De planning verandert niet.
- Prik-melding aan het begin van het bereik via de bestaande `v46NotifySend` (dedup-sleutel `…|prik|n`): één keer, herhaling na ≥ 15 min en niet kort na een invoer, maximaal drie. Alleen bij open planner.
- Vaste veiligheidsregel bij vlees/kip zonder live meting: "Controleer de kern met een thermometer voordat je serveert".
- Sensor-update en 1-s-timer patchen alleen slots (nieuwe slots `safe` en `manual`); het invoerpaneel is geen slot en wordt nooit door de timer overschreven. Geen extra timers.
- Opslag: **nieuw OPTIONEEL veld** `manual` op een gerecht (`{points:[{t,core}], grill:{t,temp}|null}`) in de bestaande opslag `kamado-bereidingsplanner-v1`; geen nieuwe sleutel. Oude data zonder het veld laadt ongewijzigd. Publicatieguard: `release` 5.8.0 en `optionalDishFields` (nieuw, `manual` met opschoonfunctie).

## v5.7.0 — Planning eenvoudiger 
- Bij het toevoegen van een gerecht (stap 1 en "+1") kiest de app de kamado met de minste conflicten (bestaande `v45Score`, via `b.chooseKamado`); gelijke score = standaard van het recept. Alleen voor het nieuwe gerecht: bestaande en handmatig gekozen kamado's veranderen nooit.
- Urgente conflicten in rood bovenaan stap 2 met een directe oplossing ("Zet Kippenpoten op de kleine kamado" met knop, "Begin om 08:00 of serveer om 03:00"). Meldingen van `calc()` hebben nu een extra veld `meta` (alleen toegevoegd; `type` en `message` ongewijzigd). "Naar voorbereiding" vraagt bij urgente conflicten om bevestiging in een paneel in de pagina (geen window.confirm).
- "Plan opnieuw vanaf nu" (stap 3 en Live) als er nog niets is gestart en de serveertijd voorbij is of de vereiste start > 15 min te laat is: voor/na, pas na bevestiging; nieuwe serveertijd = nu + benodigde tijd (naar boven op een minuut). Over middernacht verschuift `date` (`dateMode: manual`) en verhuizen `v46Done`/`v5Actual` mee; `availableFrom` wordt nooit later dan nu.
- Melding bij een voorbereiding "de avond vooraf" die al voorbij is, met alternatief (stap 3).
- Nieuwe pure planningshulp `BBQPlan` in `dist/bbq-eta.js` (ES-ingang `engine/plan.mjs`); testbaar zonder DOM en klok.
- Opslag: geen nieuwe sleutels of velden.

## v5.6.0 — Meldingen op je telefoon (gepubliceerd 17 november 2026)
- De HA-kaart stuurt de telefoons uit `hass.services.notify` (alleen `mobile_app_*`, met de naam uit het apparaatregister als die overeenkomt) naar de planner via het nieuwe berichttype `bbq-ha-notify-targets-v1` (zelfde herkomstcontrole).
- Eén regel "Meldingen op je telefoon: [apparaat] · aan/uit" in stap 2 en op Live, met "Stuur testmelding". Precies één telefoon en nog geen keuze: standaard aan (AANNAME, zichtbaar, niet opgeslagen tot je kiest). Meer telefoons: zelf kiezen; zonder keuze geen meldingen. Niet op de publieke website.
- Meldingen (elk hooguit één keer per gerecht, bestaande dedup in `v46AlertSent`): kamado aansteken, gerecht erop, fasedoel, 5 min vóór het doel (vervangt de oude melding bij doel −1 °C, die nu onder hetzelfde moment valt), doel bereikt, stall, rust voorbij en meting weg (3 min `unavailable`). Bestaande timermelding ongewijzigd.
- De kaart voegt voor tijdkritische meldingen alleen de vaste iOS-data `push.interruption-level: time-sensitive` toe; er wordt geen vrije data uit de iframe doorgestuurd. Een telefoon die niet in `hass.services.notify` staat, wordt geweigerd.
- Opslag: geen nieuw veld; de keuze staat in de bestaande velden `v46Notify` en `v46NotifyService`.

## v5.5.1 — Kaart op volledig scherm in een HA-panel-view (gepubliceerd 17 november 2026)
- De Home Assistant-kaart vult in een panel-view (automatisch herkend, of met `fullscreen: true`) het scherm vanaf haar eigen bovenkant tot de onderkant van het scherm, gemeten in plaats van geschat, en meet opnieuw bij draaien en formaatwijziging. Alleen de planner scrolt, niet de HA-pagina; de onderste navigatie van de planner blijft in beeld. Ruimte voor de iOS-thuisbalk (safe area) onderaan de kaart. `fullscreen: false` of geen panel-view: ongewijzigd gedrag. Geen wijziging aan planner, opslag of berichttypen.

## v5.5.0 — Tijdlijn op Live en "Zo meteen" (gepubliceerd 17 november 2026)
- Compacte tijdlijn bovenaan Live: per kamado gepland (stippelkader) naast verwacht (kleur), fasen, nu-lijn en serveerlijn; ververst met de 30-s-timer, niet bij sensorupdates. "Alle stappen" opent de ene takenlijst.
- "Zo meteen"-hero uit schatting en fase (bijv. "Stook de grote kamado op naar ~250 °C" rond 47 °C bij reverse sear). Aansteken wordt automatisch afgevinkt zodra een gerecht op die kamado ligt. Taken tonen "verwacht" naast "gepland" bij meer dan 5 min verschil.
- "Pas planning aan op verwachting" alleen bij meer dan 10 min afwijking, met voor/na en bevestiging.
- HA-kaart: MEATER automatisch herkennen en koppelen (zichtbaar, wijzigbaar, nooit over een eigen keuze); publieke website koppelt geen probe meer automatisch. Nieuw optioneel veld `meaterAuto`.
- Bugfix stap 1: tik op een gekozen recept = uit het menu (laatste portie eerst); "+1" voor een extra portie; een gestart gerecht blijft staan met een melding.
- Bugfix: na wisselen van app (HA laadt de kaart opnieuw) opent een actieve sessie het laatste scherm met scrollpositie (binnen 12 uur), via het optionele veld `view` in `bbq-v5-session-v1`.
- Versheid: een ongewijzigde maar beschikbare HA-waarde is "geen verandering sinds HH:MM" en laat de schatting niet vervallen; `unavailable` of een verbroken HA-verbinding verbergt de waarde.

## v5.4.0 — Eigen schattingsmodule (gemerged via PR #44, niet gepubliceerd)
- Eén schattingsmodule (`dist/bbq-eta.js`, als ES-module `engine/eta.mjs`) voor de Live-kaart, het slimme advies, de MEATER-pagina en de meldingen. Newton-opwarming met robuuste helling, fasedoel bij reverse sear, stall-herkenning, marge uit de spreiding van de metingen en doorgaaradvies.
- De schatting rekent vanaf de laatste meting en schuift niet meer mee met de klok. Een gerecht dat al op de BBQ ligt, valt niet meer terug op de planning: eigen curve → MEATER-ETA → werkelijke start + receptduur → planning. Een verouderde meting (5–15 min) toont "Laatste schatting HH:MM · verouderd".
- Voortgangsbalk vanaf de eerste meting van de sessie.
- De Home Assistant-kaart stuurt bij openen de meetgeschiedenis van de laatste 3 uur mee (nieuw berichttype `bbq-ha-history-v1`, zelfde herkomstcontrole als de sensorupdates). Opslagschema en sleutels ongewijzigd.

## v5.3.0 — Live-gerechtkaart (gemerged via PR #43, niet gepubliceerd)
- Live toont één kaart per gerecht, ook bij twee gerechten op één kamado: grote kerntemperatuur → Richtkern met voortgangsbalk, omgeving en stijging in °C/min, "Op tafel rond HH:MM" met bron (eigen trend, MEATER-ETA of planning) en marge, de fase met de bestaande faseknop en hooguit één coachregel.
- Zonder thermometer of zonder verse meting: streepjes en de planning als bron. Nooit een verzonnen waarde; na vijf minuten zonder meting verdwijnt de kern.
- Thermometer koppelen in stap 2 (Geen / MEATER Pro / MEATER Plus) via het bestaande veld `d.meater`. Bij toevoegen: Pro naar het eerste gerecht op de grote kamado, Plus naar het eerste op de kleine. Eén probe kan niet aan twee gerechten hangen.
- Het scherm blijft aan zolang Live zichtbaar is (Screen Wake Lock, waar de browser dat ondersteunt).
- De uitlegregel op Live staat nu achter een ⓘ. Sensorupdates verversen alleen de vakjes van de kaart; geen herbouw van het scherm. Opslagschema en sleutels ongewijzigd.

## v5.2.3 — Rustig Live-scherm (gepubliceerd 9 november 2026)
- De 30-seconden-timer bouwt het volledige Live-scherm niet langer opnieuw op. Alleen serveeraftelling en status van de eerstvolgende handeling verversen gericht.
- Nieuwe HA-waarden blijven direct verwerkt en meetleeftijd wordt per seconde bijgewerkt; die updates zijn losgekoppeld van de layout.
- Gepinde/open receptstappen, scrollpositie, actieve knoppen en lokale data blijven bij klokupdates behouden. Extra browser- en jsdom-tests.
- Geen versnelling van de MEATER Cloud-integratie: nieuwe echte sensormetingen blijven afhankelijk van haar 30-seconden-polling. Een lokale BLE-route voor Pro/Plus is apart te onderzoeken.



## v5.2.2 — MEATER direct in Live (releasekandidaat)
- Nieuwe MEATER-temperatuur direct in Live zodra Home Assistant deze aanlevert; geen volledige hertekening van het scherm.
- De leeftijd van de laatste echte sensorupdate wordt per seconde getoond; na één minuut `Vertraagd` en na vijf minuten geen actuele meting meer.
- Home Assistant-MEATER-polling blijft ongewijzigd; de openbare PWA heeft nog steeds geen directe HA-gegevens.
- Geen wijzigingen aan de kookengine, recepten, reviews, opslag of v6. Fake HA-regressietest toegevoegd; fysieke iPhone- en MEATER-proeven open.


## v5.2.1 — Versie in beeld (releasekandidaat, nog niet gepubliceerd)
- Onder **Meer → App en info** toont de app de versie van de daadwerkelijk geladen interface, compact en zonder extra knop.
- Versie wordt uit de al gevalideerde HTML-titel bepaald; het label vraagt geen nieuwe opslag of netwerkverbinding.
- Alleen noodzakelijke versiebump voor PWA-cache, HTML, HA-brug, tests en publicatiebeleid; bestaande recepten, planning, berekeningen en V6 blijven intact.
- DOM- en Chromium/WebKit-regressies uitgebreid; geen claim van fysieke HACS-/MEATER-test.

## v5.2.0 — Rustige mobiele kookassistent (gepubliceerd 9 november 2026, PR #36)
- iPhone-statusbalk: oorzaak (vaste 15 px bovenmarge) technisch verholpen; safe area op alle schermen, Live-statusbalk en focusmodus. **Geautomatiseerd getest met gesimuleerde safe area (Chromium/WebKit), later deels door gebruiker op fysieke iPhone-PWA bevestigd.**
- Vandaag met één hoofdactie; Live als compacte kookcockpit (NU DOEN, kamadostatus, drie vervolgstappen); Recepten compacter; Meer in vier groepen. Geautomatiseerd getest (DOM + browser), daarnaast door gebruiker op iPhone deels fysiek bevestigd.
- Terugknop noemt altijd de werkelijke bestemming (o.a. Meer → MEATER → ← Meer). Geautomatiseerd getest.
- CI-publicatiebewaking tegen de vaste PR-base: beschermt `engine/**`, `v6/**`, de v5/v6-scheiding en de opslagcontracten, met mutatietests.
- Geen wijziging aan engine, berekeningen, opslag, recepten, reviews, HA/MEATER of de v6-preview. Deels fysiek bevestigd op iPhone; echte HA-/MEATER- en bestaande PWA-upgradeproeven zijn nog open. Zie `RELEASE_v5.2.0.md` voor de status per onderdeel.

## Onuitgebracht — proces
- Centraal proces voor ChatGPT (bouwen), Claude (onafhankelijke review) en gebruiker (expliciet releaseakkoord).
- GitHub PR-template, actuele overdracht, statusdocumenten, agent-instructies en versieconsistentietest in CI.
- Alleen proces- en documentatieaanpassingen; geen appcode, opslag, Home Assistant-/MEATER-bridge of PWA-cache gewijzigd. Geen appversie aan dit proceswerk gekoppeld.

## v5.1.1 — Kookfuncties weer bereikbaar (gepubliceerd 7 november 2026)
- Vanuit Live toegang tot de bestaande MEATER-grafiek en focusmodus; correcte actieve navigatie en terugknop.
- Planningstab, datum bij taken op andere dagen en lege kamado-weergave verbeterd.
- Versies in PWA/HA-brug bijgewerkt naar 5.1.1, zonder datamigratie of nieuwe opslagsleutels.
- HACS, JavaScript/PWA, DOM/opslag en Chromium/WebKit-regressies: [GitHub Actions-run](https://github.com/eelbrethouwer-jpg/bbq_planner_card/actions/runs/42358802061), code/main-SHA `8afb5a89c7d2af975f6cddcbb97598682906e543`; echte iPhone/HA/MEATER-proeven nog open.

## v5.1.0 — Eén app, rustig koken (gepubliceerd 7 november 2026)

- Eén zichtbare navigatie in alle schermen; contextuele terugknop en leesbare datum.
- Compact Live-scherm met serveertijd, voortgang, één hoofdtaak en vijf vervolgtaken.
- Verse/live en geplande temperaturen duidelijk onderscheiden; compacte receptkeuze en 44px-touchdoelen.
- F1: uitklapstatus en scroll blijven behouden bij herrendering.
- F2: recept openen via gerecht-ID, ook bij aansteektaken.
- F3: Eigen/Voorbeeld-badges en tijdelijke herkomstfilters.
- Geen wijzigingen aan v4-berekeningen of opslagstructuren. Zie `RELEASE_v5.1.0.md` voor tests, risico’s en praktijkacceptatie.
- [Gepubliceerd op GitHub](https://github.com/eelbrethouwer-jpg/bbq_planner_card/releases/tag/v5.1.0); fysieke iPhone/HA/MEATER-acceptatie blijft apart open.


## v5.0.3 — Warmgerookte zalm op brioche (releasekandidaat)

- Teruggevonden zalmrecept (juli/september 2026) als afzonderlijke ingebouwde preset met citroen-roomkaascrème en honing-mosterdsaus, zonder ui.
- Acht uitklapbare bereidingsstappen, inclusief MEATER-doelkern, rub, rookhout, brioche en beide sauzen.
- JSON-importbestand voor **Mijn receptenbibliotheek**, zonder bestaande lokale of Home Assistant-recepten automatisch te overschrijven.
- PWA-cache en HA-iframeversie naar v5.0.3; bestaande algemene zalmpreset blijft behouden.
- Voedselveiligheidsadvies toegevoegd bij oorspronkelijk kerndoel van 50–52 °C: voor veiliger garen 60 °C (Voedingscentrum), 63 °C (FoodSafety.gov).
- Tests aangevuld voor aanwezigheid van preset en JSON-importschema. CI en fysieke iPhone/HA-controle volgen op de PR.

Zie [RELEASE_v5.0.3.md](RELEASE_v5.0.3.md). Alleen een **releasekandidaat** totdat de pull request is gemerged en de update is uitgebracht.

## v4.6.0 — BBQ Regisseur (releasekandidaat)

- **Meerdere serveermomenten:** optioneel voorgerecht, hoofdgerecht en dessert met eigen gangtoewijzing per gerecht; bestaande enkele serveertijd blijft standaard.
- **Interactief draaiboek:** handelingen per kamado afvinken, timers per gerecht en bewaarde voortgang.
- **MEATER-voorspelling:** recente HA/MEATER ETA of voorzichtig gelabelde trendextrapolatie, duidelijke afwijking ten opzichte van serveertijd.
- **iPhone-meldingen via Home Assistant:** opt-in, gevalideerde mobiele notify-service, unieke waarschuwingen bij doelkern en aflopende timers; nooit directe bediening van BBQ.
- **Recepten schalen:** bronporties per gerecht; boodschappenlijst gebruikt de instelbare verhoudingen.
- **Reviewhistorie:** aantallen, werkelijke bereidingstijden, mediaan/bereik, beoordelingen en geregistreerde eindkern.
- **Voorraadkast:** lokale voorraad per ingrediënt en eenheid; aftrek op boodschappenlijst.
- **Offline publieke website:** PWA manifest, service worker en geïsoleerde publieke cache, zonder live HA-gegevens.
- **Kwaliteit:** dezelfde recepten, reviews, HACS, MEATER-grafieken en kamado-adviezen blijven behouden. Beperking: handmatige Safari- en hardwaretest vereist.

Zie [RELEASE_v4.6.0.md](RELEASE_v4.6.0.md) voor acceptatiepunten. Nog niet publiceren voordat handmatige controles zijn voltooid.


## v4.5.0 — releasekandidaat (PR, nog niet gepubliceerd)

- **Slimme BBQ-coach** met heldere waarschuwingen bij recente, unieke MEATER-kernmetingen, approaching core target en reverse-sear-omschakeling. Geen gesimuleerde live metingen of automatische wijziging van BBQ-hardware.
- **Mobiele live kookmodus:** schermvullende iPhone-weergave met grote kern-/omgevingstemperaturen, receptstappen, vorige/volgende en handmatige faseovergangen.
- **Leren van werkelijke BBQ-tijden:** review met automatisch vastgelegde of handmatig ingevulde kookduur; vanaf twee bereidingen verschijnt de historische mediaan als optioneel tijdsvoorstel.
- **Receptfoto's en reviewfoto's:** lokale iPhone-upload, compacte JPEG-miniatuur, receptenbibliotheek-/reviewhistorie-weergave en synchronisatie via de bestaande HA user storage. Maximaal dertig meest recente reviewminiaturen binnen tweehonderdvijftig reviews.
- **Boodschappenlijst:** ingrediënten bundelen, eenheden omrekenen, schaalfactor personen/receptbasis, gerechten selecteren, afvinken en kopiëren.
- **Slimme kamadoverdeling:** heuristisch verdelingsvoorstel voor grote en kleine kamado met score voor overlappende fasen, verschillen in rooster en BBQ-temperatuur, expliciete bevestiging en bescherming van reeds gestarte gerechten.
- **Compatibiliteit:** eerdere lokale planningen, reviews, recepten, gebruikerssynchronisatie, instellingen, draaiboek, kern-/omgevingsgrafieken en HACS blijven behouden.
- **Beperkingen:** kookduur blijft een schatting en voedselveiligheid moet fysiek worden gecontroleerd. Foto's zijn miniaturen, geen originele fotoarchieven. Alleen HA-context toont live sensormetingen. Geen fysieke iPhone Safari- of MEATER-hardwaretest via geautomatiseerde CI.

**Status:** maak na goedkeuring van de PR een GitHub Release `v4.5.0` vanaf `main`.


## v4.4.0 — releasekandidaat (nog niet gepubliceerd)

- **Bereidingshistorie per Home Assistant-gebruiker:** reviews synchroniseren tussen bijvoorbeeld iPhone en computer wanneer hetzelfde Home Assistant-account wordt gebruikt.
- Een review bewaart beoordeling, werkelijk ingevoerde eindkern, ingestelde BBQ-/kerntemperatuur, thermometerkeuze, recente MEATER-kern/omgeving indien beschikbaar en opmerkingen voor de volgende bereiding.
- Bestaande lokale reviews worden bij de eerste Home Assistant-koppeling **samengevoegd**, niet overschreven. De historie blijft begrensd op maximaal 250 beoordelingen.
- Op de openbare GitHub Pages-versie blijven beoordelingen bewust lokaal; persoonlijke historie wordt niet naar GitHub of een externe cloudservice gestuurd.
- Op de gerechtkaart worden nu de **vijf meest recente** beoordelingen van hetzelfde gerecht getoond.
- De bestaande receptenbibliotheek, JSON-receptenback-up, internet-/tekstimport, uitklapbare bereidingsstappen, twee kamado's, slimme planning en MEATER kern-/omgevingsgrafieken blijven behouden.
- De Home Assistant-bridge krijgt cacheversie `v4.4.0` en gebruikt dezelfde ingelogde WebSocket-sessie; er is geen extra toegangstoken nodig.
- Regressietests dekken lokale reviewopslag en gesimuleerde Home Assistant merge/synchronisatie van zowel recepten als bereidingshistorie.

**Status:** nog geen officiële HACS-release; zie [RELEASE_v4.4.0.md](RELEASE_v4.4.0.md).

## v4.3.0 — releasekandidaat (nog niet gepubliceerd)

- Eigen **Mijn receptenbibliotheek** met recepten zoeken, bekijken, opnieuw bewerken, gebruiken en verwijderen.
- **Complete JSON-receptenback-up** exporteren en importeren, samenvoegen of met bevestiging vervangen.
- **Receptensynchronisatie per Home Assistant-gebruikersaccount** op iPhone en computer via bestaande beveiligde WebSocket-user-storage.
- Bij gebrek aan HA-sessie blijft de bibliotheek lokaal werken; de publieke GitHub Pages-planner heeft geen toegang tot persoonlijke HA-data.
- Data uit v4.1/v4.2 wordt gemigreerd zonder bestaande reviews of geplande gerechten te wissen.
- De Home Assistant-bridge krijgt cacheversie `v4.3.0`.
- De interface meldt of Home Assistant-synchronisatie beschikbaar is. Bij gedeelde accounts verschijnen dezelfde recepten; andere accounts blijven gescheiden.

**Status:** nog geen officiële HACS-release; zie [RELEASE_v4.3.0.md](RELEASE_v4.3.0.md). 


## v4.2.0 — voorbereide release (nog niet gepubliceerd)

- **Datum:** standaard automatisch de lokale dag van vandaag; zelfgekozen datum blijft bewaard, met knop ‘Vandaag gebruiken’. Bestaande plannen worden voorzichtig gemigreerd; expliciet geïmporteerde datum blijft handmatig.
- **Receptenfilter:** categorieën rund, varken, gevogelte, lam, wild, vis, schaal- en schelpdieren, groenten, vegetarisch en dessert; filter en zoeken.
- **Kamado-methode:** direct, indirect, indirect → direct (reverse sear) of direct → indirect; roosterkeuze per fase en optionele accessoire-inventaris voor beide kamado's.
- **Roosteradvies:** RVS, gietijzer, plancha of pizzasteen, hitteschildvermelding en indicatie van ontbrekende accessoires.
- **Tijdlijn:** methodefasen en optelbare ombouw/opstooktijd bij gecombineerde bereidingen; waarschuwingen bij gelijktijdige temperatuur-, rooster- en opstellingsconflicten. Ombouw tussen losse gerechten wordt gewaarschuwd, niet automatisch verschoven.
- **Offline receptgenerator:** plak recepttekst, analyseer naam, ingrediënten, temperaturen, tijden, bereidingsmethode en losse stappen. Onduidelijke of ontbrekende waarden blijven zichtbaar als ontbrekend. Concept is te bewerken en wordt pas na bevestiging opgeslagen. Geen extern AI-model of sleutel nodig.
- **Receptstappen:** bewerken, toevoegen, verwijderen en herschikken op de gerechtkaart; uitgebreid draaiboek blijft beschikbaar.
- **Compatibiliteit:** oorspronkelijke serveertijd, MEATER Pro/Plus, beoordelingen, lokale bibliotheek, HACS-dashboardkaart en GitHub Pages behouden. JSON-plan import/export ondersteunt de nieuwe velden.
- **Standaardrecept:** ‘Pulled pork op brood’ met negen stappen, toegevoegd sinds de vorige tag.
- **Testen:** uitgebreider browser-DOM-testpakket en controle van JavaScript-syntax en HACS-repository.

**Let op:** kerntemperatuur en bereidingsduur uit automatisch gelezen recepten zijn géén veiligheidscontrole. Bij gecombineerde gerechten worden wisselminuten expliciet geteld; daadwerkelijke warmtestabilisatie blijft handmatig te beoordelen. Live MEATER-test en iPhone Safari hardwaretest zijn niet uitgevoerd door de CI.

# Wijzigingen

## v4.1.0 — Recepten, evaluaties en twee MEATER-temperatuurlijnen (voorbereid)

- Stap 04: elke bereiding is uitklapbaar met ingrediënten, voorbereiden, garen, rusten en aansnijden.
- Nieuw voorbeeldrecept Ribeye 500 g met reverse-sear, indirect/direct kamado-temperatuur en snijtips.
- Recepten importeren met publieke Recipe JSON-LD als CORS dit toestaat; plakken van recepttekst blijft altijd beschikbaar. Eigen recepten opgeslagen in lokale receptenbibliotheek.
- Uitgebreide instructies per gerecht bewerken via een uitklapbare recepteditor.
- Na een bereiding beoordeling, werkelijke eindkern en leerpunten bewaren; hergebruik via lokale reviewhistorie, los van je huidige planning.
- MEATER Pro en Plus: grafiek met *kerntemperatuur* en *omgevingstemperatuur*, tijdstippen, kleuren en Celsius-schaal. Alleen echte sensorwaarden, geen demo-grafiek.
- Home Assistant-dashboardbrug blijft ongewijzigd in werking; bron-URL krijgt een cache-bust naar v4.1.0.
- De bestaande planning, tijdlijnen, temperatuurconflicten, JSON-planexport, print, slimme bijsturing en mobiele bediening blijven intact.
- Let op: browseropslag is apparaatgebonden; een site die CORS blokkeert kan niet rechtstreeks automatisch worden ingelezen.

## v4.0.0 — Eerste GitHub/HACS-uitgave

- Bestaande complete BBQ-bereidingsplanner v4 opgenomen zonder wijzigingen aan de HTML-functionaliteit.
- Home Assistant-dashboardbridge verpakt voor HACS met alle benodigde bestanden in `dist/`.
- De dashboard-JavaScriptmodule heet nu `bbq_planner_card.js`, gelijk aan de naam van de GitHub-repository.
- Afzonderlijke voorbeeld- en livemeldingen blijven behouden; geen externe API-sleutels nodig.
- GitHub Actions HACS-validatie toegevoegd.
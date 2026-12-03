# Nacontrole issue #35 — mobiel UX-herontwerp (3 december 2026)

**Doel:** vaststellen welke punten van issue #35 inmiddels zijn opgelost, op basis van de actuele broncode en lokale tests. **Alleen documentatie**; geen productcode gewijzigd, niets gepubliceerd, geen workflows gestart.
**Gelezen/getest op:** `main` `2d03d36` (v5.15.0, gepubliceerd). Issue #35 staat nog **open** (laatste update 8 november). De uitwerking is gemerged via PR #36 (merge `7c6bd8a`, release v5.2.0) en verder uitgebouwd in v5.3–v5.15. Ontwerp en risico's: `docs/BBQ_MOBILE_UX_REDESIGN.md`.

## 1. Punt voor punt
| # | Punt uit het issue | Stand | Bewijs in de code | Lokale test |
|---|---|---|---|---|
| 1 | **Statusbalk overlapt kop/inhoud (BLOCKER)** | **Opgelost in de bron** | `dist/bbq-v5.css:3` (`--v5-safe-top/bottom` uit `env(safe-area-inset-*)`), `:5` (`body.v5-ready .shell` met `calc(12px + var(--v5-safe-top))`), `:74` (terugknop), `bbq-v520.css:7` (scrim onder de statusbalk) en `:10` (focusmodus), `bbq-v510.css:24` (sticky live-balk) | `v520-mobile-ux` (Chromium, geëmuleerde safe area 59/34 px): 320, 375, 390, 430, 768 en 1280 px geslaagd, o.a. "focus mode opens below the status bar", "NU DOEN action visible above the tab bar" |
| 2 | **Live te lang / focus op primaire actie** | **Opgelost** | `dist/bbq-v5.js` `live()`/`liveDish()`: volgorde statusbalk → NU DOEN → kamadokaarten → ≤ 3 vervolgtaken met "Toon alle" → details → 2×2 acties | assertions: "Live order status → NU DOEN → dish cards → next → details → actions", "exactly one primary action on Live", "at most three next tasks", "all tasks one tap away", "30-second clock does not rebuild Live DOM" |
| 3 | **Meer is een lange verzameling** | **Opgelost** | `organizeMore()` in `dist/bbq-v5.js`; groepen Koken / Koppelingen / Gegevens / App en info met snelkeuze (`bbq-v520.css` `.v520-group`) | "four ordered groups", "history shortcut opens history", "MEATER panel and focus reachable from Meer", terugknop-assertions; opslagsleutels ongewijzigd ("no new storage keys") |
| 4 | **Recepten: grote tegels, lege bibliotheek eerst, geen directe zoek-/toevoegactie** | **Grotendeels opgelost, één punt waarschijnlijk open** | `organizeRecipes()`: compacte brontabs, import/export/sync achter één uitklapper; stap "Kies je gerechten" heeft zoekveld (`dist/bbq-v5.js:140`), de receptencatalogus heeft `#v48-search`. **Open:** het ontwerpdocument (§9) meldt dat de *eigen bibliotheek* geen eigen zoekveld heeft; ik heb niet gevonden dat dit later is toegevoegd (wel niet uitputtend gezocht) | "one library panel on Recepten", "import feedback stays visible" |
| 5 | **Herhaalde kaders/typografie, 44×44-doelen** | **Deels aangetoond** | tokens en `min-height:44px` op invoer (`.v48-filters`), nieuwe schermstijlen gebundeld in `bbq-v520.css` | `v520-mobile-ux` meet begrenzingen en overlap; de test is **geen** volledige 44×44-meting van elk element |
| 6 | **Oude sessie / "serveertijd verstreken" eerlijk tonen** | **Aanwezig** | tekst "verstreken" 4× in `dist/bbq-v5.js` | geen aparte assertie gevonden in de uitgevoerde test |
| – | **Geen engine-, opslag- of v6-wijziging** | **Bevestigd voor v5.2**; latere versies niet opnieuw per regel gecontroleerd | `v520-mobile-ux`: "no new storage keys", "v6 preview leaves the v5 plan untouched" | zelfde test |
| – | **Terug naar de juiste plek (Meer/Live/Vandaag)** | Aanwezig | – | tien terugknop-assertions geslaagd |

## 2. Wat lokaal is uitgevoerd (geen GitHub Actions)
Omgeving: Linux, Node 22.23.5, Playwright-Chromium (geen WebKit), jsdom 26. Commit `2d03d36`.
* 31 niet-browser testopdrachten uit `validate.yml` (jsdom/Node): **31/31 geslaagd**.
* `BBQ_ENGINES=chromium node tests/v520-mobile-ux.mjs`: **6 breedtes (320–1280 px) geslaagd**, afsluitcode 0.
* `mobile-bounds` (Chromium-gedeelte): geslaagd voor PWA en HA-iframe op 320–768 px; het WebKit-gedeelte kon niet draaien.
* Niet uitvoerbaar hier: alle WebKit-tests (`browserType.launch: Executable doesn't exist`), o.a. het WebKit-deel van `mobile-bounds` en `v551-panel-fullscreen`.

## 3. Wat open blijft
1. **Echte iPhone** (standalone PWA, Safari) en **HA-iframe**: nooit getest; de safe-area is alleen **geëmuleerd**. Dit blijft een fysieke acceptatie voor u.
2. **WebKit** is lokaal niet beschikbaar; alleen een omgeving met WebKit (of de CI) kan dat deel bewijzen.
3. **Eigen zoekveld in de receptenbibliotheek** (punt 4) — kleine, concrete verbetering; eerst bevestigen op het toestel of het nog nodig is.
4. Aparte 44×44-meting van alle tikdoelen en een assertie op de "verstreken"-weergave ontbreken als test.

## 4. Advies
Issue #35 kan **niet volledig worden gesloten** zonder uw fysieke iPhone-controle (punt 1 hierboven). Als die goed uitvalt, kan het issue worden gesloten met een verwijzing naar v5.2.0 en dit document; punt 3 kan als aparte, kleinere issue worden voortgezet. Ik heb het issue niet aangepast of gesloten.

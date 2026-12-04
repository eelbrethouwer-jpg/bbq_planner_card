# Testpakket BBQ Planner (v5.15.0 + nachtfixes)

Status: **developer-tested** (lokaal door Claude gedraaid, zie `RESULTATEN_LOKAAL.md`). **Niet onafhankelijk getest.** Behandel dit pakket als onbetrouwbare uitvoerbare code tot het is beoordeeld.

## Wat dit is
Een overdraagbaar pakket voor onafhankelijke validatie van de BBQ Planner (statische PWA + Home Assistant-kaart). Neutraal manifest (`manifest.json`, schema `homehub-testpakket/1`) en een afhankelijkheidsvrije runner (`run.mjs`). Het bevat geen TestLab-protocol.

Basis: branch `nacht/bbq-integratie` (origin/main `2d03d36` = v5.15.0 plus zes kleine fixes met regressietests). De bestaande tests in `tests/` worden **aangeroepen, niet gedupliceerd**; nieuwe tests staan in `testpakket/tests/`.

## Draaien (vanuit de repo-root)
```
npm install --no-save jsdom@26
# Playwright moet vanuit de repo te vinden zijn (globaal of lokaal), bijv.:
#   mkdir -p node_modules && ln -sfn /opt/node22/lib/node_modules/playwright node_modules/playwright && ln -sfn /opt/node22/lib/node_modules/playwright-core node_modules/playwright-core
# (npm install --no-save ruimt die symlinks op: maak ze daarna opnieuw)
node testpakket/run.mjs --verify                 # integriteit (sha256 van alle bestanden in het manifest)
node testpakket/run.mjs --list
node testpakket/run.mjs --profile smoke          # streef 5 min
node testpakket/run.mjs --profile regression     # streef 25 min
node testpakket/run.mjs --profile full           # streef 60 min
# opties: --out <map>  --only <test-id>  --keep-tmp
```
Uitvoer: `uitvoer/result-<profiel>.json`, `uitvoer/junit-<profiel>.xml`, `uitvoer/screenshots/` (alleen door tp-mobiel en tp-e2e-sessie met `SCREENSHOTS_DIR`). Exitcodes: 0 geslaagd en volledig, 1 mislukt/time-out, 2 onvolledig (een niet-uitgevoerde test is nooit geslaagd), 3 manifest/integriteit, 4 gebruik. Tests lopen sequentieel.

Alle tests zijn deterministisch: nagebootste klok (Playwright `clock`, bevroren via `pauseAt`), vaste fixtures, geen netwerk buiten `127.0.0.1` (websitefixtures worden met `page.route` op een `.invalid`-domein nagebootst), geen echte gegevens of secrets. Verwachte tijden worden in de tests zelf met epoch/Intl-rekenwerk bepaald (orakel), niet met app-functies; de tijdlijn van de end-to-end-test staat handmatig uitgewerkt in de kop van `tests/tp-e2e-sessie.mjs`.

## Nieuwe tests (`testpakket/tests/`)
| Test | Dekt |
| --- | --- |
| `tp-planning` | gezamenlijke serveertijd, meerdere gerechten op twee kamado's, rusttijden, voorverwarmen, bereiding over middernacht, conflicten (direct/indirect, temperatuur, andere kamado, niet-overlappend), voorbereiding de avond ervoor |
| `tp-import` | receptenimport uit tekst en website-fixtures (JSON-LD, @graph, HowToSection), geldig en ongeldig, HTML-injectie, extreem lange tekst, CORS/404/ongeldige link, opslaan met validatie |
| `tp-meater` | gesimuleerde MEATER-temperaturen via een iframe-testhost: vers = LIVE, oplopend, vertraagd, `unavailable`/`unknown`, herstel, bericht van de pagina zelf genegeerd, niets in opslag |
| `tp-opslag` | behoud van bestaande localStorage-gegevens (oude vormen), bibliotheek export/import (samenvoegen, vervangen, ongeldig, annuleren), verwijderen, boodschappenlijst met orakel (eenheden, schaling, dubbelen) |
| `tp-mobiel` | iPhone 390x844, 320x640, tablet 1280x800, desktop 1440x900: onderbalk, tabs, geen horizontale scroll, geen overlap, herladen, bevestigingspaneel, screenshots |
| `tp-e2e-sessie` | complete fictieve sessie: selectie (zoeken) -> planning -> voorbereiding -> Live (aansteken, starten, uitloop, bijsturen, herladen = hervatten, rusten, gereed) -> afronden (reviews/historie) |

Overige dekking komt van de bestaande tests (zie `manifest.json`): rekenengine en ETA (`eta-engine`, `v6-*`, `v570-planning`, `v580-eta-no-probe`, met TZ-varianten), live/MEATER (`v522`, `v530`, `v540`, `v550`), opslag en data-upgrade (`v520-data-upgrade`, `v6-pr3-storage`), generator (`v5110`), mobiele UX (`v520-mobile-ux`, `mobile-bounds`), en de fixes uit de nacht (`v5151`-`v5156`).

## WebKit en echte apparaten: NIET UITGEVOERD
Veel bestaande browsertests starten na het Chromium-deel ook WebKit, dat hier ontbreekt. `lib/zonder-webkit.cjs` (via `NODE_OPTIONS`) laat zo'n test dan eindigen met de regel `WEBKIT: NIET UITGEVOERD`; alleen het Chromium-deel is dus bewezen. Is WebKit aanwezig, dan doet de voorlader niets. Echte iPhone/Safari/PWA-standalone, echte Home Assistant en echte MEATER zijn nooit uitgevoerd.

## Handmatige acceptatie
Zie `manual_checks` in het manifest: echte iPhone (safe areas, toetsenbord, onderbalk), WebKit-run, Home Assistant-kaart met echte MEATER (vers/verouderd/ontbrekend), offline gebruik van de geïnstalleerde PWA.

## Bekende beperkingen
- De app kent twee kamado-plekken (Groot en Klein); "twee grote kamado's" is niet apart te modelleren. De e2e-sessie gebruikt beide plekken met twee gerechten per plek.
- De publicatie-guards (`v5-publication-guard*`, `release-workflow`, `v6-pr3-publish-guard`) horen bij de releasecontrole in CI en zijn bewust niet opgenomen.
- Geheugen wordt alleen gemeten als `/usr/bin/time` bestaat.
- De runner telt alleen testaantallen uit herkenbare regels ("N geslaagd, M mislukt"); bestaande tests met een andere uitvoer tellen als geslaagd bij afsluitcode 0 (`min_passed` 0).

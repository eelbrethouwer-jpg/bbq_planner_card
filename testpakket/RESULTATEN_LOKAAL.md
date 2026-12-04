# Lokale resultaten testpakket BBQ Planner

Status: **developer-tested**. Lokaal gedraaid door Claude op `de commit in manifest.json`; NIET onafhankelijk getest. Omgeving: Linux (container), Node v22, Chromium via globale Playwright. WebKit, echte iPhone, echte Home Assistant en echte MEATER: **NIET UITGEVOERD**.
Geheugen: niet gemeten (`/usr/bin/time` ontbreekt in deze omgeving). Ruwe uitvoer: `resultaten/result-<profiel>.json` en `junit-<profiel>.xml`.

## Profiel smoke: GESLAAGD (afsluitcode 0)
Start 2026-12-04T05:58:51.796Z; duur 14.2 s (streef 5 min); node v22.23.5; 4 cpu; totalen {'passed': 9, 'failed': 0, 'not_run': 0, 'manual': 0}.

| test | status | duur (s) | geslaagd/mislukt (indien herkend) |
| --- | --- | --- | --- |
| afhankelijkheden | geslaagd | 0.2 | 1/0 |
| best-smoke | geslaagd | 5.0 | - |
| best-v5-smoke | geslaagd | 1.6 | - |
| best-pwa-smoke | geslaagd | 0.0 | - |
| best-version-consistency | geslaagd | 0.0 | - |
| best-v520-nav-smoke | geslaagd | 1.6 | - |
| best-v6-engine | geslaagd | 0.1 | - |
| best-eta-engine | geslaagd | 1.3 | - |
| tp-planning | geslaagd | 4.3 | 30/0 |

## Profiel regression: GESLAAGD (afsluitcode 0)
Start 2026-12-04T05:59:09.076Z; duur 115.3 s (streef 25 min); node v22.23.5; 4 cpu; totalen {'passed': 51, 'failed': 0, 'not_run': 0, 'manual': 0}.

| test | status | duur (s) | geslaagd/mislukt (indien herkend) |
| --- | --- | --- | --- |
| afhankelijkheden | geslaagd | 0.2 | 1/0 |
| best-smoke | geslaagd | 5.1 | - |
| best-v5-smoke | geslaagd | 2.0 | - |
| best-v501-smoke | geslaagd | 1.0 | - |
| best-v510-smoke | geslaagd | 2.2 | - |
| best-v520-nav-smoke | geslaagd | 1.5 | - |
| best-v522-live-meater | geslaagd | 0.9 | - |
| best-v523-schedule-no-redraw | geslaagd | 1.0 | - |
| best-v530-live-card | geslaagd | 2.0 | - |
| best-v540-eta-live | geslaagd | 5.5 | - |
| best-v550-session-restore | geslaagd | 2.9 | - |
| best-v560-notifications | geslaagd | 9.1 | - |
| best-v520-data-upgrade | geslaagd | 1.1 | - |
| best-v6-engine | geslaagd | 0.1 | - |
| best-v6-shadow | geslaagd | 3.0 | - |
| best-v6-optimizer | geslaagd | 0.1 | - |
| best-v6-pr3 | geslaagd | 0.4 | - |
| best-v6-pr3-apply-proposal | geslaagd | 0.1 | - |
| best-v6-pr3-storage | geslaagd | 0.1 | - |
| best-v6-pr3-live-apply | geslaagd | 0.1 | - |
| best-v6-pr3-proposal-draft | geslaagd | 0.1 | - |
| best-v6-pr3-preboot | geslaagd | 0.4 | - |
| best-v6-pr3-legacy-bridge | geslaagd | 0.8 | - |
| best-eta-engine | geslaagd | 1.3 | - |
| best-v570-planning | geslaagd | 0.1 | - |
| best-v580-eta-no-probe | geslaagd | 0.1 | - |
| best-pwa-smoke | geslaagd | 0.1 | - |
| best-v5130-catalogus | geslaagd | 0.0 | - |
| best-version-consistency | geslaagd | 0.0 | - |
| best-v6-engine-tz-ny | geslaagd | 0.1 | - |
| best-v6-engine-tz-kiritimati | geslaagd | 0.1 | - |
| best-v6-optimizer-tz-ny | geslaagd | 0.2 | - |
| best-v6-optimizer-tz-kiritimati | geslaagd | 0.1 | - |
| best-eta-engine-tz-ny | geslaagd | 1.3 | - |
| best-eta-engine-tz-kiritimati | geslaagd | 1.2 | - |
| best-v570-planning-tz-ny | geslaagd | 0.1 | - |
| best-v570-planning-tz-kiritimati | geslaagd | 0.0 | - |
| best-v580-eta-no-probe-tz-ny | geslaagd | 0.0 | - |
| best-v580-eta-no-probe-tz-kiritimati | geslaagd | 0.1 | - |
| tp-planning | geslaagd | 4.8 | 30/0 |
| tp-import | geslaagd | 3.5 | 25/0 |
| tp-meater | geslaagd | 5.3 | 13/0 |
| tp-opslag | geslaagd | 8.9 | 38/0 |
| tp-e2e-sessie | geslaagd | 11.7 | 36/0 |
| best-v5131-planning-live | geslaagd | 14.7 | - |
| best-v5151-bibliotheek-zoeken | geslaagd | 3.2 | - |
| best-v5152-afgeronde-gerechten | geslaagd | 5.1 | - |
| best-v5153-keuze-zoeken | geslaagd | 2.0 | - |
| best-v5154-boodschappen | geslaagd | 2.0 | - |
| best-v5155-score-afgerond | geslaagd | 3.6 | - |
| best-v5156-live-wachtend-gerecht | geslaagd | 6.2 | - |

## Profiel full: GESLAAGD (afsluitcode 0)
Start 2026-12-04T06:01:04.407Z; duur 492.5 s (streef 60 min); node v22.23.5; 4 cpu; totalen {'passed': 67, 'failed': 0, 'not_run': 0, 'manual': 0}.

| test | status | duur (s) | geslaagd/mislukt (indien herkend) |
| --- | --- | --- | --- |
| afhankelijkheden | geslaagd | 0.2 | 1/0 |
| best-smoke | geslaagd | 6.1 | - |
| best-v5-smoke | geslaagd | 2.1 | - |
| best-v501-smoke | geslaagd | 0.9 | - |
| best-v510-smoke | geslaagd | 2.3 | - |
| best-v520-nav-smoke | geslaagd | 1.7 | - |
| best-v522-live-meater | geslaagd | 0.9 | - |
| best-v523-schedule-no-redraw | geslaagd | 1.0 | - |
| best-v530-live-card | geslaagd | 2.5 | - |
| best-v540-eta-live | geslaagd | 5.7 | - |
| best-v550-session-restore | geslaagd | 2.9 | - |
| best-v560-notifications | geslaagd | 9.4 | - |
| best-v520-data-upgrade | geslaagd | 1.3 | - |
| best-v6-engine | geslaagd | 0.1 | - |
| best-v6-shadow | geslaagd | 3.5 | - |
| best-v6-optimizer | geslaagd | 0.1 | - |
| best-v6-pr3 | geslaagd | 0.4 | - |
| best-v6-pr3-apply-proposal | geslaagd | 0.1 | - |
| best-v6-pr3-storage | geslaagd | 0.1 | - |
| best-v6-pr3-live-apply | geslaagd | 0.1 | - |
| best-v6-pr3-proposal-draft | geslaagd | 0.1 | - |
| best-v6-pr3-preboot | geslaagd | 0.4 | - |
| best-v6-pr3-legacy-bridge | geslaagd | 0.9 | - |
| best-eta-engine | geslaagd | 1.2 | - |
| best-v570-planning | geslaagd | 0.1 | - |
| best-v580-eta-no-probe | geslaagd | 0.1 | - |
| best-pwa-smoke | geslaagd | 0.1 | - |
| best-v5130-catalogus | geslaagd | 0.1 | - |
| best-version-consistency | geslaagd | 0.1 | - |
| best-v6-engine-tz-ny | geslaagd | 0.1 | - |
| best-v6-engine-tz-kiritimati | geslaagd | 0.1 | - |
| best-v6-optimizer-tz-ny | geslaagd | 0.1 | - |
| best-v6-optimizer-tz-kiritimati | geslaagd | 0.1 | - |
| best-eta-engine-tz-ny | geslaagd | 1.1 | - |
| best-eta-engine-tz-kiritimati | geslaagd | 1.5 | - |
| best-v570-planning-tz-ny | geslaagd | 0.1 | - |
| best-v570-planning-tz-kiritimati | geslaagd | 0.1 | - |
| best-v580-eta-no-probe-tz-ny | geslaagd | 0.1 | - |
| best-v580-eta-no-probe-tz-kiritimati | geslaagd | 0.0 | - |
| best-mobile-bounds | geslaagd (WebKit-deel NIET UITGEVOERD) | 33.0 | - |
| best-v6-pr3-browser | geslaagd (WebKit-deel NIET UITGEVOERD) | 1.4 | - |
| best-v6-pr3-lock-browser | geslaagd (WebKit-deel NIET UITGEVOERD) | 0.8 | - |
| best-v6-pr3-real-v5-browser | geslaagd (WebKit-deel NIET UITGEVOERD) | 7.7 | - |
| best-v520-mobile-ux | geslaagd | 78.5 | - |
| best-v550-live-timeline | geslaagd (WebKit-deel NIET UITGEVOERD) | 25.5 | - |
| best-v551-panel-fullscreen | geslaagd | 11.3 | - |
| best-v570-planning-ui | geslaagd (WebKit-deel NIET UITGEVOERD) | 34.4 | - |
| best-v580-no-probe-ui | geslaagd | 46.3 | - |
| best-v590-cleanup | geslaagd (WebKit-deel NIET UITGEVOERD) | 20.6 | - |
| best-v5100-fasedoelen | geslaagd | 31.8 | - |
| best-v5110-generator | geslaagd | 2.8 | - |
| best-v5120-geen-dialogen | geslaagd (WebKit-deel NIET UITGEVOERD) | 41.6 | - |
| best-v5121-paneel-in-beeld | geslaagd (WebKit-deel NIET UITGEVOERD) | 13.0 | - |
| best-v5131-planning-live | geslaagd | 13.9 | - |
| best-v5150-sessiehistorie | geslaagd (WebKit-deel NIET UITGEVOERD) | 6.6 | - |
| best-v5151-bibliotheek-zoeken | geslaagd | 2.4 | - |
| best-v5152-afgeronde-gerechten | geslaagd | 4.6 | - |
| best-v5153-keuze-zoeken | geslaagd | 1.9 | - |
| best-v5154-boodschappen | geslaagd | 1.8 | - |
| best-v5155-score-afgerond | geslaagd | 3.5 | - |
| best-v5156-live-wachtend-gerecht | geslaagd | 6.1 | - |
| tp-planning | geslaagd | 4.0 | 30/0 |
| tp-import | geslaagd | 3.5 | 25/0 |
| tp-meater | geslaagd | 4.9 | 13/0 |
| tp-opslag | geslaagd | 8.4 | 38/0 |
| tp-mobiel | geslaagd | 23.8 | 60/0 |
| tp-e2e-sessie | geslaagd | 11.1 | 36/0 |

## Niet uitgevoerd / niet bewezen
- WebKit-delen van 10 bestaande browsertests (zie `NIET UITGEVOERD` hierboven); echte iPhone/Safari; echte HA/MEATER; offline-PWA met service worker; publicatie-guards uit CI (bewust niet in het pakket).
- Geheugenmeting (geen `/usr/bin/time`).

## Controle dat nieuwe tests echt kunnen falen (mutaties, daarna teruggezet)
- tp-planning: `autostart`-formule in calc() gewijzigd (rust niet meegeteld) gaf 6 mislukte controles.
- tp-e2e-sessie: de Live-fix voor wachtende gerechten uitgeschakeld gaf de verwachte mislukking op de kaart van gerecht D.
- Eerdere nachttests v5152, v5154, v5155, v5156 zijn tegen de oude code rood bevonden.

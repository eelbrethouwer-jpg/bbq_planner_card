# Regressiebewijs BBQ Planner — herstelronde 6 (14-12-2026)

Lokaal bewijs op commit `504945d4a9900a40130e230b13504b92fdb49756` (branch `claude/pitmaster-herstel-6`; daarna alleen dit bewijsbestand). Geen geverifieerde GitHub-CI, geen echte iPhone/HA/MEATER. **WebKit niet geïnstalleerd:** 14 browsertests konden niet volledig draaien; hun Chromium-delen zijn aanvullend gedraaid met tijdelijke, niet-gecommitte kopieën zonder de WebKit-engine (onderaan). WebKit is niet gecontroleerd.

- commit: `504945d4a9900a40130e230b13504b92fdb49756`
- branch: `claude/pitmaster-herstel-6`
- dirty: `false`
- node: `v22.23.5`
- os: `Linux 6.18.44-fc-v1607 x64`
- tz: `UTC`
- command: `node tests/run-local-regression.mjs --out=/tmp/claude-0/s/352650954350/scratchpad/bbq-r6.md`
- Testruns: 67; geslaagd: 53 (waarvan 4 alleen Chromium, WebKit niet gecontroleerd); mislukt: 0; niet uitgevoerd (ontbrekende browser): 14; overgeslagen: 0

Een testrun is één testbestand (met eventuele tijdzonevariant); een bestand telt als geslaagd bij exitcode 0. Dit is lokaal bewijs, geen geverifieerde GitHub-CI.

| Test | Uitkomst | Seconden | Opmerking |
|---|---|---|---|
| eta-engine.mjs | geslaagd | 1.3 | 26/26 ETA-cases geslaagd (TZ=standaard) |
| eta-engine.mjs [TZ=America/New_York] | geslaagd | 1.2 | 26/26 ETA-cases geslaagd (TZ=America/New_York) |
| eta-engine.mjs [TZ=Pacific/Kiritimati] | geslaagd | 1.3 | 26/26 ETA-cases geslaagd (TZ=Pacific/Kiritimati) |
| mobile-bounds.mjs | NIET UITGEVOERD | 34.3 | webkit niet geïnstalleerd in deze omgeving |
| pitmaster-agent.mjs | geslaagd | 0.2 | 9/9 Pitmaster-controles geslaagd |
| pitmaster-app-integratie.mjs | geslaagd | 15.7 | 21/21 integratiecontroles geslaagd |
| pitmaster-herstel.mjs | geslaagd | 0.8 | 16/16 herstelcontroles geslaagd |
| pitmaster-herstel2.mjs | geslaagd | 0.2 | 7/7 herstelcontroles geslaagd |
| pitmaster-herstel3.mjs | geslaagd | 0.1 | 3/3 herstelcontroles geslaagd |
| pitmaster-kerst-simulatie.mjs | geslaagd | 0.7 | 10/10 simulatiecontroles geslaagd (alle metingen FICTIEF) |
| pwa-smoke.mjs | geslaagd | 0.0 | OK PWA v5.18.2 static checks |
| release-workflow.mjs | geslaagd | 6.2 | OK release-workflow: 29 casussen geslaagd (echte v5.18.2: niet goedgekeurd → geen publicatie) |
| smoke.mjs | geslaagd | 4.5 |     at process.processTimers (node:internal/timers:521:7) undefined |
| v5-publication-guard-negative.mjs | geslaagd | 10.4 | v5-publicatiebewaking: alle 41 verboden mutaties gedetecteerd |
| v5-publication-guard.mjs | geslaagd | 0.3 | v5-publicatiebewaking: OK |
| v5-smoke.mjs | geslaagd | 1.6 | OK BBQ Planner v5: welcome, backup, selection, planning, prep, live tasks, legacy access, resume |
| v501-smoke.mjs | geslaagd | 1.1 | OK v5.0.1 recipe tabs: generators, saved library, BBQ Junkie, keyboard, v5 session links |
| v510-smoke.mjs | geslaagd | 2.2 | OK v5.1.1: cooking access, dates, unused kamado, single nav, live order, render retention, exact recipe IDs, fresh/stale |
| v5100-fasedoelen.mjs | geslaagd (alleen Chromium) | 63.9 | PASS v5.10.0 fasedoelen (coreAt): 118 checks (chromium; FIXTURES, geen HA/MEATER/iPhone) |
| v5110-generator.mjs | geslaagd (alleen Chromium) | 5.3 | v5.11.0 generator reverse sear: 125 controles geslaagd (chromium) |
| v5120-geen-dialogen.mjs | NIET UITGEVOERD | 41.6 | webkit niet geïnstalleerd in deze omgeving |
| v5121-paneel-in-beeld.mjs | NIET UITGEVOERD | 12.9 | webkit niet geïnstalleerd in deze omgeving |
| v5130-catalogus.mjs | geslaagd | 0.0 | OK v5.14.0 catalogus: 35 recepten, 218 controles |
| v5131-planning-live.mjs | NIET UITGEVOERD | 13.8 | webkit niet geïnstalleerd in deze omgeving |
| v5150-sessiehistorie.mjs | NIET UITGEVOERD | 6.6 | webkit niet geïnstalleerd in deze omgeving |
| v5160-familie.mjs | NIET UITGEVOERD | 3.3 | webkit niet geïnstalleerd in deze omgeving |
| v5170-voorraad.mjs | NIET UITGEVOERD | 3.5 | webkit niet geïnstalleerd in deze omgeving |
| v5180-sync-apparaten.mjs | geslaagd | 7.5 | OK v5.18.2 sync: 32 checks (FIXTURE: nagebootste HA-opslag, geen echte HA-app of iPhone) |
| v520-data-upgrade.mjs | geslaagd | 1.2 | PASS v5.1.1 → v5.18.2 same-origin jsdom data upgrade: 3 dishes, date/time, pantry, tasks, local cookbook, deleted recipe |
| v520-mobile-ux.mjs | NIET UITGEVOERD | 77.1 | webkit niet geïnstalleerd in deze omgeving |
| v520-nav-smoke.mjs | geslaagd | 1.7 | PASS v5.2 navigation smoke (back destination, bottom nav, MEATER/focus reachability, list semantics) |
| v522-live-meater.mjs | geslaagd | 0.9 | PASS v5.2.2 MEATER Live: instant HA update, age ticks, stale cutoff, no persisted changes |
| v523-schedule-no-redraw.mjs | geslaagd | 0.9 | PASS v5.2.3: clock updates only text, due-status transition, details retained, no DOM redraw or storage changes |
| v530-live-card.mjs | geslaagd | 1.9 | PASS v5.3.0 two dishes on one kamado: two cards with their own probe; duplicate probe refused |
| v540-eta-live.mjs | geslaagd | 6.6 | PASS PITMASTER-06 HA card history: meetmoment = last_changed (lc) wanneer die afwijkt van last_updated (lu) |
| v550-live-timeline.mjs | NIET UITGEVOERD | 25.3 | webkit niet geïnstalleerd in deze omgeving |
| v550-session-restore.mjs | geslaagd | 2.9 | PASS v5.5 bug 1: tap toggles, "+1" adds a portion, last portion removed first, started dish kept with a message |
| v551-panel-fullscreen.mjs | geslaagd (alleen Chromium) | 21.9 | OK v5.5.1 panel full screen: 88 checks (FIXTURE HA host; no real HA app, iPhone or safe area) |
| v560-notifications.mjs | geslaagd | 8.7 | OK v5.6.0 notifications (FIXTURES; no real Home Assistant, Companion app, iPhone or MEATER) |
| v570-planning-ui.mjs | NIET UITGEVOERD | 33.7 | webkit niet geïnstalleerd in deze omgeving |
| v570-planning.mjs | geslaagd | 0.1 | OK v5.7.0 planningshulp: 20 gevallen (FIXTURES; TZ=standaard) |
| v570-planning.mjs [TZ=America/New_York] | geslaagd | 0.0 | OK v5.7.0 planningshulp: 20 gevallen (FIXTURES; TZ=America/New_York) |
| v570-planning.mjs [TZ=Pacific/Kiritimati] | geslaagd | 0.1 | OK v5.7.0 planningshulp: 20 gevallen (FIXTURES; TZ=Pacific/Kiritimati) |
| v580-eta-no-probe.mjs | geslaagd | 0.1 | OK v5.8.0 schatting zonder probe: 26 gevallen (FIXTURES; TZ=standaard) |
| v580-eta-no-probe.mjs [TZ=America/New_York] | geslaagd | 0.1 | OK v5.8.0 schatting zonder probe: 26 gevallen (FIXTURES; TZ=America/New_York) |
| v580-eta-no-probe.mjs [TZ=Pacific/Kiritimati] | geslaagd | 0.1 | OK v5.8.0 schatting zonder probe: 26 gevallen (FIXTURES; TZ=Pacific/Kiritimati) |
| v580-no-probe-ui.mjs | geslaagd (alleen Chromium) | 88.5 | PASS v5.8.0 schatting zonder probe + kern invoeren: 96 checks (chromium; FIXTURES, geen HA/MEATER/iPhone) |
| v590-cleanup.mjs | NIET UITGEVOERD | 20.3 | webkit niet geïnstalleerd in deze omgeving |
| v6-engine.mjs | geslaagd | 0.1 | PASS 56 v6 oracle scenarios |
| v6-engine.mjs [TZ=America/New_York] | geslaagd | 0.1 | PASS 56 v6 oracle scenarios |
| v6-engine.mjs [TZ=Pacific/Kiritimati] | geslaagd | 0.1 | PASS 56 v6 oracle scenarios |
| v6-optimizer.mjs | geslaagd | 0.1 | PASS 27 PR2 optimizer oracles |
| v6-optimizer.mjs [TZ=America/New_York] | geslaagd | 0.1 | PASS 27 PR2 optimizer oracles |
| v6-optimizer.mjs [TZ=Pacific/Kiritimati] | geslaagd | 0.1 | PASS 27 PR2 optimizer oracles |
| v6-pr3-apply-proposal.mjs | geslaagd | 0.1 | PASS PR3 apply proposal: v5 schema preservation, no mutation, stale input, tamper, unverified fit, whole-slot delay, loc |
| v6-pr3-browser.mjs | NIET UITGEVOERD | 1.2 | webkit niet geïnstalleerd in deze omgeving |
| v6-pr3-legacy-bridge.mjs | geslaagd | 0.8 | PASS PR3 actual v5 DOM bridge: cancel, confirmation, persisted kamado, no backup/session regression, recovery |
| v6-pr3-live-apply.mjs | geslaagd | 0.1 | PASS 11 PR3 live bridge cases: apply, cancel, stale, tamper, cross-tab, rollback, reload, fail-closed Web Locks |
| v6-pr3-lock-browser.mjs | NIET UITGEVOERD | 0.7 | webkit niet geïnstalleerd in deze omgeving |
| v6-pr3-preboot.mjs | geslaagd | 0.4 |     at invokeEventListeners (/home/user/bbq_planner_card/node_modules/jsdom/lib/jsdom/living/events/EventTarget-impl.js: |
| v6-pr3-proposal-draft.mjs | geslaagd | 0.1 | PASS 15 PR3 draft-isolation scenarios: explicit save, stale old v5 writer, recoverability, quota, rollback boundaries an |
| v6-pr3-publish-guard.mjs | geslaagd | 0.0 | PASS PR3 beta import version, public sandbox labeling and hidden Apply contract |
| v6-pr3-real-v5-browser.mjs | NIET UITGEVOERD | 7.6 | webkit niet geïnstalleerd in deze omgeving |
| v6-pr3-storage.mjs | geslaagd | 0.1 | PASS 17 PR3 journal scenarios: success, stale, backup, rollback, reload/recovery, errors and unrelated v5 data |
| v6-pr3.mjs | geslaagd | 0.4 | PASS PR3 preview model, mobile DOM, XSS, explicit confirmation, Worker cancellation/stale results, immutability |
| v6-shadow.mjs | geslaagd | 3.0 | PASS v6-shadow 8 parity and 6 explicit intentional differences |
| version-consistency.mjs | geslaagd | 0.0 | OK positive mutation: consistent future version 5.18.3 accepted |

## Aanvullend: Chromium-onderdeel van de 14 WebKit-tests
```
mobile-bounds exit=0 OK mobile bounds: Chromium HA iframe 1024px
v5120-geen-dialogen exit=0 PASS v5.12.0 geen dialogen: 287 controles (chromium, webkit; 390 en 320 px; FIXTURES, geen HA/MEATER
v5121-paneel-in-beeld exit=0 PASS v5.12.1 paneel in beeld: 56 controles (chromium, webkit; 390 en 320 px; hoog iframe; FIXTURES, 
v5131-planning-live exit=0 PASS v5.13.1 planningsmeldingen live: 25 controles
v5150-sessiehistorie exit=0 PASS v5.15.0 sessiehistorie: 60 checks (chromium, webkit; FIXTURES, geen HA/MEATER/iPhone)
v5160-familie exit=0 checks: 28
v5170-voorraad exit=0 checks: 35
v520-mobile-ux exit=0 PASS v5.2 mobile UX: 659 checks (chromium)
v550-live-timeline exit=0 PASS v5.5 live timeline, hero, auto MEATER and freshness: 63 checks (chromium, webkit)
v570-planning-ui exit=0 PASS v5.7.0 planning eenvoudiger: 72 checks (chromium, webkit; FIXTURES, geen HA/MEATER/iPhone)
v590-cleanup exit=0 PASS v5.9.0 opruimen: 91 checks (chromium, webkit; FIXTURES, geen HA/MEATER/iPhone)
v6-pr3-browser exit=0 PASS 3 real PR3 browser scenarios
v6-pr3-lock-browser exit=0 PASS 1 two-tab lock scenarios
v6-pr3-real-v5-browser exit=0 PASS 14 standalone preview browser cases
```

## Bewuste gedragswijzigingen in bestaande tests (PITMASTER-06)
v522/v530/v540/v550: een onveranderde waarde zonder last_reported was "Geen verandering sinds"; nu "Onzeker: de meting is ouder dan vijf minuten". v510-smoke: twee optionele dishvelden (meaterSince, meaterSinceProbe) toegestaan. Fixtures: koppelmoment en metingen na de start.

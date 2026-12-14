# Pitmaster Agent — voorbereiding op de kerstbereidingen (praktijktests)

**Status: voorbereid, niet in de praktijk getest.** De agent geeft **uitsluitend advies** over timing. Hij garandeert **geen voedselveiligheid**, stuurt niets aan en vervangt jouw thermometer en eigen controle niet. De bestaande BBQ Planner-interface en -functionaliteit zijn niet gewijzigd; de agent draait ernaast en leest alleen.

## Wat de agent kan (en met welk bewijs)
| Wens | Gedrag | Bewijs |
|---|---|---|
| Actieve bereidingen herkennen | leest de gesynchroniseerde sessie (`bbq_planner_session_v1`); alleen `phase: cooking`, niet ouder dan 36 u, niet bij een afgesloten sessie | `pitmaster-agent.mjs` |
| MEATER Pro en Plus uitlezen | beide thermometers; °C en °F; onbekende eenheid = geen waarde | `pitmaster-app-integratie.mjs` (app én agent, 14 controles), `pitmaster-herstel*.mjs` |
| Gedeelde serveertijd bewaken | per gerecht het verschil met de serveertijd; **samenvatting** per serveertijd: een gezamenlijk moment wordt alleen genoemd als **alle** gerechten een schatting hebben | `pitmaster-kerst-simulatie.mjs` (fictief) |
| ETA-afwijkingen signaleren | `late` (> 10 min na serveren), `early`, `on_track`; kritiek gerecht in de samenvatting | idem |
| Low-and-slow | zelfde rekenkern als de app, met stall (fasedoelen uit het recept); lange bereidingen worden niet te vroeg "onzeker" | `pitmaster-app-integratie.mjs` (stall) |
| Reverse sear | fase-doel uit het recept (`coreAt`), schroeifase | idem |
| Rusttijd | zit in het gereedmoment | simulatie |
| Meerdere kamado's | gerechten dragen `kamado` (large/small); samenvatting per kamado | simulatie |
| Thermometerwissel | nieuwe koppeling = nieuwe reeks; oude meting telt niet; wissel tussen twee polls is niet te zien | `pitmaster-herstel3.mjs`, simulatie |
| Verouderde/ontbrekende data | > 5 min oud of onbeschikbaar = geen schatting; geen advies | alle suites |
| Onzekere adviezen onderdrukken | `collecting`, `no_data`, `uncertain`, `interrupted` geven nooit `advice`; een val van ≥ 25 °C = "onderbroken" | `pitmaster-herstel*.mjs`, simulatie |

**Beperking om te weten:** er zijn maar twee thermometers. Gerechten zonder thermometer (bijv. een derde of vierde gerecht) krijgen **geen schatting**; ze verschijnen als "zonder betrouwbare schatting". Zit één thermometer aan twee gerechten gekoppeld, dan krijgt geen van beide een schatting.

## Installeren voor kerst (na reviewvoorwaarden en jouw toestemming)
PR #75 mag **pas gemerged worden na de toepasselijke review en jouw expliciete toestemming**. Tot die tijd kun je de agent vanaf de branch draaien zonder merge:
1. Node 22 of nieuwer. `git checkout claude/upbeat-noether-6ke2re` (of de branch die jij kiest).
2. `Copy-Item agent/pitmaster/config.example.json agent/pitmaster/config.json`, zet `HA_TOKEN` (token van **dezelfde HA-gebruiker** als je dashboard) alleen in de omgeving, niet in een bestand.
3. In de planner in de HA-app: synchroniseren aan (v5.18).
4. `node agent/pitmaster/run.mjs start` en kijk in `output/pitmaster-status.json` (veld `summary.text`).

## Praktijktests (voor de kerstdagen, bij voorkeur 1 week eerder)
Doel: vaststellen dat de agent tijdens een echte bereiding **hetzelfde** doet als de app en **eerlijk zwijgt** als hij het niet weet. Noteer per test de uitkomst; vul je eigen metingen **niet** aan.

| # | Test | Wat je doet | Geslaagd als |
|---|---|---|---|
| P1 | Tomahawk ±1,5 kg, reverse sear | Pro in de kern, planner-doel 54 °C, fase "schroeien" uit het recept | Agent en app tonen dezelfde kern; ETA-verschil ≤ 10 min; geen "bereikt" vóór de richtkern |
| P2 | Gerookte zalm | Plus in het dikste deel, kleine kamado, lage temperatuur | Schatting verschijnt na enkele meetpunten; geen alarm op de snelle opwarming |
| P3 | Short ribs (zonder thermometer) | Geen thermometer koppelen | Agent toont "geen thermometer", **geen advies** |
| P4 | Pulled pork (stall) | Als er een thermometer vrij is: koppelen; anders handmeting | Tijdens de stall geen valse "te laat" door een plateau; ETA schuift mee |
| P5 | Meerdere gerechten tegelijk | 2 gerechten met thermometer + 2 zonder, één gedeelde serveertijd | Samenvatting noemt het kritieke gerecht; geen gezamenlijk moment zolang niet alles geschat is |
| P6 | Thermometer verhangen | Pro van gerecht A naar B | Reeks begint opnieuw, geen oude waarde, geen "bereikt" |
| P7 | Uitval | Thermometer even uit de HA-integratie (of HA 6 min onbereikbaar) | Advies verdwijnt (geen oud advies), herstel zonder ingrijpen |
| P8 | Eenheid | HA-gebruiker tijdelijk op °F zetten (alleen als jij dat wilt) | App en agent tonen dezelfde °C-waarde |
| P9 | Rust | Gerecht met rusttijd | Gereedmoment = einde kookfase + rust |

Foutsignalen om te melden: een advies zonder verse meting; "bereikt" terwijl de kern ver onder het doel zit; verschil app/agent > 10 min zonder de bekende, gedocumenteerde oorzaak (agent heeft geen MEATER-ETA en begint zelf met meten).

## Simulaties
`node tests/pitmaster-kerst-simulatie.mjs` draait tien **fictieve** scenario's (vier gerechten, twee thermometers, verouderde data, °F, wissel, te laat, rust). Alle meetreeksen zijn handgemaakt en als zodanig gelabeld; dit toetst de logica, niet de praktijk.

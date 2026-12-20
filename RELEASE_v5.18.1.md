# BBQ Planner v5.18.1 — synchronisatie en Pitmaster Agent

Publicatie: goedgekeurd door de eigenaar op 2026-12-20

## Inhoud

- Bevat de v5.18.0-synchronisatie van bereidingen tussen apparaten met hetzelfde Home Assistant-account.
- Bevat Pitmaster Agent 0.1.3 uit PR #75. De afzonderlijk te starten agent volgt sessies en temperaturen uitsluitend met leestoegang en schrijft lokaal statusinformatie.
- De agent vereist een eigen lokale installatie en configuratie. De planner start de agent niet automatisch.

## Teststatus en beperkingen

- Lokale Pitmaster-controles met gesimuleerde gegevens: 9/9, 16/16, 7/7 en 3/3 geslaagd.
- Browserintegratie, fysieke iPhone, Home Assistant en MEATER-hardware zijn in deze releasecontrole niet opnieuw geverifieerd.
- De agent geeft geen voedselveiligheidsoordeel. Controleer de kerntemperatuur zelf.
- Bewaar voor herstel de vorige release en een back-up van de plannergegevens.

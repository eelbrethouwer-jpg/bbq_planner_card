# BBQ Planner v5.17.1 — stijging op de Live-kaart is de kern, niet de omgeving

**Status: publicatie via release.yml na merge.** Releaseakkoord van de eigenaar in de projectthread ("Ja mag mergen", 9 december 2026, 19:21, als antwoord op de vraag om te mergen en te publiceren als v5.17.1).

## Wat verandert er?
Op de Live-kaart van een gerecht stond bijvoorbeeld `Omgeving 121 °C · +1,1 °C/min`. Daardoor leek het alsof de omgevingstemperatuur 1,1 °C per minuut steeg, terwijl die al een tijd gelijk bleef. Dat getal is de **stijging van de kerntemperatuur** (uit de eigen schatting), de omgeving wordt niet als trend berekend. De regel luidt nu `Kern +1,1 °C/min · Omgeving 121 °C`; zolang er nog geen stijging bekend is staat er "kernstijging volgt".

Alleen de tekst verandert: de berekening, de schatting "op tafel rond" en de meldingen blijven gelijk.

## Je gegevens
Geen wijziging van opslagsleutels, -velden of opgeslagen gegevens.

## Nog niet in de praktijk getest
Niet getest op een echte iPhone, in de Home Assistant-app of met een echte MEATER. Getest met de bestaande jsdom-test van de Live-kaart (`tests/v530-live-card.mjs`, nagebootste metingen).

Projectinformatie: [PROJECT_STATUS.md](https://github.com/eelbrethouwer-jpg/bbq_planner_card/blob/main/PROJECT_STATUS.md).

Publicatie: goedgekeurd door de eigenaar op 2026-12-09

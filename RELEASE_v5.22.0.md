# BBQ Planner v5.22.0 — een verkeerde tik terugdraaien

Publicatie: goedgekeurd door de eigenaar op 2027-01-02

## Wat is nieuw
- Op Live staat op elke gerechtkaart die al begonnen is **↺ Terug naar …**. Daarmee draai je de laatste stap terug: Op BBQ gelegd, Begin rusten of Gerecht gereed.
- Terug naar de BBQ of naar rusten houdt de starttijd en de ingevoerde kernmetingen.
- Terug naar **Nog niet begonnen** wist de starttijd en de metingen van dat gerecht; daarom vraagt de kaart eerst om bevestiging.
- De bijbehorende handeling staat weer open in de takenlijst.
- Ook **Planning aanpassen** (en de oude kookpagina) houdt bij terugzetten van rusten of gereed naar de BBQ de starttijd en metingen.

## Ook in deze release: weer bij de bereiding (v5.21.0, niet apart gepubliceerd)
- In Home Assistant bewaart een bereiding de buitentemperatuur (°C) en de wind (km/h) uit een `weather.*`-entiteit; je ziet ze terug bij **Vorige bereidingen** en bij eerdere reviews.
- Zelf een entiteit kiezen kan met de kaartoptie `weather_entity`. Zonder weerentiteit, en op de openbare website, blijft het weer leeg.
- Bekende fout: een bereiding zonder ingevulde eindkern kan na synchroniseren dubbel in de historie staan, met eindkern 0 °C. Dat bestond al en is niet opgelost.

## Wat niet verandert
Andere gerechten, de serveertijd, de opslagsleutels en de Home Assistant- en MEATER-koppeling. Het vinkje "kamado aansteken" blijft staan.

## Niet getest
Geen test op een echte iPhone, in een echte Home Assistant of met MEATER-hardware.

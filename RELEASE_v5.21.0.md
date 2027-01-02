# BBQ Planner v5.21.0 — weer bij de bereiding

Publicatie: goedgekeurd door de eigenaar op 2027-01-02

## Wat is nieuw
- In Home Assistant bewaart een bereiding de buitentemperatuur (°C) en de wind (km/h), bij **Sessie afronden** en bij een review.
- Je ziet het weer terug bij **Vorige bereidingen** en bij de eerdere reviews van een gerecht.
- Bron is een `weather.*`-entiteit van Home Assistant. Kiezen kan met de kaartoptie `weather_entity`; zonder die optie neemt de kaart de weerentiteit van thuis, anders de eerste met een waarde.
- Het is de eerste meting terwijl het gerecht op de BBQ ligt en de app open is, niet het gemiddelde. Later afronden of beoordelen gebruikt die meting, ook na een bereiding van meer dan 24 uur. Is er tijdens de bereiding niets gemeten, dan blijft het weer leeg.
- Andere apparaten met hetzelfde Home Assistant-account krijgen de meting via een eigen document (`bbq_planner_weather_v1`), los van de planning. De vroegste meting telt; een meting van na de bereiding vervalt.
- Geen weerentiteit, of de openbare website: het weer blijft leeg.
- Schattingen en tijden zijn niet veranderd. De kaart leest alleen; er gaat niets nieuws naar apparaten.

## Niet getest
Geen test op een echte iPhone, in een echte Home Assistant of met MEATER-hardware.

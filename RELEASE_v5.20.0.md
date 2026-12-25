# BBQ Planner v5.20.0 — stijging per minuut van de omgevingstemperatuur

Publicatie: goedgekeurd door de eigenaar op 2026-12-25

## Wat is nieuw
- Live-gerechtkaart met thermometer: achter de omgevingstemperatuur staat nu hoeveel graden per minuut die stijgt of daalt, bijvoorbeeld `Omgeving 121 °C (+0,4 °C/min)`.
- Berekend zoals de kernstijging (robuuste helling over de laatste 12 tot 30 minuten), pas na minstens 4 metingen over 5 minuten. Een daling staat met een minteken.
- Zonder bruikbare of verse omgevingsmeting wordt geen getal getoond.
- De schattingen van gaartijden, de opslag en de koppeling met Home Assistant zijn niet veranderd.

## Niet getest
Geen test op een echte iPhone, in een echte Home Assistant of met MEATER-hardware.

# BBQ Planner v5.18.1 — temperatuureenheid van de thermometer

**Status: voorstel. Niet goedgekeurd en niet gepubliceerd.** Zonder goedkeuringsregel publiceert een merge niets.

## Wat verandert er?
- De dashboardkaart stuurde de sensorwaarde zonder eenheid naar de planner. Een waarde in °F werd daardoor als °C gelezen en kon te vroeg "richtkern bereikt" geven.
- Nu gaat °C ongewijzigd door en wordt °F omgerekend. Bij een andere of ontbrekende eenheid toont de planner geen meetwaarde.

## Wat je kunt merken
Met °C (de gebruikelijke instelling in Nederland) verandert er niets.

## Je gegevens
Geen nieuwe of gewijzigde opslag.

## Nog niet getest
Niet getest met een echte MEATER, op een iPhone of in de echte Home Assistant-app. Getest met verzonnen sensorwaarden in de browser.

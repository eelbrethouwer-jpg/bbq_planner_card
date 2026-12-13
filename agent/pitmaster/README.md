# Pitmaster Agent 0.1.1 — sessiewachter (alleen lezen)

Bewaakt de serveertijd van een lopende bereiding, ook als de planner gesloten is. Draait op de dezelfde schattingsmodule als de app (`engine/eta.mjs`). Node 22 of nieuwer; geen pakketten nodig.

```powershell
Copy-Item agent/pitmaster/config.example.json agent/pitmaster/config.json
$env:HA_TOKEN = '<long-lived access token>'
node agent/pitmaster/run.mjs start
```

- Het token moet van **dezelfde HA-gebruiker** zijn als het dashboard: de sessie staat per gebruiker. Zet het nooit in een bestand in deze repository.
- Een HA-token geeft in Home Assistant zelf meer rechten dan lezen. De agent verstuurt alleen `get_states` en `frontend/get_user_data` voor `bbq_planner_session_v1`; andere commando's weigert hij.
- Vereist: synchroniseren staat aan in de planner in de HA-app.
- Uitvoer: console en `output/pitmaster-status.json`. Geen meldingen, geen wijzigingen, geen apparaatsturing, geen oordeel over voedselveiligheid.
- Geen advies bij een onbeschikbare of meer dan 5 minuten oude meting, bij een onbekende temperatuureenheid, of bij een waarde die al bestond vóór de start van deze bereiding. °F wordt omgerekend.
- Een meetreeks hoort bij één sessie, één keer op de BBQ en één thermometer. Na een wissel worden opnieuw meetpunten verzameld.
- Niet meer gevolgd: een door de app afgesloten sessie, een bereiding die veel langer duurt dan gepland (meer dan 2× de kooktijd, minstens 6 uur extra) of waarvan de serveerdag meer dan 12 uur voorbij is. Na een plotse val van 25 °C of meer: "onderbroken"; na het bereikte doel: "klaar".
- De ETA gebruikt dezelfde invoer als de app (kern, omgeving, fasedoelen uit het recept, handmetingen). Toegestane verschillen: de agent heeft geen MEATER-ETA en geen eerdere reviews, begint met meten vanaf zijn eigen start en laat handmetingen van vóór de start (ook de laatste minuut) weg.
- Zonder `last_reported` van Home Assistant geldt een onveranderde waarde na 5 minuten als verouderd; de app toont haar dan nog.
- Dit is geen garantie van voedselveiligheid en vervangt de thermometer en je eigen controle niet.

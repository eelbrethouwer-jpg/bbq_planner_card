# Pitmaster Agent 0.1 — sessiewachter (alleen lezen)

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
- Geen advies bij een onbeschikbare of meer dan 5 minuten oude meting.
- De schatting kan van de app afwijken: de agent gebruikt zijn eigen meetpunten (vanaf zijn start), geen MEATER-ETA, geen fasedoelen en geen eerdere reviews.

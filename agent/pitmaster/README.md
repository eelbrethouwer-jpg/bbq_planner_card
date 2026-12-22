# Pitmaster Agent 0.1.3 — sessiewachter (alleen lezen)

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
- Geen advies bij een onbeschikbare of meer dan 5 minuten oude meting, bij een onbekende temperatuureenheid, of bij een waarde die niet aantoonbaar na de start van deze bereiding veranderde (`last_changed`; een attribuutwijziging telt niet). °F wordt omgerekend.
- Een meetreeks hoort bij één sessie, één keer op de BBQ en één thermometer. Iedere nieuwe koppeling, ook terug naar een eerdere thermometer, begint een nieuwe reeks; oude reeksen blijven bewaard. Een wissel heen en terug terwijl de agent niet draait is niet te zien.
- Niet gevolgd: een sessie die de app als afgesloten of inactief markeert, en een bereiding die ouder is dan 36 uur.
- "Onzeker" (zichtbaar, zonder advies): veel langer dan gepland (meer dan 2× de kooktijd, minstens 6 uur extra) of de serveerdag meer dan 12 uur voorbij. Dit zijn signalen, geen bewijs dat de bereiding gestopt is.
- Na een plotse val van 25 °C of meer: "onderbroken", ook als de temperatuur weer stijgt. Bevestig door in de app eerst geen MEATER en daarna weer deze te kiezen. Ook een daling na het bereikte doel is "onderbroken": dat is geen bewijs dat het gerecht klaar is.
- Klok: een tijdstempel mag 60 s vooruitlopen. Daarboven (meting of startmoment) geeft de agent geen advies en noemt hij de klokafwijking in minuten; de app doet hetzelfde. Een klok die ver *achterloopt* is niet van een verouderde meting te onderscheiden en verschijnt als "ouder dan 5 minuten".
- Zonder `last_reported` bepaalt `last_changed` de versheid. Het durabele koppelmoment uit het gerecht (`meaterSince`, alleen bij dezelfde thermometer) telt ook voor de agent. Na een wissel telt alleen een meting van na het koppelen.
- De ETA gebruikt dezelfde invoer als de app (kern, omgeving, fasedoelen uit het recept, handmetingen). Toegestane verschillen: de agent heeft geen MEATER-ETA en geen eerdere reviews, begint met meten vanaf zijn eigen start en bij iedere nieuwe koppeling, gebruikt `last_changed` (de app krijgt alleen `last_updated`) en laat handmetingen van vóór de start (ook de laatste minuut) weg. Gecontroleerd met `tests/pitmaster-app-integratie.mjs`.
- App en agent rekenen °F op dezelfde manier om (kaartnormalisatie in v5.18.1, branch `claude/kaart-temperatuureenheid`; zonder die kaartversie leest de app een °F-waarde als °C). Een ontbrekende of onbekende eenheid geeft in beide geen waarde.
- Zonder `last_reported` van Home Assistant geldt een onveranderde waarde na 5 minuten als verouderd; de app toont haar dan nog.
- `summary` in `pitmaster-status.json`: compacte Nederlandse regel, per gedeelde serveertijd of alle gerechten een schatting hebben (anders geen gezamenlijk moment), per kamado en het kritieke gerecht. Praktijkvoorbereiding: [docs/pitmaster-kerst-praktijktests.md](../../docs/pitmaster-kerst-praktijktests.md).
- Dit is geen garantie van voedselveiligheid en vervangt de thermometer en je eigen controle niet.

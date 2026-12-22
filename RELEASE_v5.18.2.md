# BBQ Planner v5.18.2 — oude temperaturen tellen niet mee

**Status: releasekandidaat. Niet goedgekeurd en niet gepubliceerd.** Zonder goedkeuringsregel publiceert een merge niets.

## Wat verandert er?
- Een thermometerwaarde die al bestond vóór de start van een bereiding of vóór het koppelen van de thermometer geeft geen "richtkern bereikt" en geen schatting meer. De planner toont dan "Onzeker: nog geen meting sinds de start of het koppelen" en geeft geen automatisch gaarheidsadvies.
- Een attribuutwijziging in Home Assistant maakt een oude waarde niet meer opnieuw actueel (de kaart stuurt nu `last_changed` mee).
- Historische metingen (de laatste 3 uur) worden omgerekend met de eenheid die bij elk meetpunt hoort. Is die niet vast te stellen, dan wordt het punt weggelaten. Een ontbrekende waarde wordt nooit nul.
- De kaart rekent °F om naar °C; een onbekende of ontbrekende eenheid geeft geen waarde. **Let op:** dit zat als voorstel onder nummer 5.18.1, maar de gepubliceerde v5.18.1 (20 december 2026) bevat het niet. Het komt pas met deze versie.
- Een tijdstempel mag 60 seconden vooruitlopen. Daarboven (meting of startmoment) toont de planner "klokafwijking" met het aantal minuten, in plaats van een algemene melding of stil negeren. De Pitmaster Agent doet hetzelfde; een startmoment in de toekomst laat hij niet meer stil vallen.
- "Verwacht klaar" boven de tijdlijn noemt bij meer gerechten welk gerecht en welke kamado het moment bepalen, en waarschuwt als een lopend gerecht geen actuele meting heeft.
- Het label "Verse MEATER-metingen" kijkt niet meer naar `last_updated`.

- Het koppelmoment van een thermometer (`meaterSince`, `meaterSinceProbe`) staat nu in het gerecht en reist mee in het gesynchroniseerde sessiedocument: een herlaad of een tweede apparaat ziet dezelfde grens. Een lopende bereiding zonder koppelmoment (oudere gegevens) krijgt er bij het eerste gebruik één; waarden van daarvóór tellen niet.
- Een meting die na de start veranderde maar al meer dan vijf minuten niet is ververst (geen `last_reported`) is "Onzeker": geen "bereikt", geen schatting en geen MEATER-ETA. Dit volgt de agent. **Keerzijde:** tijdens een lange stall zonder `last_reported` kan de planner "Onzeker: de meting is ouder dan vijf minuten" tonen; dit is een bewuste keuze voor veiligheid (beslissing voor de eigenaar).
- Recorderpunten met alleen een attribuutwijziging gebruiken het meetmoment van de waarde zelf (`lc`).

## Wat je kunt merken
Direct na het koppelen van een thermometer of na het starten van een bereiding kan de planner kort "onzeker" tonen totdat er een nieuwe meting binnenkomt. Daarna werkt alles zoals voorheen.

## Je gegevens
Twee **optionele** velden per gerecht (`meaterSince`, `meaterSinceProbe`), alleen aanwezig zodra een thermometer is gekoppeld. Oudere gegevens laden ongewijzigd. Dit is een bewuste opslagaanvulling; geen nieuwe sleutel.

## Nog niet getest
Niet met een echte MEATER, iPhone of Home Assistant-app. Getest met verzonnen sensorwaarden.

# BBQ Planner v5.18.2 — oude temperaturen tellen niet mee

**Status: releasekandidaat. Niet goedgekeurd en niet gepubliceerd.** Zonder goedkeuringsregel publiceert een merge niets.

## Wat verandert er?
- Een thermometerwaarde die al bestond vóór de start van een bereiding of vóór het koppelen van de thermometer geeft geen "richtkern bereikt" en geen schatting meer. De planner toont dan "Onzeker: nog geen meting sinds de start of het koppelen" en geeft geen automatisch gaarheidsadvies.
- Een attribuutwijziging in Home Assistant maakt een oude waarde niet meer opnieuw actueel (de kaart stuurt nu `last_changed` mee).
- Historische metingen (de laatste 3 uur) worden omgerekend met de eenheid die bij elk meetpunt hoort. Is die niet vast te stellen, dan wordt het punt weggelaten. Een ontbrekende waarde wordt nooit nul.
- Bevat ook v5.18.1 (°F wordt omgerekend; onbekende of ontbrekende eenheid geeft geen waarde).

## Wat je kunt merken
Direct na het koppelen van een thermometer of na het starten van een bereiding kan de planner kort "onzeker" tonen totdat er een nieuwe meting binnenkomt. Daarna werkt alles zoals voorheen.

## Je gegevens
Geen nieuwe of gewijzigde opslag; de koppelmoment-registratie leeft alleen in het geheugen van de pagina.

## Nog niet getest
Niet met een echte MEATER, iPhone of Home Assistant-app. Getest met verzonnen sensorwaarden.

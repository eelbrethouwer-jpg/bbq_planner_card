# Onderzoek: op afstand meekijken via MEATER Cloud

27 december 2026 · cockpitopdracht 40 · onderzocht op `main` @ `ddfbfab` (app v5.20.1). Alleen onderzoek: geen code, geen versie en niets aan Home Assistant gewijzigd. Niets is met een echte MEATER geprobeerd.

## Conclusie
- **Ja: om buiten de deur mee te kijken is de webfunctie van MEATER zelf de eenvoudigste oplossing.** Er hoeft niets gebouwd te worden.
- **De cloud staat waarschijnlijk al aan.** De planner leest precies de sensoren van de [officiële MEATER-koppeling van Home Assistant](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/meater.markdown), en die krijgt zijn metingen via MEATER Cloud. Dit is afgeleid uit de sensornamen in `dist/bbq_planner_card.js`, niet in jouw Home Assistant nagekeken.
- **Het vervangt de planner niet.** Je ziet de bereiding van MEATER, niet je planning, je twee kamado's of de meldingen van de planner.

## Zo zet je het aan
Volgens zoekresultaten uit de MEATER-helppagina's ([MEATER Link en Cloud](https://support.meater.com/hc/en-us/articles/50746017867291-How-to-Use-MEATER-Link-and-Cloud), [MEATER op een computer](https://support.meater.com/hc/en-us/articles/36943701523227-Using-MEATER-Products-with-a-Computer)). De pagina's zelf waren niet te openen; menunamen kunnen in jouw app anders zijn.

1. Houd een telefoon (of MEATER Block) met de MEATER-app binnen bluetoothbereik van de thermometer, met wifi of mobiele data. Dit toestel blijft thuis bij de BBQ.
2. Zet **MEATER Link** aan (op Android een schakelaar in de instellingen van de app).
3. Log in bij **MEATER Cloud** in de app.
4. Meekijken: start de bereiding, open het menu met de drie puntjes op het bereidingsscherm en kies **Web Link**. Stuur de link naar jezelf of een ander.

Via die link kun je alleen kijken, niet bijsturen of stoppen. Behandel de link als privé: wie hem heeft, kan meekijken.

## Wat er niet werkt
- Gaat de telefoon bij de BBQ mee de deur uit, dan is de verbinding met de thermometer weg. Er moet iets thuis blijven.
- Valt de cloudverbinding weg, dan kunnen de sensoren in Home Assistant onbeschikbaar worden, maar dat hoeft niet: de laatst ontvangen metingen kunnen ook blijven staan en verouderen. De kaart van de planner meldt zelf alleen ‘onbeschikbaar’ als de verbinding met Home Assistant wegvalt.

## Keuzes naast elkaar
| Route | Wat je ziet | Nodig | Nadeel |
|---|---|---|---|
| MEATER Web Link | temperaturen en voortgang van MEATER, in elke browser | toestel thuis, MEATER Cloud | geen planning, alleen kijken |
| Home Assistant van buitenaf bereikbaar maken | de planner zelf | beveiligde toegang (bijvoorbeeld Home Assistant Cloud of een VPN) | instellen en mogelijk betalen; niet onderzocht |
| Planner zelf met de MEATER Cloud-API laten praten | temperaturen in de openbare app | bouwen; MEATER-wachtwoord invoeren in de app | afgeraden, zie hieronder |

### Waarom de API in de planner niet is aan te raden
Volgens de [documentatie van de API](https://github.com/apption-labs/meater-cloud-public-rest-api):
- de API is nog bèta;
- inloggen gaat met je e-mailadres en wachtwoord, en het token dat je terugkrijgt verloopt niet;
- aanbevolen zijn hooguit 2 verzoeken per 60 seconden.

Een openbare webapp is geen goede plek voor zo'n token. Of een browser de API rechtstreeks mag aanroepen (CORS) is niet gecontroleerd.

## Advies
1. Probeer de Web Link bij de volgende bereiding, terwijl je telefoon thuis blijft of met een tweede toestel thuis. Controleer op mobiele data dat de link opent.
2. Is dat genoeg, dan is er niets te bouwen.
3. Wil je van buitenaf de planner zelf zien, vraag dan apart onderzoek naar toegang tot Home Assistant van buitenaf.

## Nog te testen
- Of de Web Link werkt met jouw MEATER Pro en MEATER Plus.
- Of de link blijft verversen als je niet thuis bent, en wat er na afloop van de bereiding gebeurt.

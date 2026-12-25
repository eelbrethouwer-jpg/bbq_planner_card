# Onderzoek: meldingen vanuit Home Assistant tijdens een bereiding

25 december 2026 · cockpitopdracht 28 · onderzocht op `main` @ `5cd6f49` (app v5.20.0). Alleen onderzoek: geen code, geen versie en niets aan Home Assistant gewijzigd.

## Conclusie
- **Nu komt er geen melding als de planner dicht is.** De telefoon krijgt de melding van Home Assistant, maar het besluit om te melden valt in de planner zelf. De app zegt dat ook al zelf.
- **Meldingen op de achtergrond kan alleen als iets dat altijd aan staat de beslissing neemt**: Home Assistant zelf of een apparaat dat ernaast draait.
- **Advies:** begin met een paar gewone Home Assistant-automatiseringen voor "kern bereikt" en "meting weg" (route 1). Dat vraagt geen code en geen token. Wil je ook de schatting en de fasen op de achtergrond, breid dan de Pitmaster Agent uit (route 2), mits er een computer is die tijdens het koken aan blijft.

## Zo werkt het nu
1. `v46CheckNotifications()` in `dist/BBQ_bereidingsplanner_MEATER_v4.html` draait bij iedere sensorupdate en iedere 60 seconden, in de planner.
2. De planner stuurt `bbq-notify-request-v1` naar de kaart.
3. De kaart (`dist/bbq_planner_card.js`, `_sendNotification`) roept `notify.mobile_app_*` aan.

Staat de planner niet open (app op de achtergrond, scherm vergrendeld, ander dashboard), dan is er niemand die stap 1 uitvoert of blijft dat niet gegarandeerd doorgaan. Live houdt daarom het scherm aan. Volgens [de browser_mod-wiki](https://github.com/thomasloven/hass-browser_mod/wiki/Android-Devices-'Always-On') sluit de HA-frontend de verbinding ongeveer 5 minuten nadat de pagina onzichtbaar is. Dat is niet in de broncode van HA nagelopen en niet op een telefoon getest.

## Waarom Home Assistant het niet vanzelf kan overnemen
De lopende bereiding staat in `bbq_planner_session_v1`, als gebruikersdata van de HA-frontend. Die is per gebruiker en via WebSocket te lezen; [de code die haar opslaat](https://github.com/home-assistant/core/blob/dev/homeassistant/components/frontend/storage.py) biedt geen dienst of trigger voor automatiseringen. Een automatisering weet dus niet welk gerecht op de BBQ ligt of wat het kerndoel is.

## Routes

| | Route | Werkt met app dicht | Nodig | Wat je krijgt | Nadeel |
|---|---|---|---|---|---|
| 1 | HA-automatiseringen met een vaste drempel | ja | alleen HA | kern bereikt, meting weg | doel zelf invullen; kent de planning niet |
| 2 | Pitmaster Agent laten melden | ja, zolang de computer aan staat | Node 22, altijd aan, langlevend HA-token | doel, fasen, schatting, te laat | nieuwe schrijfactie naar HA; token geeft veel rechten |
| 3 | De kaart zet het doel in HA-helpers, automatiseringen lezen die | ja | helpers aanmaken in HA | doel volgt de app | nieuwe schrijfactie vanuit de app; twee gerechten en thermometerwissels maken het foutgevoelig |
| 4 | Eigen HA-integratie (Python) | ja | installatie en onderhoud | alles | rekenkern moet in Python worden nagebouwd; grootste werk |
| 5 | Webpush vanuit de openbare PWA | nee, niet bruikbaar | eigen pushserver | niets extra | de openbare site heeft geen MEATER-gegevens |

### Route 1: voorbeeld
Niet uitgevoerd in een echte Home Assistant. Vervang de sensornaam, de telefoon en de temperatuur. De sensornaam hieronder is die van de MEATER Pro in de app.

```yaml
alias: BBQ kern bereikt
triggers:
  - trigger: numeric_state
    entity_id: sensor.meater_probe_00e865be_interne_temperatuur
    above: 54
actions:
  - action: notify.mobile_app_mijn_telefoon
    data:
      title: BBQ
      message: Kern 54 °C bereikt. Controleer de gaarheid.
      data:
        ttl: 0
        priority: high
        push:
          interruption-level: time-sensitive
mode: single
```

Voor "meting weg": een tweede automatisering met een `state`-trigger op dezelfde sensor, `to: unavailable`, met `for: "00:03:00"`.

- Een herstart van HA breekt een lopende `for`-wachttijd af ([HA-documentatie](https://github.com/home-assistant/home-assistant.io/blob/current/source/_docs/automation/troubleshooting.markdown)).
- `ttl: 0` met `priority: high` is voor snelle aflevering op Android; `push.interruption-level` is voor iPhone ([Companion-documentatie](https://github.com/home-assistant/companion.home-assistant/blob/master/docs/notifications/critical.md)). De kaart stuurt nu alleen het iPhone-veld mee.

### Route 2: wat er moet gebeuren
De agent (`agent/pitmaster/`) leest de sessie en de sensoren al zonder dat de app open is en gebruikt dezelfde schattingsmodule. Nu mag hij bewust niets versturen. Nodig:
- akkoord van de eigenaar om precies één soort actie toe te staan: `notify.mobile_app_*`;
- de meldmomenten uit de app delen met de agent (aansteken, erop leggen, fasedoel, rust klaar, timers kent hij nu niet);
- ieder moment één keer melden, ook na een herstart, en niet dubbel met de app;
- zichtbaar maken als de agent zelf stilvalt, want dan komt er niets;
- dezelfde HA-gebruiker als het dashboard en "synchroniseren" aan.

## Bijvangst: drie beperkingen in de huidige meldingen
Nagebootst met jsdom en verzonnen gegevens; niet aangepast.

1. **Mislukt verzenden wordt niet herhaald.** De planner onthoudt de melding als verstuurd voordat de kaart antwoordt. Kleine oplossing: de sleutel weer wissen bij `ok: false`, met een maximum aantal pogingen.
2. **Twee apparaten, dubbele melding.** De lijst met verstuurde meldingen (`v46AlertSent`) wordt niet gesynchroniseerd. Staan meldingen op beide apparaten aan (bij één telefoon gebeurt dat vanzelf), dan sturen beide dezelfde melding.
3. **Te laat geopend, geen melding.** "Aansteken" en "erop leggen" vervallen 15 minuten na het geplande moment. Dat is zo bedoeld, maar met de app dicht mis je ze.

## Nog te testen met echte apparaten
- Hoe lang meldingen blijven komen na vergrendelen of wisselen van app.
- De voorbeeldautomatisering, ook na een herstart van HA en bij een weggevallen MEATER.

## Beslissingen voor de eigenaar
1. Is route 1 genoeg, of wil je ook schatting en fasen op de achtergrond?
2. Voor route 2: welke computer staat aan tijdens het koken, en mag de agent meldingen versturen?
3. Moeten de punten 1 en 2 uit de bijvangst als apart herstel worden gebouwd?

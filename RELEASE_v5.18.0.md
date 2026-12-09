# BBQ Planner v5.18.0 — dezelfde bereiding op al je apparaten

**Status: publicatie via release.yml na merge.** Releaseakkoord van de eigenaar in de projectchat ("Akkoord", 9 december 2026, 19:20), na de vraag of de regel erin mocht.

## Wat verandert er?
- **Zelfde bereiding op twee (of meer) apparaten.** Open je de planner in de Home Assistant-app op bijvoorbeeld je telefoon en je iPad, dan zie je op beide dezelfde bereiding: gerechten, serveertijd en planning, voorbereidingen en afgevinkte taken, en de voortgang op Live (erop, rust, klaar, handmatige kern). Een wijziging op het ene apparaat staat binnen een paar seconden op het andere; je krijgt dan de melding "Bereiding bijgewerkt vanaf een ander apparaat".
- Werkt via je **Home Assistant-account**, op dezelfde manier als je recepten en bereidingshistorie al synchroniseren. Beide apparaten moeten met **hetzelfde HA-gebruikersaccount** zijn ingelogd. Op de openbare website werkt dit niet (die heeft geen HA-sessie).
- **Per apparaat blijft**: welk scherm open staat, de scrollpositie, en de **meldingen op je telefoon** (aan/uit, welke telefoon). Zet meldingen aan op één apparaat; staan ze op twee open apparaten aan, dan kunnen meldingen dubbel komen.
- **Typ je net iets**, dan wacht de overname tot je het veld verlaat; er verspringt niets onder je vingers.
- **Eerste keer**: had een apparaat al een eigen, andere planning, dan neemt het de bereiding uit Home Assistant over en bewaart het zijn eigen planning eenmalig. Onder Meer → Koppelingen → "Bereiding op meerdere apparaten" staat dan een knop om die terug te zetten. Daar kun je synchroniseren ook per apparaat uitzetten.
- Als twee apparaten bijna tegelijk iets wijzigen, wint de laatste wijziging (de hele bereiding, niet per veld).

## Je gegevens
- Nieuw document in je Home Assistant-gebruikersgegevens: `bbq_planner_session_v1` (frontend user-data, zoals `bbq_planner_cookbook_v1` en `bbq_planner_reviews_v1`). Inhoud: de planning uit `kamado-bereidingsplanner-v1` **zonder** `v46Notify`, `v46NotifyService` en `v46AlertSent`, plus de sessiestap (`active`, `stage`, `created`) uit `bbq-v5-session-v1` (zonder `view`), een tijdstempel en een willekeurige apparaat-id.
- Nieuwe kleine lokale sleutel `bbq-v518-sync-v1` (alleen in de HA-kaart, nooit op de openbare website): tijdstempel van de laatst bekende versie, apparaat-id, aan/uit en eenmalig de eigen planning van vóór de eerste overname.
- Bestaande sleutels, waarden en schema's blijven gelijk. `persist()` en `saveMeta()` melden na het opslaan een wijziging aan de synchronisatie (gedeclareerd in `.github/publication-guard.json`).
- Nieuwe berichttypen tussen kaart en planner: `bbq-session-request-v1`, `bbq-session-write-v1`, `bbq-session-snapshot-v1`, `bbq-session-error-v1`. Geen netwerkverzoek vanuit de planner; geen token naar de iframe.

## Nog niet getest op een echt apparaat
Niet getest in de echte Home Assistant-app, op een echte iPhone/iPad of met twee echte apparaten. Getest met Playwright (Chromium; WebKit in de CI) met twee losse browsercontexten die elk de echte kaart en planner laden, op een nagebootste HA-verbinding met één gedeelde opslag. Te controleren: twee apparaten met hetzelfde HA-account, een echte kooksessie waarin je op het ene apparaat "erop" tikt en op het andere meekijkt, en wat er gebeurt als de HA-app op de achtergrond staat en weer opent.

Projectinformatie: [PROJECT_STATUS.md](https://github.com/eelbrethouwer-jpg/bbq_planner_card/blob/main/PROJECT_STATUS.md).

Publicatie: goedgekeurd door de eigenaar op 2026-12-09

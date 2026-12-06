# BBQ Planner v5.16.0 — voorraad en boodschappen uitwisselen met de Familie Planner

**Status: gepubliceerd via release.yml.** Releaseakkoord van de eigenaar op 6 december 2026 (in de projectchat: "Ja, publiceer v5.16.0", 14:02).

## Wat verandert er?
- **Voorraad overnemen uit de Familie Planner.** In de Familie Planner opent "🔥 Naar BBQ" (bij Voorraad) deze planner met de gezinsvoorraad in de link. De planner vraagt in de pagina "Voorraad overnemen uit de Familie Planner?" met een voorbeeld van de producten en hoeveel producten je huidige voorraadkast hier heeft. Pas na **Voorraad overnemen** wordt je voorraadkast vervangen; **Annuleren** laat alles zoals het was. Eenheden worden omgerekend (kg → g, l → ml, stuk/pak/blik/fles → stuks); dubbele producten worden samengevoegd. Daarna verdwijnt de link uit de adresbalk, zodat herladen niets opnieuw vraagt.
- **Voorraad kopiëren voor de Familie Planner.** Onder "Mijn voorraadkast" staat **⧉ Kopieer voorraad**. Plak de tekst in de Familie Planner via Boodschappen → Lijst plakken en kies daar Voorraad.
- **Boodschappenlijst naar de Familie Planner.** De bestaande knop **⧉ Kopieer lijst** heeft een korte uitleg gekregen: plak de lijst in de Familie Planner via Boodschappen → Lijst plakken. Regels met "(in voorraad)" slaat de Familie Planner over.

## Je gegevens
Geen nieuwe opslagsleutel en geen nieuw veld: de overgenomen voorraad gaat in het bestaande veld `v46Pantry` van `kamado-bereidingsplanner-v1`, met dezelfde opschoning als voorheen (max. 120 producten). Er gaat niets over het netwerk: de voorraad reist in het `#`-deel van de link (dat stuurt de browser niet naar een server) en via het klembord. Geen token, geen koppeling, geen nieuwe laad- of navigatieregel.

## Nog niet getest op een echte telefoon
Niet getest op een echte iPhone, in de Home Assistant-app of met de echte Familie Planner. Getest met Playwright (Chromium) en een gezaaide opslag; WebKit draait in de CI. In de Home Assistant-kaart werkt de link niet (de kaart opent de planner in een eigen frame); gebruik daar kopiëren en plakken.

Projectinformatie: [PROJECT_STATUS.md](https://github.com/eelbrethouwer-jpg/bbq_planner_card/blob/main/PROJECT_STATUS.md).

Publicatie: goedgekeurd door de eigenaar op 2026-12-06

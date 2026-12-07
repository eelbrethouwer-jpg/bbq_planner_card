# BBQ Planner v5.17.0 — voorraad zoals in de Familie Planner, met kruiden en ophalen

**Status: publicatie via release.yml na merge.** Releaseakkoord van de eigenaar in de projectchat ("Als je van bovenstaande iets klaar hebt mag dat gelijk gemerged worden en gepubliceerd", 6 december 2026, 23:33) en akkoord voor de uitzondering in de publicatiebewaking voor de knop Ophalen (7 december 2026, 08:00).

## Wat verandert er?
- **De Familie Planner is leidend.** Onder "Mijn voorraadkast" staat **🔄 Ophalen uit Familie Planner**. Die opent de Familie Planner (`<adres>/#/naar-bbq`); ben je daar ingelogd, dan komt de voorraad meteen terug en vraagt de planner in de pagina of je hem wilt overnemen (zelfde bevestiging als in v5.16.0). Overnemen vervangt de voorraad hier. Wijzigingen hier gaan niet terug naar de Familie Planner. Vraagt de bijbehorende PR in de Familie Planner (0.5.2).
- **Adres van de Familie Planner**: in te vullen onder "Adres van de Familie Planner", en wordt vanzelf onthouden nadat je één keer voorraad overneemt met "🔥 Naar BBQ" in de Familie Planner (alleen na **Voorraad overnemen**, niet na Annuleren). Alleen `http(s)`-adressen.
- **Werkwijze zoals de Familie Planner**: bewaarplaatsen **🧊 Koelkast, ❄️ Vriezer, 🥫 Voorraadkast, Overig** als filterknoppen met aantallen; per product een categorie, **−/＋** om bij te stellen (gram en ml per 100, stuks/el/tl per 1; bij 0 verdwijnt het product) en ✕ om te verwijderen. Toevoegen kreeg Bewaarplaats en Categorie (standaard "Automatisch (op naam)").
- **Nieuwe categorie 🌿 Kruiden & rubs** (rub, zout, peper, paprikapoeder, komijn, tijm, rozemarijn, …), naast Vlees & vis, Groente & fruit, Sauzen & marinades, Zuivel, Houdbaar, Houtskool & hout en Overig. Bij overnemen uit de Familie Planner gaat de naam voor (daar vallen kruiden onder "houdbaar").

## Je gegevens
Geen nieuwe opslagsleutel. Wel drie **optionele** velden in de bestaande opslag `kamado-bereidingsplanner-v1`:
- `v46Pantry[].loc` (koelkast/vriezer/voorraadkast/overig) en `v46Pantry[].cat` (categorie). Oude producten zonder deze velden laden ongewijzigd en worden getoond in "Voorraadkast" met een categorie op naam; de opslag wordt bij het laden niet herschreven. Pas bij een wijziging worden de velden bewaard.
- `v517FamilyUrl`: het adres van de Familie Planner.
De boodschappenlijst trekt voorraad af zoals voorheen (zelfde naam en eenheid, over alle bewaarplaatsen). Hetzelfde product mag in twee bewaarplaatsen staan.

Uitwisseling blijft werken met een oudere Familie Planner (zonder plaats/categorie → Voorraadkast + categorie op naam) en een oudere BBQ Planner (negeert de nieuwe velden). Er gaat niets over het netwerk behalve de bewuste navigatie naar de Familie Planner bij Ophalen; geen token, geen fetch, geen CORS.

## Nog niet getest op een echte telefoon
Niet getest op een echte iPhone, in de Home Assistant-app of met de echte Familie Planner. Getest met Playwright (Chromium) op 320 en 390 px met een gezaaide opslag; WebKit draait in de CI. In de Home Assistant-kaart opent Ophalen de Familie Planner in een nieuw venster en komt de voorraad terug op het ingestelde BBQ-adres van de Familie Planner (standaard de GitHub Pages-pagina), niet in de kaart.

Projectinformatie: [PROJECT_STATUS.md](https://github.com/eelbrethouwer-jpg/bbq_planner_card/blob/main/PROJECT_STATUS.md).

Publicatie: goedgekeurd door de eigenaar op 2026-12-07

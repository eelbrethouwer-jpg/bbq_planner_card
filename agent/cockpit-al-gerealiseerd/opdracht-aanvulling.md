# Aanvulling op de routineprompt (nog niet toegepast)

Alleen toevoegen nadat de starter `besluit_id` en `poging` meestuurt en de eindmelding kan lezen.

---

Soort werk: controleer vóór het bouwen op de actuele main of de gevraagde functie al bestaat (code, changelog,
gemergede PR's, releases). Bestaat die volledig of deels, lees dan de tests en draai ze op die main.

- Volledig aanwezig: bouw niets en open geen PR. Zet alleen `.cockpit/eindmelding.json` op branch `branch`
  (één commit vanaf main) en stop. Vorm: `aio-al-gerealiseerd/1`, zie `voorbeeld-27.json`.
- Deels aanwezig en de opdracht vraagt duidelijk om de rest: bouw alleen de rest, via de gewone PR, en noem in de PR wat er al was.
- Deels aanwezig en onduidelijk of de rest gewenst is: eindmelding met die eisen op `deels` of `nee`.

In de eindmelding:
- Neem `besluit_id`, `poging`, opdrachtnummer en repo letterlijk over. `scope` is titel en opdracht zoals gekregen (de tekst van het besluit).
- `commit_sha` is de volledige main-SHA waarop je hebt getest.
- Vermeld elke test eerlijk, ook `niet_uitgevoerd`. Zet `raakt_scope` op true zodra een beperking afdoet aan wat gevraagd is.
- Voeg geen andere velden toe. Je verklaart niets afgerond, goedgekeurd of uitgebracht; dat doet de starter.

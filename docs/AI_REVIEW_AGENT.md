# AI-review-agent

Een advies-agent die op verzoek een eerste review op een PR plaatst. Hij vervangt de review van de regisseur (Claude in de chat) niet en geeft **nooit** toestemming om te mergen of te publiceren. Status: voorstel, nog niet in gebruik tot de eigenaar de sleutel instelt.

## Wat hij doet
Na het label `ai-review` (of handmatig via Actions → "AI-review-agent" → Run workflow met het PR-nummer) leest hij de PR-gegevens, de diff, de check-runs op de HEAD en de regels uit `AGENTS.md`, `CLAUDE.md` en de PR-template. Hij plaatst één commentaar met oordeel, bevindingen per ernst (BLOCKER/HOOG/MIDDEL/LAAG) en een kopje "Niet gecontroleerd". Daarna verwijdert de workflow het label, zodat opnieuw labelen een nieuwe run start.

## Wat hij niet kan en niet doet
- Geen merge, push, tag, release, label- of branchbeheer behalve het eigen label weghalen; rechten zijn `contents: read`, `pull-requests: write`, `checks: read`.
- Hij ziet alleen de diff, niet de volledige bestanden, de uitgevoerde tests, de app of echte apparaten (iPhone, Home Assistant, MEATER).
- Geen PR's van forks (`pull_request`, niet `pull_request_target`; fork-PR's krijgen geen secret).
- Geen automatische run bij elke push.

## Beveiliging
- Regels en script komen uit de **base-commit**, niet uit de PR. Een PR kan de toetsregels niet voor zichzelf aanpassen. Gevolg: wijzigingen aan dit script of de workflow werken pas na merge. De eerste echte run is dus op de eerstvolgende PR.
- PR-titel, PR-tekst en diff gaan als onbetrouwbare data mee; de prompt verbiedt het volgen van instructies daarin. Dit verkleint het risico maar sluit het niet uit; lees elk commentaar kritisch.
- De sleutel staat alleen als repository-secret en komt nooit in een commentaar of log.

## Instellen (eigenaar)
1. Maak in de Anthropic Console een **aparte** sleutel met een lage maandlimiet.
2. GitHub → Settings → Secrets and variables → Actions → New repository secret: `ANTHROPIC_API_KEY`.
3. Optioneel, tabblad Variables: `AI_REVIEW_MODEL` (standaard `claude-sonnet-5-5`).
4. Maak het label `ai-review` aan.
Zonder secret doet de job niets en kost hij niets.

## Kosten
Eén API-aanroep per run, maximaal 3000 uitvoertokens, diff maximaal 120000 tekens (daarboven alleen een melding, geen aanroep).

## Meten
Onder elk commentaar staat een tabel. Noteer per bevinding terecht, onterecht of twijfel. Na ongeveer 10 reviews geeft dat een precisiecijfer en inzicht in wat de agent mist.

## Test
`node tests/ai-review-agent.mjs` draait met nagebootste API's en zonder sleutel. De test staat nog niet in `validate.yml`; opnemen is een aparte PR.

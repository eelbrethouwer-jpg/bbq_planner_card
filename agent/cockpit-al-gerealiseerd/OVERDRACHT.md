# Overdracht: status "Al gerealiseerd" (kandidaat, niet geïnstalleerd)

Voor ChatGPT en Codex. Losse kandidaat; de r3-kandidaat en de Orchestrator zijn niet aangeraakt.

## Niet gezien
De broncode van de cockpit, de starter en de r3-reviewcyclus was niet bereikbaar (niet in de doorzochte
repositories; de cockpit-API gaf HTTP 401). Deze kandidaat hergebruikt ze dus nog niet. Ze is een kern met
aansluitpunten; koppeling en scherm moeten nog gebouwd worden.

## Onderdelen
- `kern.mjs`: controle, statussen, atomaire opslag, herstel na herstart, wachtrijkeuze, weergavemodel en HTML-kaart.
- `github.mjs`: alleen-lezen GitHub-bron (`gh api`).
- `opdracht-aanvulling.md`: tekst voor de routineprompt.
- `voorbeeld-27.json`: eindmelding voor #27 (besluit-ID en poging zijn voorbeelden).
- `tests/cockpit-al-gerealiseerd.mjs` (in de repositoryroot): `node tests/cockpit-al-gerealiseerd.mjs`. Niet in CI opgenomen.

## Regels
- Automatisch `AL_GEREALISEERD` alleen als alle verwijzingen kloppen **en** de cockpit zelf al een `AFGEROND` besluit
  heeft met dezelfde repo, scope en PR.
- Anders `REVIEW_NODIG`. Een review (`codex` of `eigenaar`) kan alleen inhoudelijke twijfel wegnemen, geen kapot
  bewijs en geen eis die de melding zelf `deels`/`nee` noemt.
- Gecontroleerd: commit op main, PR gemerged en in die commit, bewijsbestanden (deels uit die PR) sindsdien
  ongewijzigd, release bevat de PR, verplichte CI groen op de commit.
- Geen merge, tag, release of releaseakkoord. Het oorspronkelijke besluit blijft ongewijzigd.

## Aansluiten op de starter
1. Stuur `besluit_id` en een unieke `poging` per start mee.
2. Lees `.cockpit/eindmelding.json` van de opdrachtbranch en geef die aan `meld()`. Doe dat naast het wachten op een PR.
3. Roep bij opstarten `herstel()` aan. Bij een GitHub-fout verandert de status niet: probeer later opnieuw.
4. Start daarna via de bestaande claimlogica wat `volgende()` teruggeeft.
5. Geef Codex-uitslagen door via `review()`, uit een kanaal dat de bouwer niet kan beschrijven.
6. Beleid: `{checks:{"eelbrethouwer-jpg/bbq_planner_card":["validate-hacs","html-javascript","ui-smoke","mobile-browser","version-consistency"]},reviewers:["codex","eigenaar"]}`.

Aannames: één starterproces schrijft de staat; statusnamen (`WACHT`, `IN_UITVOERING`, `AFGEROND`) moeten op die van de starter worden gelegd.

## Scenario's
| Scenario | Test | Uitslag |
| --- | --- | --- |
| #27 al gerealiseerd, #28 daarna startbaar | nagebootst en tegen echte GitHub | geslaagd (#28 is de volgende; er is niets gestart) |
| Gedeeltelijk gerealiseerd | nagebootst | review |
| Onjuist of verouderd bewijs | nagebootst, 12 varianten | review, niet te overrulen |
| Dubbel, gelijktijdig, vertraagd, ingetrokken | nagebootst | genegeerd |
| Herstart en GitHub-storing | nagebootst | één keer verwerkt |
| Gewone werk- en releaseopdrachten | nagebootst | staat ongewijzigd; de echte starter is niet getest |

De echte-GitHubproef (24 december 2026, main `5cd6f49`) gebruikte een nagebootste wachtrij: met #15 in de historie
`AL_GEREALISEERD`, zonder #15 `REVIEW_NODIG`.

## Voor de review
- `REVIEW_NODIG` geeft de bouwplek vrij (de opdracht blijft open). Wil je blokkeren, pas dan `volgende()` aan.
- Uit `REVIEW_NODIG` kom je alleen via `akkoord`. Opnieuw bouwen of sluiten vraagt een nieuw besluit; dat regelt de starter.
- De controle bewijst dat verwijzingen kloppen, niet dat code doet wat gevraagd is. Daarom de eis van een eerder besluit of een review.
- Voor #27 staat de bekende vertragingsbeperking op `raakt_scope:false`, omdat die bij release v5.19.0 al vermeld was. Dat is een oordeel.
- Een latere wijziging in een bewijsbestand maakt het bewijs verouderd; kies bewijs op de actuele main.

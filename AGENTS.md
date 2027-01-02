# BBQ Planner — instructies voor Claude Code (bouwer)

Claude Code is de bouwer in dit project. Claude in de chat is regisseur en onafhankelijke reviewer. De gebruiker is eigenaar en beslist over merge en release.

1. Lees [PROJECT_STATUS.md](PROJECT_STATUS.md), [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md), [CLAUDE.md](CLAUDE.md) en de [PR-template](.github/PULL_REQUEST_TEMPLATE.md).
2. Controleer live de `main`-SHA, de nieuwste release/tag, open PR's, CI op de relevante commit en de broncode. De projectstatus is een momentopname; GitHub is leidend.
3. Werk per PR in een eigen branch vanaf de gecontroleerde `main`-SHA. Push nooit direct naar `main`. Bundel geen meerdere PR's in één branch.
4. Behoud de bestaande app-engine, opslag, localStorage-sleutels, recepten, reviews en MEATER/HA-functies. Een nieuw optioneel veld mag alleen met terugval voor oude data en een expliciete melding in de PR.
5. Draai de bestaande tests en voeg regressietests toe. Meld welke tests je zelf draaide en welke niet. Toon nooit nep-LIVE-data in de UI; gebruik in tests alleen duidelijk gemarkeerde fixtures.
6. Open een **draft-PR**, vul de PR-template volledig in en meld de link aan de gebruiker. Stop daarna en wacht op de review van de regisseur.
7. Verwerk reviewpunten op dezelfde branch en reageer per punt in de PR met de commit-SHA die het oplost.
8. Merge, tag of release nooit zelf. Publiceren gaat via de vaste workflow `.github/workflows/release.yml`; voeg geen `release-*-once.yml`-workflows meer toe. Zet de regel `Publicatie: goedgekeurd door de eigenaar op JJJJ-MM-DD` **alleen** in `RELEASE_vX.Y.Z.md` na een expliciet releaseakkoord van de gebruiker, en meld in de PR dat mergen van die PR publiceert. Zonder die regel publiceert een merge niets. Zie stap 7 in [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md).
9. Claim geen echte iPhone-, Home Assistant- of MEATER-test zonder uitvoering.

De regisseur en de bouwer synchroniseren niet automatisch; ze werken via de PR op GitHub. De centrale werkwijze staat in [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md).

## Samenwerkingskern — Agentprogramma 2027
<!-- BEGIN GEDEELDE KERN (Agentprogramma 2027): in alle repo's identiek houden. Repo-specifieke regels staan in het blok direct hieronder. -->
Opdracht van de eigenaar van 13 december 2026, eerst vastgelegd in `energiehuis_card` (`AGENTS.md` §9 en `docs/agents/PERMISSIONS.md`). Waar andere regels in deze repo afwijken, gaat deze kern voor, behalve als het repo-blok hieronder iets strenger maakt.

**Rollen.** GitHub is het enige gedeelde loket; agents synchroniseren niet onderling, alles loopt via issues, PR's, PR-commentaar en bestanden in de repo.
1. **ChatGPT:** architect, regisseur en onafhankelijke reviewer. Schrijft taakkaarten en reviewt op de exacte HEAD-SHA, volgens [`docs/REVIEW_TEMPLATE.md`](docs/REVIEW_TEMPLATE.md), als commentaar in de PR.
2. **Claude Code:** hoofdontwikkelaar. Eén taak = één branch = één PR.
3. **Codex:** reserve en specialist (bijv. `@codex review`, gerichte fixes).
4. **Eigenaar:** product owner en goedkeurder van kritieke wijzigingen.
5. **Testlaag (optioneel):** Playwright; ego lite alleen na akkoord (zie [`HomeHub/docs/EGO_LITE_ONDERZOEK.md`](https://github.com/eelbrethouwer-jpg/HomeHub/blob/main/docs/EGO_LITE_ONDERZOEK.md)). Werkt vanuit een testtaak-issue en levert een rapport.

**Zelfstandig toegestaan** (na eigen controle): analyse, ontwikkeling, refactoring, lokale tests, bugfixes, documentatie, roadmap, simulaties, **niet-kritieke merges** en **stabiele niet-kritieke releases**.

**Altijd eigenaarsakkoord (kritiek):** fysieke aansturing van apparaten; Home Assistant-schrijfrechten; wijzigen van productieautomatiseringen; betaalde AI-API's; externe uitwisseling van persoonsgegevens; destructieve migraties of wijzigingen van het opslagformaat zonder migratiepad; wijzigingen aan authenticatie of beveiliging; nieuwe externe toegang; kritieke releases; actieve wijzigingen aan HomeHub; onomkeerbare handelingen. Twijfel = kritiek. Geen agent breidt zijn eigen bevoegdheden uit.

**Testbewijs.** GitHub Actions telt niet als testbewijs. Draai de tests lokaal en leg commando's en resultaten vast bij de exacte commit (handoff in de PR, of `docs/agents/evidence/`). Niet uitgevoerd = "niet uitgevoerd", nooit "geslaagd".

**Reviewstatussen.** `REVIEW_READY` · `CHANGES_REQUESTED` · `GO` · `NO_GO` · `OWNER_APPROVAL_REQUIRED` · `RELEASED`. Per bevinding: BLOCKER / HOOG / MIDDEL / LAAG, met bestand/regel, bewijs, risico en kleinste veilige correctie. Een nieuwe push na een review vraagt een nieuwe review.

**Branches en overdracht.** Werk vanuit actuele `main` (afwijking melden), geen directe pushes op `main`, niet op andermans branch. Een taak start als issue met het sjabloon "Taakkaart"; testtaken met "Testtaak". Elke PR eindigt met de handoff uit het PR-sjabloon. Werk `docs/agents/STATUS.md` en `docs/agents/HANDOVER.md` bij na iedere substantiële sessie (aanmaken bij de eerste).
<!-- EIND GEDEELDE KERN -->

### Repo-specifiek (BBQ Planner)
- Rollen en mergeregels in [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md), [CLAUDE.md](CLAUDE.md) en de stappen hierboven ("Claude in de chat" als regisseur, "stop na elke PR", "merge nooit zelf") gelden alleen nog waar ze niet afwijken van deze kern. ChatGPT is regisseur.
- **Publiceren blijft technisch eigenaarsakkoord:** `release.yml` publiceert alleen met de regel `Publicatie: goedgekeurd door de eigenaar op JJJJ-MM-DD`. Een agent schrijft die regel nooit zelf. Zelfstandig mergen zonder die regel publiceert niets en mag voor niet-kritieke PR's.
- Kritiek in deze repo, naast de lijst hierboven: wijzigingen aan `.github/publication-guard.json`, de V4-kookengine en de HA-/MEATER-bridge, en elke wijziging aan localStorage-sleutels.
- De PR-template blijft [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md).

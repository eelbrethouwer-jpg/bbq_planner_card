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

## Samenwerkingskern (gedeeld over repo's)
<!-- BEGIN GEDEELDE KERN: in alle repo's identiek houden. Repo-specifieke regels staan elders in dit bestand en in het blok hieronder. -->
**Rollen.** GitHub is het enige gedeelde loket; agents synchroniseren niet onderling, alles loopt via issues, PR's, PR-commentaar en bestanden in de repo.
1. **Eigenaar** beslist over scope, merges, tags, releases en alles wat niet terug te draaien is. Een GO van een reviewer is geen akkoord van de eigenaar.
2. **Bouwer (Claude Code):** één taak = één branch = één draft-PR; branches beginnen met `claude/`. Stopt na elke PR en wacht op "ga door".
3. **Onafhankelijke reviewer (Codex of ChatGPT):** reviewt op de exacte HEAD-SHA van de PR, volgens [`docs/REVIEW_TEMPLATE.md`](docs/REVIEW_TEMPLATE.md), als commentaar in de PR.
4. **Testlaag (optioneel: Playwright; ego lite alleen na akkoord, zie [`HomeHub/docs/EGO_LITE_ONDERZOEK.md`](https://github.com/eelbrethouwer-jpg/HomeHub/blob/main/docs/EGO_LITE_ONDERZOEK.md)):** voert tests uit op basis van een testtaak-issue en levert een rapport.

**Branch- en PR-regels.** Werk vanuit actuele `main` (`git ls-remote origin refs/heads/main` vergelijken met de checkout; afwijking melden). Geen directe pushes op `main`. Push niet op andermans branch. Merge/tag/release alleen met expliciet eigenaarsakkoord voor die actie. Een nieuwe push na een review vraagt een nieuwe review.

**Reviewschaal.** Per bevinding: BLOCKER / HOOG / MIDDEL / LAAG, met bestand/regel, bewijs, risico en kleinste veilige correctie. Eindoordeel: GO / GO MET OPMERKINGEN / NO-GO, uitgesplitst naar eigen tests, geverifieerde CI en open (fysieke) testen.

**Handoff-eisen.** Elke PR eindigt met de handoff uit het PR-sjabloon: branch, HEAD-SHA, gewijzigde bestanden, controles met resultaat, wat NIET getest is en waarom, blokkades, voorgestelde volgende stap. Niet uitgevoerd = "niet uitgevoerd", nooit "geslaagd". Feiten (met bron), schattingen en meningen worden gelabeld.

**Taakkaart.** Een taak start als issue met het sjabloon "Taakkaart" (`.github/ISSUE_TEMPLATE/taakkaart.md`); testtaken met "Testtaak".
<!-- EIND GEDEELDE KERN -->

### Repo-specifiek (BBQ Planner)
- De PR-template blijft [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md); die bevat de handoff al.
- Claude in de chat blijft regisseur en reviewer volgens [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md). Codex/ChatGPT is een extra, onafhankelijke reviewer met [`docs/REVIEW_TEMPLATE.md`](docs/REVIEW_TEMPLATE.md).
- Publiceren blijft uitsluitend via `release.yml` met de goedkeuringsregel van de eigenaar.

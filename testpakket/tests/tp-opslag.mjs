/* Testpakket BBQ Planner: behoud van bestaande localStorage-gegevens, receptopslag (bibliotheek: export, import, verwijderen), reviews en boodschappenlijst.
   FIXTURES ONLY (fixtures/oude-gegevens.mjs): oudere vorm van de opslag, verzonnen namen. Sleutels en schema's worden NIET gewijzigd door de app. */
import {loadPlaywright, startServer, openApp, makeCounter, amsterdam} from '../lib/harness.mjs';
import {dish, plan} from '../lib/fixtures.mjs';
import {recepten, reviews, verwijderd, planOud} from '../fixtures/oude-gegevens.mjs';
import {writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const c = makeCounter();
const NOW = amsterdam('2026-11-16', '09:00');
const {chromium} = await loadPlaywright();
const srv = await startServer();
const browser = await chromium.launch({headless: true});
const tmp = mkdtempSync(join(tmpdir(), 'tp-opslag-'));
try {
  // ---- 1. Behoud van bestaande gegevens over de hele gebruikersreis ----
  {
    const storage = {'kamado-recipe-book-v1': recepten, 'kamado-reviews-v1': reviews, 'kamado-recipe-deletions-v1': verwijderd, 'kamado-bereidingsplanner-v1': planOud};
    const s = await openApp({browser, origin: srv.origin, now: NOW, storage});
    const snap = async () => ({book: JSON.parse(await s.raw('kamado-recipe-book-v1') || 'null'), rev: JSON.parse(await s.raw('kamado-reviews-v1') || 'null'), del: JSON.parse(await s.raw('kamado-recipe-deletions-v1') || 'null'), plan: JSON.parse(await s.raw('kamado-bereidingsplanner-v1') || 'null')});
    const keys = () => s.page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('__tp')).sort());
    const keysBefore = new Set(Object.keys(storage));
    for (const tab of ['recipes', 'live', 'more', 'home']) { await s.nav(tab); }
    await s.nav('recipes');
    await s.page.reload(); await s.page.locator('#v5-root').waitFor({state: 'attached'}); await s.page.waitForTimeout(300);
    const after = await snap();
    c.eq(after.book.map(r => [r.name, r.cook, r.rest, r.core, r.grill, r.kamado]), recepten.map(r => [r.name, r.cook, r.rest, r.core, r.grill, r.kamado]), 'recepten: namen en kerngegevens ongewijzigd na tabs, zoeken en herladen');
    c.eq(after.rev.map(r => [r.name, r.rating, r.createdAt]), reviews.map(r => [r.name, r.rating, r.createdAt]), 'reviews: naam, score en tijdstip blijven behouden (de app mag een id en lege velden toevoegen)');
    c.eq(after.rev.length, 2, 'reviews: geen review verloren of gedupliceerd');
    c.eq(after.del, verwijderd, 'verwijderlijst: ongewijzigd');
    c.eq(after.plan.dishes.map(d => [d.id, d.name, d.cook, d.rest, d.kamado]), planOud.dishes.map(d => [d.id, d.name, d.cook, d.rest, d.kamado]), 'planning in oude vorm: gerecht blijft met dezelfde id en tijden');
    const nieuw = (await keys()).filter(k => !keysBefore.has(k));
    c.ok(nieuw.every(k => /^bbq-(v5|v47|v501)-|^bbq-planner-v4$/.test(k)), 'alleen bestaande weergave-/sessiesleutels erbij, geen nieuwe gegevenssleutel: ' + nieuw.join(','));
    c.eq(await s.text('#library-count'), '2', 'bibliotheek toont 2 eigen recepten');
    await s.page.evaluate(() => { const i = document.getElementById('library-search'); i.value = 'spare'; i.dispatchEvent(new Event('input', {bubbles: true})); });
    c.eq(await s.page.locator('#library-items .library-item').count(), 1, 'zoekterm "spare" toont 1 van 2 recepten (alleen weergave); opslag blijft 2');
    c.eq((await snap()).book.length, 2, 'zoeken wijzigt de opgeslagen recepten niet');
    c.ok(s.errors.length === 0, 'geen scriptfouten (oude gegevens): ' + s.errors.join(' | '));
    await s.context.close();
  }

  // ---- 2. Bibliotheek: export, import (samenvoegen / vervangen / ongeldig), verwijderen ----
  {
    const s = await openApp({browser, origin: srv.origin, now: NOW, storage: {'kamado-recipe-book-v1': recepten}});
    await s.nav('recipes');
    const [dl] = await Promise.all([s.page.waitForEvent('download'), s.page.evaluate(() => document.getElementById('library-export').click())]);
    const exp = JSON.parse(await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8'));
    c.eq({format: exp.format, namen: exp.recipes.map(r => r.name).sort()}, {format: 'bbq-receptenbibliotheek-v1', namen: recepten.map(r => r.name).sort()}, 'export: formaat en receptnamen');
    const imp = async (obj, mode, raw = null, accept = true) => {
      const f = join(tmp, 'import.json'); writeFileSync(f, raw ?? JSON.stringify(obj));
      await s.page.evaluate(m => { document.getElementById('library-import-mode').value = m; }, mode);
      await s.page.setInputFiles('#library-file', f); await s.page.waitForTimeout(300);
      const panel = s.page.locator('.v512-panel');
      if (await panel.count()) { const btns = panel.locator('button'); const n = await btns.count(); for (let i = 0; i < n; i++) { const t = (await btns.nth(i).innerText()).trim(); if (accept ? /^Ja/.test(t) : /^Annuleren/.test(t)) { await btns.nth(i).click(); break; } } await s.page.waitForTimeout(300); }
      return s.text('#library-feedback');
    };
    const namen = async () => JSON.parse(await s.raw('kamado-recipe-book-v1') || '[]').map(r => r.name).sort();
    const extra = {format: 'bbq-receptenbibliotheek-v1', recipes: [{name: 'TESTRECEPT Import Kip', category: 'gevogelte', method: 'indirect', cook: 70, rest: 10, core: '75', grill: 180, kamado: 'small'}]};
    c.ok(/1 recepten geïmporteerd.*samengevoegd/.test(await imp(extra, 'merge')), 'import samenvoegen: melding');
    c.eq(await namen(), [...recepten.map(r => r.name), 'TESTRECEPT Import Kip'].sort(), 'import samenvoegen: oude recepten blijven, nieuw erbij');
    c.ok(/Import mislukt/.test(await imp(null, 'merge', '{kapot json')), 'ongeldige JSON: "Import mislukt"');
    c.eq((await namen()).length, 3, 'ongeldige import wijzigt niets');
    const before = await s.raw('kamado-recipe-book-v1');
    c.ok(/Import mislukt/.test(await imp({format: 'bbq-receptenbibliotheek-v1', recipes: [{naam: 'zonder name-veld'}, 42, null, {name: ''}]}, 'merge')), 'recepten zonder geldige naam: hele import geweigerd met melding');
    c.ok(/Import mislukt.*dubbele/.test(await imp({format: 'bbq-receptenbibliotheek-v1', recipes: [{name: 'TESTRECEPT Dubbel'}, {name: 'testrecept dubbel'}]}, 'merge')), 'dubbele namen (hoofdletterongevoelig): geweigerd');
    c.ok(/Import mislukt/.test(await imp({format: 'bbq-receptenbibliotheek-v1', recipes: Array.from({length: 81}, (_, i) => ({name: 'TESTRECEPT ' + i}))}, 'merge')), 'meer dan 80 recepten: geweigerd');
    c.ok(/Import mislukt/.test(await imp({format: 'iets-anders', recipes: []}, 'merge')), 'verkeerd formaat: geweigerd');
    c.eq(await s.raw('kamado-recipe-book-v1'), before, 'alle geweigerde imports: opslag byte-gelijk');
    await imp(extra, 'merge', null, false);
    c.eq(await s.raw('kamado-recipe-book-v1'), before, 'import geannuleerd in het bevestigingspaneel: opslag byte-gelijk');
    await imp({format: 'bbq-receptenbibliotheek-v1', recipes: [{name: 'TESTRECEPT <img src=x onerror=window.__xss=1>', cook: 10, grill: 100}]}, 'merge');
    c.ok(await s.page.evaluate(() => window.__xss === undefined && document.querySelectorAll('#library-items img[src="x"]').length === 0), 'HTML in receptnaam wordt nooit uitgevoerd');
    await imp(extra, 'replace'); // vervangen
    c.eq(await namen(), ['TESTRECEPT Import Kip'], 'import vervangen: alleen het geïmporteerde recept blijft');
    // verwijderen via de knop in de pagina (geen window.confirm)
    await s.nav('recipes');
    await s.page.locator('#library-items [data-library-action="delete"]').first().evaluate(b => b.click()); await s.page.waitForTimeout(200);
    const ok = s.page.locator('.v512-panel button').filter({hasText: /^Ja/});
    c.eq(await ok.count(), 1, 'verwijderen vraagt eerst bevestiging in de pagina');
    await ok.first().click(); await s.page.waitForTimeout(200);
    c.eq(await namen(), [], 'verwijderen na bevestiging in de pagina: recept weg');
    c.ok(JSON.parse(await s.raw('kamado-recipe-deletions-v1') || '[]').some(d => d.name === 'TESTRECEPT Import Kip'), 'verwijdering wordt vastgelegd (voor synchronisatie)');
    c.eq(s.dialogs, [], 'geen window.confirm/alert');
    c.ok(s.errors.length === 0, 'geen scriptfouten (bibliotheek): ' + s.errors.join(' | '));
    await s.context.close();
  }

  // ---- 3. Boodschappenlijst met orakel ----
  {
    const ds = [
      dish({id: 'g1', name: 'TESTGERECHT A', recipeIngredients: '1 kg aardappelen\n2 dl room\n1/2 tl zout\nverse peterselie\n3 uien'}),
      dish({id: 'g2', name: 'TESTGERECHT B', recipeIngredients: '500 g aardappelen\n1 l bouillon\n1 cl azijn\nVerse Peterselie\n2 uien', v46BasePeople: 2}),
    ];
    const s = await openApp({browser, origin: srv.origin, now: NOW, storage: {'kamado-bereidingsplanner-v1': plan({dishes: ds, v45People: 6, v45Base: 3})}});
    const lines = (await s.page.locator('#v45-shopping label span').allTextContents()).map(t => t.replace(/\s+/g, ' ').trim());
    // Orakel: personen 6; gerecht A basis 3 (standaard) => factor 2; gerecht B basis 2 => factor 3. Eenheden naar g/ml; 'stuks' voor losse aantallen.
    const want = ['1.000 g aardappelen x2 + 500 g x3 = 3.500 g aardappelen', '4 dl x2 = 400 ml room', '0,5 tl x2 = 1 tl zout', '1 l x3 = 3.000 ml bouillon', '1 cl x3 = 30 ml azijn', '3 uien x2 + 2 uien x3 = 12 stuks uien'];
    const has = (re) => lines.some(l => re.test(l));
    c.ok(has(/^3\.500 g aardappelen$/), 'aardappelen: 1 kg x2 + 500 g x3 = 3.500 g: ' + lines.join(' | '));
    c.ok(has(/^400 ml room$/), 'room: 2 dl x2 = 400 ml');
    c.ok(has(/^1 tl zout$/), 'zout: 1/2 tl x2 = 1 tl');
    c.ok(has(/^3\.000 ml bouillon$/), 'bouillon: 1 l x3 = 3.000 ml');
    c.ok(has(/^30 ml azijn$/), 'azijn: 1 cl x3 = 30 ml');
    c.ok(has(/^12 stuks uien$/), 'uien: 3x2 + 2x3 = 12 stuks');
    c.eq(lines.filter(l => /peterselie/i.test(l)).length, 1, 'ingrediënt zonder hoeveelheid ("verse peterselie"/"Verse Peterselie") staat één keer op de lijst');
    c.eq(lines.length, 7, 'precies 7 regels (6 + peterselie), geen dubbelen');
    void want;
    // aanvinken is een weergavestatus in de planning en verandert verder niets
    await s.page.locator('#v45-shopping input[type=checkbox]').first().evaluate(i => i.click()); await s.page.waitForTimeout(100);
    c.ok(Object.keys((await s.plan()).v45ShopDone ?? {}).length === 1, 'aanvinken bewaart precies één afvinkstatus');
    c.ok(s.errors.length === 0, 'geen scriptfouten (boodschappen): ' + s.errors.join(' | '));
    await s.context.close();
  }
} finally { rmSync(tmp, {recursive: true, force: true}); await browser.close(); await srv.close(); }
c.done('tp-opslag');

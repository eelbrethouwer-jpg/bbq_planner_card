/* Testpakket BBQ Planner: receptenimport (tekst en website-fixtures; GEEN netwerk: websites worden met page.route nagebootst op een .invalid-domein).
   Geldig: velden uit de tekst herkend (verwachting handmatig uit de fixture-tekst gelezen), opslaan in bibliotheek en planning.
   Ongeldig/grenzen: leeg, alleen spaties, HTML-injectie, extreem lange tekst, ontbrekende naam, kern buiten bereik, niet-http(s)-link,
   website zonder Recipe, kapotte JSON-LD, HTTP 404, geblokkeerde verbinding (CORS). FIXTURES ONLY. */
import {readFileSync} from 'node:fs';
import {loadPlaywright, startServer, openApp, makeCounter} from '../lib/harness.mjs';
const c = makeCounter();
const fx = n => readFileSync(new URL('../fixtures/' + n, import.meta.url), 'utf8');
const {chromium} = await loadPlaywright();
const srv = await startServer();
const browser = await chromium.launch({headless: true});
try {
  const s = await openApp({browser, origin: srv.origin, now: Date.UTC(2026, 10, 16, 8, 0)});
  const {page} = s;
  const click = id => page.evaluate(i => document.getElementById(i).click(), id);
  const setv = (id, v) => page.evaluate(([i, x]) => { document.getElementById(i).value = x; }, [id, v]);
  const val = id => page.evaluate(i => document.getElementById(i).value, id);
  const msg = () => page.evaluate(() => document.getElementById('recipe-message').textContent.trim());
  const gfield = k => page.evaluate(key => document.querySelector('#generator-fields [data-gfield="' + key + '"]')?.value ?? null, k);
  const setField = (k, v) => page.evaluate(([key, x]) => { const i = document.querySelector('#generator-fields [data-gfield="' + key + '"]'); i.value = x; i.dispatchEvent(new Event('input', {bubbles: true})); }, [k, v]);
  const feedback = () => page.evaluate(() => document.getElementById('generator-feedback').textContent);
  const analyze = async t => { await setv('recipe-text', t); await click('recipe-analyze'); await page.waitForTimeout(100); };

  // --- geldige tekst ---
  await analyze(fx('recept-ribeye.txt'));
  c.eq({name: await gfield('name'), cat: await gfield('category'), method: await gfield('method'), grill: await gfield('grill'), core: await gfield('core'), rest: await gfield('rest'), p2: await gfield('phase2Temp')},
    {name: 'TESTRECEPT Ribeye met roomboter', cat: 'rund', method: 'combo', grill: '120', core: '52', rest: '10', p2: '250'}, 'ribeye-tekst: naam, categorie, combo, 120 °C, kern 52, rust 10, schroeien 250 °C');
  c.ok((await gfield('recipeIngredients')).includes('2 ribeyes van 500 gram') && (await gfield('recipeIngredients')).includes('50 g roomboter'), 'ribeye-tekst: ingrediënten overgenomen');
  await analyze(fx('recept-kip.txt'));
  c.eq({cat: await gfield('category'), method: await gfield('method'), grill: await gfield('grill'), core: await gfield('core'), rest: await gfield('rest')}, {cat: 'gevogelte', method: 'direct', grill: '200', core: '75', rest: '5'}, 'kip-tekst: gevogelte, direct, 200 °C, kern 75, rust 5');

  // --- opslaan: geldig ---
  await analyze(fx('recept-ribeye.txt'));
  await click('generator-save'); await page.waitForTimeout(150);
  c.ok(/bereidingstijd/.test(await feedback()) && (await s.raw('kamado-recipe-book-v1')) === null, 'zonder bereidingstijd: melding en niets bewaard (de generator verzint niets)');
  await setField('cook', '45');
  await click('generator-save'); await page.waitForTimeout(150);
  c.ok(/fase 2/.test(await feedback()) && (await s.raw('kamado-recipe-book-v1')) === null, 'combo zonder fase-2-tijd: melding en niets bewaard');
  await setField('phase2Minutes', '4');
  await click('generator-save'); await page.waitForTimeout(250);
  const lib = JSON.parse(await s.raw('kamado-recipe-book-v1') || '[]');
  c.eq(lib.map(r => r.name), ['TESTRECEPT Ribeye met roomboter'], 'opslaan: recept staat in kamado-recipe-book-v1');
  c.eq(((await s.plan())?.dishes ?? []).some(d => d.name === 'TESTRECEPT Ribeye met roomboter'), true, 'opslaan: gerecht ook aan de planning toegevoegd');
  await s.load();
  c.eq(JSON.parse(await s.raw('kamado-recipe-book-v1')).length, 1, 'na herladen: recept nog aanwezig, geen dubbele');

  // --- opslaan: ongeldig ---
  await analyze(fx('recept-kip.txt'));
  await setField('cook', '30'); await setField('name', '');
  await click('generator-save'); await page.waitForTimeout(150);
  c.eq(JSON.parse(await s.raw('kamado-recipe-book-v1')).length, 1, 'zonder naam: niets bewaard');
  c.ok((await page.evaluate(() => document.getElementById('generator-feedback').textContent)).length > 0, 'zonder naam: foutmelding zichtbaar');
  await setField('name', 'TESTRECEPT Kip'); await setField('core', '150');
  await click('generator-save'); await page.waitForTimeout(150);
  c.eq(JSON.parse(await s.raw('kamado-recipe-book-v1')).length, 1, 'kern 150 °C: niet bewaard');
  c.ok(/kerntemperatuur/i.test(await page.evaluate(() => document.getElementById('generator-feedback').textContent)), 'kern 150 °C: melding over kerntemperatuur');

  // --- ongeldige en grensinvoer voor analyse ---
  await setv('recipe-text', ''); await click('recipe-analyze');
  c.eq(await msg(), 'Plak eerst recepttekst.', 'lege tekst: melding');
  await setv('recipe-text', '   \n  \t '); await click('recipe-analyze');
  c.eq(await msg(), 'Plak eerst recepttekst.', 'alleen spaties: melding');
  await analyze('<img src=x onerror="window.__xss=1"><script>window.__xss=1<\/script>\nIngrediënten\n1 el <b>zout</b>\nBereiding\nGrill op 200 graden.');
  await page.waitForTimeout(150);
  c.eq(await page.evaluate(() => ({xss: window.__xss ?? null, imgs: document.querySelectorAll('#generator-fields img, #generator-stages img, #library-items img[src="x"]').length})), {xss: null, imgs: 0}, 'HTML in recepttekst wordt nooit uitgevoerd of als markup getoond');
  const t0 = Date.now();
  await analyze('Ingrediënten\n' + '1 el zout\n'.repeat(20000) + 'Bereiding\nGrill op 200 graden.');
  c.ok(Date.now() - t0 < 15000 && s.errors.length === 0, `extreem lange tekst (±200 kB): geen crash en binnen 15 s (${Date.now() - t0} ms)`);

  // --- website-import (fixtures, geen netwerk) ---
  const HOST = 'https://recepten.test.invalid';
  const cors = {'access-control-allow-origin': '*', 'content-type': 'text/html; charset=utf-8'};
  await page.route(HOST + '/**', route => {
    const u = new URL(route.request().url()).pathname;
    if (u === '/goed') return route.fulfill({status: 200, headers: cors, body: fx('website-recept.html')});
    if (u === '/geen-recept') return route.fulfill({status: 200, headers: cors, body: fx('website-zonder-recept.html')});
    if (u === '/404') return route.fulfill({status: 404, headers: cors, body: 'nee'});
    return route.abort('failed');
  });
  const readUrl = async (url) => { await setv('recipe-text', ''); await setv('recipe-name', ''); await setv('recipe-url', url); await click('recipe-read'); await page.waitForFunction(() => !/ingelezen/.test(document.getElementById('recipe-message').textContent), null, {timeout: 12000}); };
  await readUrl(HOST + '/goed');
  const t = await val('recipe-text');
  c.eq({naam: await val('recipe-name'), ing: t.includes('1 zalmfilet van 600 g') && t.includes('2 el olijfolie'), stap1: t.includes('Wrijf de zalm in met olie en zout.'), stap2: t.includes('op een plank tot een kerntemperatuur van 52 graden'), msg: /Recept gelezen/.test(await msg())},
    {naam: 'TESTRECEPT Zalm van de plank', ing: true, stap1: true, stap2: true, msg: true}, 'website met @graph en HowToSection: naam, ingrediënten en beide stappen');
  await click('recipe-analyze'); await page.waitForTimeout(100);
  c.eq({grill: await gfield('grill'), core: await gfield('core'), cat: await gfield('category')}, {grill: '180', core: '52', cat: 'vis'}, 'website-recept daarna geanalyseerd: 180 °C, kern 52, vis');
  for (const [pad, label] of [['/geen-recept', 'pagina zonder Recipe en met kapotte JSON-LD'], ['/404', 'HTTP 404'], ['/geblokkeerd', 'geblokkeerde verbinding']]) {
    await readUrl(HOST + pad);
    c.ok(/niet toe \(CORS\)|geen leesbare receptdata/.test(await msg()) && (await val('recipe-text')) === '', `${label}: nette melding en geen tekst ingevuld`);
  }
  for (const bad of ['javascript:alert(1)', 'ftp://x.invalid/recept', 'geen-url']) {
    await setv('recipe-url', bad); await click('recipe-read'); await page.waitForTimeout(100);
    c.ok(/geldige http\(s\)-receptlink/.test(await msg()), `ongeldige link "${bad}": melding`);
  }
  c.ok(s.errors.length === 0, 'geen scriptfouten: ' + s.errors.join(' | '));
  await s.context.close();
} finally { await browser.close(); await srv.close(); }
c.done('tp-import');

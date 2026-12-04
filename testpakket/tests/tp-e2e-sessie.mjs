/* Testpakket BBQ Planner: complete end-to-end-test, volledige FICTIEVE BBQ-sessie (Playwright-Chromium, nagebootste klok, 390 px).
   Route: receptselectie (zoeken) -> planning (serveertijd, verdeling over de twee kamado's) -> voorbereiding -> Live (aansteken, starten, uitloop,
   bijsturen op verwachting, rusten, gereed, pagina herladen halverwege = hervatten) -> afronden (review/historie).
   De app kent twee kamado-plekken (Groot en Klein); "twee kamado's" = beide, met twee gerechten op de grote en twee op de kleine.
   VERWACHTINGEN: de tijdlijn hieronder is HANDMATIG uitgewerkt (zie TIJDLIJN) en wordt niet met app-code berekend.

   TIJDLIJN (zaterdag 14 november 2026, Europe/Amsterdam, serveren 19:00, voorverwarmen groot 30 min / klein 25 min)
     A TEST Spareribs    groot  125 °C  bereiding 180 + rust 15 -> start 15:45, van rooster 18:45, klaar 19:00
     B TEST Kippendijen  klein  180 °C  bereiding  60 + rust 10 -> start 17:50, van rooster 18:50, klaar 19:00
     C TEST Zalm         klein  160 °C  bereiding  25 + rust  5 -> start 18:30, van rooster 18:55, klaar 19:00
     D TEST Groenten     groot  125 °C  bereiding  40 + rust  0 -> start 18:20, klaar 19:00
     Grote kamado aansteken 15:45 - 30 = 15:15; kleine kamado 17:50 - 25 = 17:25.
   Uitloop: D wordt pas om 18:35 gestart (15 min te laat) -> D klaar 19:15 -> verwachte serveertijd 19:15 (afgerond op 5 min), voorstel "19:15".
   Echte duur (start -> rust of gereed): A 180, B 60, C 25, D 40 minuten. */
import {loadPlaywright, startServer, openApp, makeCounter, amsterdam, hhmm, KEY, MIN} from '../lib/harness.mjs';
import {mkdirSync} from 'node:fs';
const c = makeCounter();
const D = '2026-11-14', T = t => amsterdam(D, t);
const recept = (name, o) => ({name, category: 'rund', method: 'indirect', grate: 'rvs', grate2: 'cast', kamado: 'large', cook: 60, rest: 0, core: '', grill: 120, notes: 'TESTFIXTURE', updatedAt: '2026-11-01T10:00:00.000Z', ...o});
const bibliotheek = [
  recept('TEST Spareribs', {category: 'varken', kamado: 'large', grill: 125, cook: 180, rest: 15, core: '92'}),
  recept('TEST Kippendijen', {category: 'gevogelte', kamado: 'small', grill: 180, cook: 60, rest: 10, core: '75'}),
  recept('TEST Zalm', {category: 'vis', kamado: 'small', grill: 160, cook: 25, rest: 5, core: '52'}),
  recept('TEST Groenten', {category: 'groenten', kamado: 'large', grill: 125, cook: 40, rest: 0}),
];
const SHOTS = process.env.SCREENSHOTS_DIR;
if (SHOTS) mkdirSync(SHOTS, {recursive: true});
const {chromium} = await loadPlaywright();
const srv = await startServer();
const browser = await chromium.launch({headless: true});
try {
  const s = await openApp({browser, origin: srv.origin, now: T('15:00'), storage: {'kamado-recipe-book-v1': bibliotheek}});
  const {page} = s;
  let vnow = T('15:00');
  const at = async hm => { const target = T(hm); if (target < vnow) throw new Error('klok kan niet terug: ' + hm); await page.clock.fastForward(target - vnow); vnow = target; await page.waitForTimeout(200); };
  const shot = async n => { if (SHOTS) await page.screenshot({path: `${SHOTS}/e2e-${n}.png`}); };
  const dishId = async name => (await s.plan()).dishes.find(d => d.name === name).id;
  const phase = async (name, ph) => { const id = await dishId(name); await page.locator(`#v5-root [data-v5-act="phase:${id}:${ph}"]`).first().click(); await page.waitForTimeout(200); };
  const dishOf = async name => (await s.plan()).dishes.find(d => d.name === name);
  const near = (got, want, tol = 2000) => Math.abs(Number(got) - want) <= tol;

  // 1. Receptselectie
  await s.act('new');
  c.eq(await s.screen(), 'select', 'nieuwe sessie start bij "Kies je gerechten"');
  const kaarten = () => page.locator('#v5-recipe-list [data-v5-recipe]').evaluateAll(e => e.map(x => x.dataset.v5Recipe).filter(n => n.startsWith('TEST')));
  c.eq((await kaarten()).sort(), bibliotheek.map(r => r.name).sort(), 'alle vier de eigen recepten zichtbaar');
  await page.locator('#v5-search').fill('zalm'); await page.waitForTimeout(80);
  c.eq(await kaarten(), ['TEST Zalm'], 'zoeken op "zalm" toont alleen TEST Zalm');
  await page.locator('#v5-search').fill(''); await page.waitForTimeout(80);
  for (const r of bibliotheek) await s.add(r.name);
  c.eq((await s.plan()).dishes.map(d => d.name).sort(), bibliotheek.map(r => r.name).sort(), 'menu bevat de vier gerechten');
  await shot('1-selectie');

  // 2. Planning: kamado's en serveertijd
  await s.act('setup');
  for (const r of bibliotheek) { const id = await dishId(r.name); await page.locator(`select[data-v5-kamado="${id}"]`).selectOption(r.kamado); }
  await page.locator('input[data-v5-setting="mealTime"]').fill('19:00');
  await page.locator('input[data-v5-setting="availableFrom"]').fill('14:00'); await page.waitForTimeout(200);
  const p2 = await s.plan();
  c.eq([p2.mealTime, p2.availableFrom, p2.date], ['19:00', '14:00', D], 'serveertijd 19:00, beschikbaar vanaf 14:00 op de gesimuleerde datum');
  c.eq(Object.fromEntries(p2.dishes.map(d => [d.name, d.kamado])), {'TEST Spareribs': 'large', 'TEST Kippendijen': 'small', 'TEST Zalm': 'small', 'TEST Groenten': 'large'}, 'verdeling over grote en kleine kamado');
  const setupText = await s.text('#v5-root');
  c.ok(setupText.includes('15:15') && setupText.includes('17:25'), 'Planning in het kort: grote kamado aan 15:15, kleine 17:25');
  c.ok(!/urgent conflict|botsen/.test(setupText), 'geen urgent conflict in de planning');
  await shot('2-planning');

  // 3. Voorbereiding en Live
  await s.act('prep'); await s.act('live');
  c.eq(await s.screen(), 'live', 'Live bereikt');
  c.ok(/Serveren 19:00/.test(await s.text('#v5-root')), 'Live toont "Serveren 19:00"');
  await shot('3-live-begin');
  await at('15:15');
  await s.act(`done:${D}|large:fire`);
  c.eq((await s.plan()).v46Done[`${D}|large:fire`], true, '15:15 grote kamado aangestoken afgevinkt');
  await at('15:45'); await phase('TEST Spareribs', 'cooking');
    c.ok(near((await dishOf('TEST Spareribs')).startedAt, T('15:45')), 'A gestart om 15:45 (startedAt = nagebootste klok)');
  await at('17:25'); await s.act(`done:${D}|small:fire`);
  await at('17:50'); await phase('TEST Kippendijen', 'cooking');
  c.ok(near((await dishOf('TEST Kippendijen')).startedAt, T('17:50')), 'B gestart om 17:50');
  // hervatten: pagina herladen halverwege de bereiding
  await s.load();
  c.eq(await s.screen(), 'live', 'na herladen: nog steeds op Live (actieve sessie hervat)');
  const na = await s.plan();
  c.eq([na.dishes.find(d => d.name === 'TEST Spareribs').phase, na.dishes.find(d => d.name === 'TEST Kippendijen').phase], ['cooking', 'cooking'], 'na herladen: A en B nog "op de BBQ"');
  c.ok(near(na.dishes.find(d => d.name === 'TEST Spareribs').startedAt, T('15:45')), 'na herladen: starttijd van A ongewijzigd');
  c.ok(/Op de BBQ/.test(await s.text('#v5-root')) && /sinds 15:45/.test(await s.text('#v5-root')), 'na herladen: kaart van A toont "op de BBQ sinds 15:45"');
  await at('18:30'); await phase('TEST Zalm', 'cooking');
  // D had om 18:20 moeten starten: nu 10 min te laat -> kaart toont de verwachte tijd i.p.v. de oude planning
  const dText = await page.locator('#v5-root').evaluate(r => { const el = [...r.querySelectorAll('.v5-dc-when')].find(e => e.closest('[data-v5-dish],.v5-dishcard,article,section')?.innerText.includes('TEST Groenten')); return el ? el.parentElement.innerText.replace(/\s+/g, ' ') : ''; });
  c.ok(/Op tafel rond 19:10/.test(dText) && /10 min later/.test(dText), 'D nog niet gestart om 18:30: kaart toont 19:10 en "10 min later": ' + dText);
  await at('18:35'); await phase('TEST Groenten', 'cooking');
  c.ok(near((await dishOf('TEST Groenten')).startedAt, T('18:35')), 'D gestart om 18:35 (15 min te laat)');
  const live2 = await s.text('#v5-root');
  c.ok(/Verwacht klaar 19:15/.test(live2) && /15 min later dan gepland/.test(live2), 'bijsturing: "Verwacht klaar 19:15 · 15 min later dan gepland": ' + (live2.match(/Verwacht klaar[^·]*· [^/]*?gepland/)?.[0] ?? '-'));
  await shot('4-live-uitloop');
  await s.act('adjust-open');
    await s.act('adjust-apply:19:15');
  c.eq((await s.plan()).mealTime, '19:15', 'na bevestigen: serveertijd 19:15 (afgerond op 5 minuten)');
  // rusten en gereed
  await at('18:45'); await phase('TEST Spareribs', 'resting');
  await at('18:50'); await phase('TEST Kippendijen', 'resting');
  await at('18:55'); await phase('TEST Zalm', 'resting');
  const pr = await s.plan();
  c.ok(near(pr.dishes.find(d => d.name === 'TEST Spareribs').restAt, T('18:45')) && near(pr.dishes.find(d => d.name === 'TEST Kippendijen').restAt, T('18:50')) && near(pr.dishes.find(d => d.name === 'TEST Zalm').restAt, T('18:55')), 'rustmomenten A 18:45, B 18:50, C 18:55 vastgelegd');
  await at('19:00'); for (const n of ['TEST Spareribs', 'TEST Kippendijen', 'TEST Zalm']) await phase(n, 'done');
  await at('19:15'); await phase('TEST Groenten', 'done');
  c.ok((await s.plan()).dishes.every(d => d.phase === 'done'), 'alle vier gereed');
  await shot('5-live-klaar');

  // 4. Afronden
  await s.act('finish');
  const fin = await s.text('[data-v5-finish-confirm]');
  for (const [n, min] of [['TEST Spareribs', 180], ['TEST Kippendijen', 60], ['TEST Zalm', 25], ['TEST Groenten', 40]]) c.ok(new RegExp(n + '[^/]*?' + min + ' min op de BBQ').test(fin), `afrondpaneel: ${n} ${min} min op de BBQ`);
  const idA = await dishId('TEST Spareribs');
  await page.locator(`select[data-v5-fin-rating="${idA}"]`).selectOption('4');
  await page.locator('textarea[data-v5-fin-comment]').fill('TEST opmerking: iets minder rub');
  await s.act('finish-confirm');
  c.eq(await s.screen(), 'home', 'na afronden terug op Vandaag');
  const rev = JSON.parse(await s.raw('kamado-reviews-v1'));
  c.eq(Object.fromEntries(rev.map(r => [r.name, r.actualMinutes])), {'TEST Spareribs': 180, 'TEST Kippendijen': 60, 'TEST Zalm': 25, 'TEST Groenten': 40}, 'reviews: echte duur uit start -> rust/gereed');
  c.eq(rev.find(r => r.name === 'TEST Spareribs').rating, 4, 'score 4 voor A bewaard');
  c.ok(rev.filter(r => r.name !== 'TEST Spareribs').every(r => r.rating == null), 'geen score ingevuld = geen score (niet 0)');
  c.ok(/TEST opmerking/.test(JSON.stringify(rev)), 'opmerking meegenomen');
  c.ok(/Eerdere bereidingen \(4\)/.test(await s.text('#v5-root')), 'Vandaag toont "Eerdere bereidingen (4)"');
  c.eq(JSON.parse(await s.raw('kamado-recipe-book-v1')).map(r => [r.name, r.cook, r.rest]), bibliotheek.map(r => [r.name, r.cook, r.rest]), 'eigen recepten ongewijzigd na de sessie');
  await shot('6-afgerond');
  c.eq(s.dialogs, [], 'geen window.confirm/alert/prompt');
  c.ok(s.errors.length === 0, 'geen scriptfouten: ' + s.errors.join(' | '));
  await s.context.close();
} finally { await browser.close(); await srv.close(); }
c.done('tp-e2e-sessie');

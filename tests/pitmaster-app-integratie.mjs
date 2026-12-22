// PITMASTER-05: de echte dashboardkaart en app (in een browser) naast de agent, op dezelfde ruwe HA-toestanden.
// Alle metingen zijn verzonnen FIXTURES; dit is geen test met een echte Home Assistant of MEATER.
//   node tests/pitmaster-app-integratie.mjs            (Playwright; eventueel PLAYWRIGHT_DIR en PLAYWRIGHT_CHANNEL)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(process.env.PLAYWRIGHT_DIR ? pathToFileURL(path.join(process.env.PLAYWRIGHT_DIR, 'package.json')) : import.meta.url);
const {chromium} = require('playwright');

const MIN = 60000, START = Date.parse('2026-06-13T14:03:00Z');
const iso = t => new Date(t).toISOString();
const PLAN = {dateMode: 'manual', date: '2026-06-13', mealTime: '23:30'};
/* meaterSince/meaterSinceProbe: het durabele koppelmoment uit het gesynchroniseerde sessiedocument (PITMASTER-06). */
const dish = extra => ({id: 1, name: 'Fixture', phase: 'cooking', startedAt: START, core: '65', cook: 120, rest: 10, meater: 'pro', grill: 120, method: 'indirect', meaterSince: START - MIN, meaterSinceProbe: extra?.meater ?? 'pro', ...extra});

/* Alleen een uitleeshaak in de geserveerde kopie; geen enkele app-functie wordt vervangen of nagebootst. */
const ANCHOR = 'const meaterData={pro:null,plus:null};';
const HOOK = 'window.__pit={setDish:v=>{state.dishes=[v]},read:()=>{const d=state.dishes[0],e=v54Estimate(d,Date.now()),s=v55CoreSensor(d.meater,Date.now(),d);return {source:e.source,state:e.state,cookEnd:e.cookEnd,ready:e.ready,core:s.core,usable:s.usable,since:v56From(d),active:v55ActiveProbes(Date.now()),plan:(()=>{const x=v518Plan().dishes[0];return {since:x.meaterSince,probe:x.meaterSinceProbe};})(),ambient:meaterNum(meaterData[d.meater]?.ambient),note:v45Probe(d).note||null,smart:(()=>{const u={pro:0,plus:0};u[d.meater]=1;return probePrediction(d,Date.now(),u).usable===true;})()}}};';
const appHtml = () => { const html = fs.readFileSync(path.join(root, 'dist/BBQ_bereidingsplanner_MEATER_v4.html'), 'utf8'); assert.ok(html.includes(ANCHOR), 'ankerpunt in de app'); return html.replace(ANCHOR, () => ANCHOR + HOOK); };
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
const host = '<!doctype html><meta charset="utf-8"><body><script type="module">await import("/dist/bbq_planner_card.js");const card=document.createElement("bbq-planner-meater-card");card.setConfig({});document.body.append(card);window.card=card;</script>';
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/host.html') { res.writeHead(200, {'content-type': 'text/html'}); return res.end(host); }
  const file = path.join(root, path.normalize(url.pathname));
  if (!file.startsWith(path.join(root, 'dist')) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'content-type': types[path.extname(file)] || 'application/octet-stream'}); res.end(file.endsWith('MEATER_v4.html') ? appHtml() : fs.readFileSync(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? {channel: process.env.PLAYWRIGHT_CHANNEL} : {});
const dirs = [];

/* Ruwe HA-toestanden zoals HA ze geeft; de agent en de kaart krijgen exact dezelfde objecten. */
const state = (value, at, {unit = '°C', reported = at, updated = at, changed = at} = {}) =>
  ({state: String(value), last_changed: iso(changed), last_updated: iso(updated), ...(reported === null ? {} : {last_reported: iso(reported)}), attributes: unit ? {unit_of_measurement: unit} : {}});
const reading = (probe, core, ambient, at, options) => ({[PROBES[probe] + 'interne_temperatuur']: state(core, at, options), [PROBES[probe] + 'omgevingstemperatuur']: state(ambient, at, options)});

async function rig(d) {
  const context = await browser.newContext({serviceWorkers: 'block'});
  await context.addInitScript(start => {
    const Native = Date;
    const now = () => { try { return window.top.__now || start; } catch { return start; } };
    window.Date = class extends Native { constructor(...a) { super(...(a.length ? a : [now()])); } static now() { return now(); } };
  }, START);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/host.html`);
  await page.waitForFunction(() => window.card?.querySelector('iframe')?.contentWindow?.__pit && window.card.querySelector('iframe').contentDocument.readyState === 'complete');
  const frame = page.frames().find(f => f.url().includes('BBQ_bereidingsplanner'));
  await frame.evaluate(value => window.__pit.setDish(value), d);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pit-int-'));
  dirs.push(dir);
  const world = {now: START, states: {}, dish: d};
  const agent = new PitmasterAgent({stateDir: dir, clock: () => world.now, reader: {
    session: async () => ({plan: {...PLAN, dishes: [world.dish]}, session: {active: true, stage: 'live', created: iso(START - 3600000)}}),
    states: async ids => Object.fromEntries(ids.filter(id => world.states[id]).map(id => [id, world.states[id]]))}});
  return {
    errors,
    async feed(minute, states) {
      world.now = START + minute * MIN; Object.assign(world.states, states);
      await page.evaluate(([now, all]) => new Promise(resolve => {
        window.__now = now; window.card.hass = {connected: true, states: all};
        setTimeout(resolve, 0);
      }), [world.now, world.states]);
      world.status = (await agent.tick()).dishes[0];
      return world.status;
    },
    async setDish(value) { world.dish = value; await frame.evaluate(v => window.__pit.setDish(v), value); },
    async app() {
      return frame.evaluate(() => window.__pit.read());
    },
    agent: () => world.status,
    frame: () => frame,
    close: () => context.close()
  };
}

const results = [];
const check = async (name, d, fn) => {
  let w;
  try { w = await rig(d); await fn(w); assert.deepEqual(w.errors, []); results.push(true); console.log('ok   ', name); }
  catch (error) { results.push(false); console.log('FOUT ', name, '—', String(error.message).split('\n').slice(0, 3).join(' ')); }
  finally { await w?.close(); }
};
const run = async (w, until, core, probe = 'pro', from = 0) => {
  for (let m = from; m <= until; m++) await w.feed(m, reading(probe, Math.round(core(m) * 10) / 10, 118 + m % 3, START + m * MIN));
};
const same = async w => {
  const app = await w.app(), agent = w.agent();
  assert.equal(app.source, 'curve', 'de app gebruikt de curve');
  assert.equal(agent.core, app.core, 'kern');
  assert.equal(agent.cookEnd, Math.round(app.cookEnd), 'kooktijd');
  assert.equal(agent.readyAt, Math.round(app.ready), 'klaar');
};

await check('°C, stall: kaart, app en agent geven dezelfde kern en ETA', dish({core: '93', cook: 600, rest: 60, recipeSteps: [{title: 'Inpakken', coreAt: 68}]}), async w => {
  await run(w, 320, m => m < 150 ? 20 + m * 0.33 : m < 250 ? 69.5 + (m - 150) * 0.01 : 70.5 + (m - 250) * 0.12);
  await same(w);
});
await check('°C, reverse sear', dish({core: '54', cook: 60, rest: 10, method: 'combo', cookActive: 50, recipeSteps: [{title: 'Schroeien', coreAt: '47'}]}), async w => {
  await run(w, 30, m => 15 + m * 0.8);
  await same(w);
});
await check('°C, handmatige invoer', dish({core: '75', cook: 90, rest: 10, manual: {points: [{t: START + 20 * MIN, core: 40}]}}), async w => {
  await run(w, 30, m => 20 + m);
  await same(w);
});
await check('verouderde data: geen van beide geeft een schatting uit de meting', dish(), async w => {
  await run(w, 20, m => 20 + m);
  await w.feed(31, {});
  const app = await w.app();
  assert.equal(app.usable, false); assert.equal(w.agent().core, null); assert.equal(w.agent().readyAt, null);
});
await check('thermometerwissel: zelfde kern; TOEGESTAAN VERSCHIL: de agent verzamelt opnieuw', dish({core: '93'}), async w => {
  await run(w, 30, m => 20 + m);
  await w.feed(31, reading('plus', 50, 120, START + 31 * MIN));
  await w.setDish(dish({core: '93', meater: 'plus'}));
  await w.feed(32, reading('plus', 51, 120, START + 32 * MIN));
  assert.equal((await w.app()).core, 51); assert.equal(w.agent().core, 51);
  assert.equal(w.agent().level, 'collecting'); assert.equal(w.agent().readyAt, null);
});
await check('°F: kaart en agent rekenen om; de app toont dezelfde °C-waarde', dish(), async w => {
  await w.feed(1, reading('pro', 100, 248, START + MIN, {unit: '°F'}));
  assert.equal((await w.app()).core, w.agent().core, 'zelfde formule en precisie');
  assert.ok(Math.abs(w.agent().core - 37.7778) < 0.001);
});
await check('°F boven het doel: 149 °F is 65 °C, niet 149', dish(), async w => {
  await w.feed(1, reading('pro', 100, 248, START + MIN, {unit: '°F'}));
  await w.feed(2, reading('pro', 140, 248, START + 2 * MIN, {unit: '°F'}));
  const app = await w.app();
  assert.equal(app.core, 60); assert.notEqual(app.state, 'reached');
});
await check('onbekende of ontbrekende eenheid: geen waarde in app en agent', dish(), async w => {
  for (const [minute, unit] of [[1, 'K'], [2, null]]) {
    await w.feed(minute, reading('pro', 70, 118, START + minute * MIN, {unit}));
    assert.equal((await w.app()).core, null, String(unit)); assert.equal(w.agent().core, null, String(unit));
  }
});
/* Dezelfde ruwe meetreeksen als hierboven, nu door een sensor in °F (zoals een HA met Amerikaans eenhedenstelsel).
   De uitkomst moet identiek zijn aan de °C-reeks, in de app én in de agent. */
const fahrenheit = c => Math.round((c * 9 / 5 + 32) * 100) / 100;
const runF = async (w, until, core, probe = 'pro', ambient = m => 118 + m % 3) => {
  for (let m = 0; m <= until; m++) await w.feed(m, reading(probe, fahrenheit(core(m)), fahrenheit(ambient(m)), START + m * MIN, {unit: '°F'}));
};
await check('°F, stall: app en agent geven dezelfde kern en ETA als bij °C', dish({core: '93', cook: 600, rest: 60, recipeSteps: [{title: 'Inpakken', coreAt: 68}]}), async w => {
  await runF(w, 320, m => m < 150 ? 20 + m * 0.33 : m < 250 ? 69.5 + (m - 150) * 0.01 : 70.5 + (m - 250) * 0.12);
  await same(w);
  assert.ok(w.agent().core > 60 && w.agent().core < 120, 'kern in °C-bereik, niet als °F gelezen');
});
await check('°F, reverse sear op de Plus: app en agent gelijk', dish({core: '54', cook: 60, rest: 10, method: 'combo', cookActive: 50, meater: 'plus', recipeSteps: [{title: 'Schroeien', coreAt: '47'}]}), async w => {
  await runF(w, 30, m => 15 + m * 0.8, 'plus');
  await same(w);
});
await check('omgeving: °F wordt omgerekend, onbekende of ontbrekende eenheid geeft geen waarde', dish(), async w => {
  const ambient = async () => (await w.app()).ambient;
  await w.feed(1, reading('pro', 40, 248, START + MIN, {unit: '°F'}));
  assert.ok(Math.abs(await ambient() - 120) < 1e-9, '248 °F is 120 °C');
  await w.feed(2, reading('pro', 40, 120, START + 2 * MIN, {unit: 'K'}));
  assert.equal(await ambient(), null, 'onbekende eenheid');
  await w.feed(3, reading('pro', 40, 120, START + 3 * MIN, {unit: null}));
  assert.equal(await ambient(), null, 'ontbrekende eenheid');
});
await check('gemengde eenheden: kern in °F en omgeving in °C worden elk correct gelezen', dish(), async w => {
  await w.feed(1, {[PROBES.pro + 'interne_temperatuur']: state(100, START + MIN, {unit: '°F'}), [PROBES.pro + 'omgevingstemperatuur']: state(120, START + MIN, {unit: '°C'})});
  assert.ok(Math.abs((await w.app()).core - 37.7778) < 0.001); assert.ok(Math.abs(w.agent().core - 37.7778) < 0.001);
});
await check('geen onterechte gaarheid: 140 °F is 60 °C, ver onder het doel van 75 °C (als °C gelezen zou het 140 zijn)', dish({core: '75'}), async w => {
  await w.feed(1, reading('pro', 140, 248, START + MIN, {unit: '°F'}));
  const app = await w.app();
  assert.notEqual(app.state, 'reached'); assert.notEqual(w.agent().level, 'reached'); assert.equal(app.core, w.agent().core);
});
/* PITMASTER-06: de app volgt de agent. Een waarde die al bestond vóór de bereiding of vóór het koppelen telt niet,
   ook niet als HA haar opnieuw meldt of alleen een attribuut wijzigt (last_updated verschuift, last_changed niet). */
const stale = (probe, core, at, changed) => reading(probe, core, 118, at, {changed, updated: at, reported: at});
await check('PITMASTER-06 attribuutwijziging: een oude waarde van vóór de start blijft ongeldig in app én agent', dish(), async w => {
  await w.feed(2, stale('pro', 75, START + 2 * MIN, START - 30 * MIN));
  const app = await w.app();
  assert.equal(app.core, null, 'app'); assert.equal(w.agent().core, null, 'agent'); assert.equal(w.agent().advice, null);
  assert.notEqual(app.state, 'reached');
});
await check('PITMASTER-06 oude waarde boven de richtkern geeft geen "bereikt" in app of agent', dish({core: '65'}), async w => {
  await w.feed(2, stale('pro', 80, START + 2 * MIN, START - 45 * MIN));
  const app = await w.app();
  assert.notEqual(app.state, 'reached'); assert.notEqual(w.agent().level, 'reached'); assert.equal(app.core, null);
  // Zodra de waarde na de start echt verandert, telt ze wél.
  await w.feed(3, reading('pro', 66, 118, START + 3 * MIN));
  assert.equal((await w.app()).core, 66); assert.equal(w.agent().level, 'reached');
});
await check('PITMASTER-06 na het koppelen van een andere thermometer telt een oude waarde van die thermometer niet', dish({core: '93'}), async w => {
  for (let m = 0; m <= 10; m++) await w.feed(m, reading('plus', 40 + m, 118, START + m * MIN));
  await w.setDish(dish({core: '93', meater: 'plus'}));
  assert.equal((await w.app()).core, 50, 'plus was vanaf het begin gekoppeld');
  // De Pro wordt gekoppeld; zijn laatste waarde stamt van vóór dat moment.
  await w.feed(11, reading('pro', 90, 118, START + 5 * MIN));
  /* Zoals de planner zelf: alleen de thermometer wisselt in het gerecht, het oude koppelmoment hoort bij de Plus. */
  await w.setDish({...dish({core: '93', meater: 'plus'}), meater: 'pro'});
  await w.feed(12, {});
  assert.equal((await w.app()).core, null, 'app: waarde van vóór de koppeling');
  assert.equal(w.agent().core, null, 'agent');
  await w.feed(13, reading('pro', 91, 118, START + 13 * MIN));
  assert.equal((await w.app()).core, 91); assert.equal(w.agent().core, 91);
});
await check('PITMASTER-06 duurzaam koppelmoment: na een herlaad of op een ander apparaat telt een waarde van vóór de koppeling nog steeds niet', dish({core: '93', meater: 'pro', meaterSince: START + 11 * MIN, meaterSinceProbe: 'pro'}), async w => {
  // Het sessiedocument (met meaterSince) is precies wat een tweede apparaat of een herladen pagina ontvangt.
  await w.feed(12, reading('pro', 90, 118, START + 12 * MIN, {changed: START + 5 * MIN}));   // waarde van na de start maar vóór de koppeling
  assert.equal((await w.app()).core, null, 'app'); assert.equal(w.agent().core, null, 'agent');
  assert.equal((await w.app()).since, START + 11 * MIN, 'koppelmoment blijft uit het document komen');
  await w.feed(13, reading('pro', 91, 118, START + 13 * MIN)); assert.equal((await w.app()).core, 91);
});
await check('PITMASTER-06 conservatieve migratie: een lopend gerecht zonder koppelmoment krijgt er een bij het eerste gebruik; oude waarden tellen niet', dish({core: '93', meaterSince: 0, meaterSinceProbe: ''}), async w => {
  const first = await w.app();                                   // eerste gebruik: koppelmoment = nu (START)
  assert.ok(first.since >= START, 'koppelmoment gezet: ' + first.since);
  await w.feed(2, reading('pro', 70, 118, START + 2 * MIN, {changed: START - 10 * MIN}));
  assert.equal((await w.app()).core, null, 'waarde van vóór het migratiemoment telt niet');
  await w.feed(3, reading('pro', 71, 118, START + 3 * MIN)); assert.equal((await w.app()).core, 71);
});
await check('PITMASTER-06 het koppelmoment staat in het gesynchroniseerde sessiedocument (reist mee naar een ander apparaat)', dish({core: '93', meaterSince: 0, meaterSinceProbe: ''}), async w => {
  await w.app();                                                  // eerste gebruik zet het koppelmoment (migratie)
  const plan = (await w.app()).plan;
  assert.ok(plan.since >= START && plan.probe === 'pro', 'meaterSince en meaterSinceProbe zitten in v518Plan(): ' + JSON.stringify(plan));
});
await check('PITMASTER-06 de migratie van het koppelmoment wordt duurzaam opgeslagen (localStorage, dus ook gesynchroniseerd)', dish({core: '93', meaterSince: 0, meaterSinceProbe: ''}), async w => {
  await w.app();                                                   // eerste gebruik zet het koppelmoment en plant het opslaan
  await new Promise(r => setTimeout(r, 200));
  const saved = JSON.parse(await w.frame().evaluate(() => localStorage.getItem('kamado-bereidingsplanner-v1')));
  assert.ok(saved.dishes[0].meaterSince >= START && saved.dishes[0].meaterSinceProbe === 'pro', 'opgeslagen: ' + JSON.stringify([saved.dishes[0].meaterSince, saved.dishes[0].meaterSinceProbe]));
});
await check('PITMASTER-06 ongeldig koppelmoment in het document (NaN, negatief, toekomst) wordt in de app vervangen door nu en opgeslagen', dish({core: '93'}), async w => {
  for (const bad of [NaN, -1, 'ooit', START + 99 * 3600000]) {
    await w.setDish(dish({core: '93', meaterSince: bad, meaterSinceProbe: 'pro'}));
    const since = (await w.app()).since;
    assert.ok(Number.isFinite(since) && since >= START && since <= START + 3600000, String(bad) + ' → ' + since);
  }
});
await check('PITMASTER-06 automatische thermometerkeuze: een attribuutupdate (last_updated nieuw, last_changed oud, geen last_reported) maakt een probe niet "actief"', dish({core: '93'}), async w => {
  await w.feed(20, reading('pro', 60, 118, START + 20 * MIN, {reported: null, changed: START + MIN, updated: START + 20 * MIN}));
  assert.deepEqual((await w.app()).active, [], 'alleen een attribuutwijziging: niet actief');
  await w.feed(21, reading('pro', 61, 118, START + 21 * MIN, {reported: null}));
  assert.deepEqual((await w.app()).active, ['pro'], 'een echte waardeverandering: wel actief');
});
await check('PITMASTER-06 last_reported ouder dan last_changed wordt niet vertrouwd (geen vers lijkende oude waarde)', dish({core: '93'}), async w => {
  await w.feed(30, reading('pro', 62, 118, START + 30 * MIN, {reported: START + 2 * MIN, changed: START + 25 * MIN, updated: START + 30 * MIN}));
  const a = await w.app(); assert.equal(a.core, 62, 'waarde veranderde 5 min geleden: telt'); 
  await w.feed(40, reading('pro', 62, 118, START + 40 * MIN, {reported: START + 2 * MIN, changed: START + 25 * MIN, updated: START + 40 * MIN}));
  assert.equal((await w.app()).core, null, 'last_reported (< last_changed) negeren, waarde 15 min onverfrist = onzeker');
});
await check('PITMASTER-06 attribuutupdate zonder last_reported: een waarde die na de start veranderde maar >5 min geleden is, geeft geen "bereikt", geen schatting en geen MEATER-ETA', dish({core: '65'}), async w => {
  // Waarde 80 °C veranderde op minuut 2 (na de start), daarna alleen attribuutupdates (last_updated schuift, last_changed niet), geen last_reported.
  await w.feed(2, reading('pro', 80, 118, START + 2 * MIN, {reported: null}));
  assert.equal((await w.app()).core, 80, 'vers: telt');
  for (const m of [10, 15, 20]) await w.feed(m, reading('pro', 80, 118, START + m * MIN, {reported: null, changed: START + 2 * MIN, updated: START + m * MIN}));
  const app = await w.app();
  assert.equal(app.usable, false, 'app: onzeker'); assert.equal(app.core, null); assert.notEqual(app.state, 'reached');
  assert.equal(w.agent().core, null, 'agent: onzeker'); assert.notEqual(w.agent().level, 'reached');
  assert.equal(app.smart, false, 'geen MEATER-ETA op een onzekere waarde');
});
await check('PITMASTER-06 een gewone, verse meting na de start blijft gewoon werken (Live Cooking)', dish(), async w => {
  await run(w, 20, m => 20 + m);
  assert.equal((await w.app()).usable, true); assert.equal((await w.app()).core, w.agent().core);
});

await check('KLOK een meting ruim in de toekomst geeft in app én agent een klokmelding en geen waarde', dish(), async w => {
  await w.feed(10, reading('pro', 50, 120, START + 15 * MIN));
  const app = await w.app();
  assert.equal(app.core, null); assert.match(app.note, /[Kk]lokafwijking/);
  assert.equal(w.agent().core, null); assert.match(w.agent().note, /[Kk]lokafwijking/);
});
await check('KLOK binnen 60 s vooruit blijft de meting in app en agent geldig', dish(), async w => {
  await w.feed(10, reading('pro', 50, 120, START + 11 * MIN));
  const app = await w.app();
  assert.equal(app.core, 50); assert.equal(w.agent().core, 50);
});
await check('KLOK een startmoment in de toekomst (gesynchroniseerd van een ander apparaat) wordt als klokafwijking gemeld', dish({startedAt: START + 30 * MIN}), async w => {
  await w.feed(10, reading('pro', 50, 120, START + 10 * MIN));
  assert.match((await w.app()).note, /[Kk]lokafwijking/);
});

await browser.close(); server.close();
for (const dir of dirs) fs.rmSync(dir, {recursive: true, force: true});
const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} integratiecontroles geslaagd`);
if (failed) process.exitCode = 1;

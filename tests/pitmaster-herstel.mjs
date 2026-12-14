// Regressietests PITMASTER-01..05 (review 13-12-2026). Alle metingen zijn verzonnen FIXTURES.
//   node tests/pitmaster-herstel.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';
import * as assess from '../agent/pitmaster/assess.mjs';
import {estimate} from '../engine/eta.mjs';

const {activeDishes, reading, serveAt, zonedTime} = assess;
const MIN = 60000, HOUR = 60 * MIN, START = Date.parse('2026-06-13T14:03:00Z');
const iso = t => new Date(t).toISOString();
const C = (value, at, unit = '°C', reported = at) => ({state: String(value), last_changed: iso(at), last_updated: iso(at), last_reported: iso(reported), attributes: unit === null ? {} : {unit_of_measurement: unit}});
const PRO = PROBES.pro + 'interne_temperatuur', PLUS = PROBES.plus + 'interne_temperatuur';
const dish = (extra = {}) => ({id: 1, name: 'Fixture', phase: 'cooking', startedAt: START, core: '65', cook: 120, rest: 10, meater: 'pro', grill: 120, method: 'indirect', ...extra});
const sessionOf = (dishes, extra = {}) => ({version: 1, updatedAt: START, plan: {dateMode: 'manual', date: '2026-06-13', mealTime: '20:00', dishes}, session: {active: true, stage: 'live', created: iso(START - HOUR)}, ...extra});
const dirs = [];
function rig(session, states) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pit-rem-'));
  dirs.push(dir);
  const world = {now: START, session, states};
  const reader = {session: async () => world.session, states: async ids => Object.fromEntries(ids.filter(id => world.states[id]).map(id => [id, world.states[id]]))};
  world.make = () => new PitmasterAgent({reader, stateDir: dir, clock: () => world.now});
  world.agent = world.make();
  world.tick = async () => (await world.agent.tick()).dishes[0];
  return world;
}
const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(['ok', name]); console.log('ok   ', name); }
  catch (error) { results.push(['fail', name]); console.log('FOUT ', name, '—', String(error.message).split('\n')[0]); }
};

await check('PITMASTER-01 meting van vóór de start meldt geen bereikt doel', async () => {
  const w = rig(sessionOf([dish()]), {[PRO]: C(75, START - 3 * MIN)});
  w.now = START + MIN;
  const d = await w.tick();
  assert.equal(d.level, 'no_data'); assert.equal(d.core, null); assert.equal(d.advice, null);
});
await check('PITMASTER-01 herhaald gemelde oude waarde telt niet; een nieuwe meting na de start wel', async () => {
  const w = rig(sessionOf([dish()]), {[PRO]: C(75, START - 3 * MIN, '°C', START + MIN)});
  w.now = START + 2 * MIN;
  assert.equal((await w.tick()).level, 'no_data');
  w.states[PRO] = C(20, START + 3 * MIN); w.now = START + 3 * MIN;
  assert.equal((await w.tick()).core, 20);
});
await check('PITMASTER-01 oude handmatige invoer en ontbrekende starttijd geven niets', async () => {
  const w = rig(sessionOf([dish({meater: '', manual: {points: [{t: START - 30000, core: 80}]}})]), {});
  w.now = START + MIN;
  const d = await w.tick();
  assert.notEqual(d.level, 'reached'); assert.equal(d.readyAt, null);
  assert.deepEqual(activeDishes(sessionOf([dish({startedAt: null})]), START + MIN), []);
});
await check('PITMASTER-02 Fahrenheit wordt omgerekend; zonder of met onbekende eenheid geen waarde', () => {
  const now = START + MIN;
  assert.equal(reading(C(65, START, '°C'), now).core, 65);
  assert.ok(Math.abs(reading(C(100, START, '°F'), now).core - 37.7778) < 0.001);
  assert.equal(Math.round(reading(C(149, START, '°F'), now).core * 10) / 10, 65);
  for (const unit of [null, 'K', '', 'C']) assert.equal(reading(C(65, START, unit), now).core, null, String(unit));
  assert.equal(reading(C('abc', START), now).core, null);
  assert.equal(reading(C(400, START, '°F'), now).core, null, 'buiten bereik na omrekening');
});
await check('PITMASTER-02 eenhedenverwisseling meldt geen bereikt doel en een reeks blijft in °C', async () => {
  const w = rig(sessionOf([dish()]), {[PRO]: C(100, START + MIN, '°F')});
  w.now = START + MIN;
  const d = await w.tick();
  assert.notEqual(d.level, 'reached'); assert.equal(Math.round(d.core), 38);
  w.states[PRO] = C(39, START + 2 * MIN); w.now = START + 2 * MIN;
  await w.tick();
  const [series] = Object.values(w.agent.state.dishes);
  assert.ok(series.points.every(p => p.core > 30 && p.core < 45), JSON.stringify(series.points));
});
await check('PITMASTER-03 lange bereiding blijft gevolgd; verlaten of afgeronde sessies niet', () => {
  const long = dish({cook: 720, core: '93'});
  assert.equal(assess.overdue(sessionOf([long]).plan, long, START + 16 * HOUR), true, 'serveertijd 20:00 is dan ruim 12 uur voorbij');
  const overnight = sessionOf([long]); overnight.plan.date = '2026-06-14';
  assert.equal(assess.overdue(overnight.plan, long, START + 16 * HOUR), false, 'lange bereiding met serveren morgen');
  const forgotten = sessionOf([dish()]); forgotten.plan.dateMode = 'auto';
  assert.equal(assess.overdue(forgotten.plan, dish(), START + 5 * HOUR), false);
  /* Herreview: een overschrijding is een onzekerheid, geen bewijs van stoppen. */
  assert.equal(activeDishes(forgotten, START + 25 * HOUR).length, 1);
  assert.equal(assess.overdue(forgotten.plan, dish(), START + 25 * HOUR), true, 'vergeten sessie');
  assert.equal(activeDishes(sessionOf([dish()], {session: {active: false, stage: 'finished', created: ''}}), START + HOUR).length, 0);
  for (const phase of ['waiting', 'resting', 'done']) assert.equal(activeDishes(sessionOf([dish({phase})]), START + HOUR).length, 0, phase);
});
await check('PITMASTER-03 probe in een ander stuk na afloop of een plotse val: geen koppeling aan de oude bereiding', async () => {
  const w = rig(sessionOf([dish()]), {[PRO]: C(66, START + 90 * MIN)});
  w.now = START + 90 * MIN;
  assert.equal((await w.tick()).level, 'reached');
  w.states[PRO] = C(8, START + 120 * MIN); w.now = START + 120 * MIN;
  const d = await w.tick();
  /* Nachtreview: een daling is geen bewijs dat het gerecht klaar is; het blijft onzeker tot bevestiging. */
  assert.equal(d.level, 'interrupted'); assert.equal(d.core, null); assert.equal(d.advice, null);
  const moved = rig(sessionOf([dish({core: '93'})]), {[PRO]: C(60, START + 30 * MIN)});
  moved.now = START + 30 * MIN; await moved.tick();
  moved.states[PRO] = C(12, START + 70 * MIN); moved.now = START + 70 * MIN;
  const lost = await moved.tick();
  assert.equal(lost.level, 'interrupted'); assert.equal(lost.readyAt, null);
});
await check('PITMASTER-03 een nieuwe sessie met dezelfde probe begint een nieuwe reeks, ook na herstart', async () => {
  const w = rig(sessionOf([dish()]), {[PRO]: C(40, START + MIN)});
  w.now = START + MIN; await w.tick();
  w.agent = w.make();
  w.session = sessionOf([dish()], {session: {active: true, stage: 'live', created: iso(START)}});
  w.states[PRO] = C(41, START + 2 * MIN); w.now = START + 2 * MIN; await w.tick();
  assert.equal(Object.keys(w.agent.state.dishes).length, 2);
});
await check('PITMASTER-04 thermometerwissel: aparte reeksen en zichtbare melding', async () => {
  const w = rig(sessionOf([dish({meater: 'plus', core: '93'})]), {});
  for (let m = 1; m <= 30; m++) { w.now = START + m * MIN; w.states[PLUS] = C(20 + m, w.now); await w.tick(); }
  w.session.plan.dishes[0].meater = 'pro';
  w.now = START + 31 * MIN; w.states[PRO] = C(50, w.now);
  const d = await w.tick();
  assert.equal(d.level, 'collecting'); assert.match(d.note, /gewisseld/i); assert.equal(d.readyAt, null);
  const lengths = () => Object.values(w.agent.state.dishes).map(s => s.points.length).sort((a, b) => a - b);
  assert.deepEqual(lengths(), [1, 30]);
  w.agent = w.make();
  w.session.plan.dishes[0].meater = 'plus';
  w.now = START + 32 * MIN; w.states[PLUS] = C(52, w.now); await w.tick();
  /* Herreview: terugwisselen is een nieuwe koppeling; de oude reeks wordt niet hervat. */
  assert.deepEqual(lengths(), [1, 1, 30]);
});
await check('PITMASTER-04 twee gerechten op één probe en een ontbrekende probe geven geen waarde', async () => {
  const w = rig(sessionOf([dish(), dish({id: 2, name: 'Twee'})]), {[PRO]: C(70, START + MIN)});
  w.now = START + MIN;
  for (const d of (await w.agent.tick()).dishes) { assert.equal(d.core, null); assert.match(d.note, /meer gerechten/); }
  const none = rig(sessionOf([dish({meater: ''})]), {}); none.now = START + MIN;
  assert.equal((await none.tick()).level, 'no_data');
});

/* Pariteit: de invoer zoals de app die aan de rekenmodule geeft, uit de echte app-broncode. */
const html = fs.readFileSync(new URL('../dist/BBQ_bereidingsplanner_MEATER_v4.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const functionSource = name => {
  const start = html.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name + ' niet gevonden in de app');
  return html.slice(start, html.indexOf('\n}', start) + 2);
};
function appEstimate({d, points, now, heldUntil, dishes}) {
  const line = name => html.match(new RegExp(`^(const ${name}=.*|function ${name}\\(.*)$`, 'm'))[0];
  const source = [line('v510CoreAtClean'), functionSource('v510CoreAtParse'), functionSource('v58ParseTemp'), functionSource('v510PhasePlan'), line('v55PhaseTargets'), functionSource('v54Estimate')].join('\n');
  const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  return new Function('window', 'state', 'meaterHistory', 'meaterBridgeSeen', 'meaterData', 'minutes', 'cleanTimestamp', 'probePrediction', 'v45Historical', 'v55CoreSensor', 'v54Weight', 'v56PointOk', 'd', 'now',
    source + '\nreturn v54Estimate(d,now);')({BBQEta: {estimate}}, {dishes}, {pro: points, plus: []}, true, {}, v => Math.min(10000, num(v)), t => Number(t) || null,
    () => null, () => null, () => ({heldUntil}), () => null, () => () => true, d, now);
}
const scenarios = {
  'pulled pork met stall': {d: {core: '93', cook: 600, rest: 60, recipeSteps: [{title: 'Inpakken', coreAt: 68}]}, core: m => m < 150 ? 20 + m * 0.33 : m < 250 ? 69.5 + (m - 150) * 0.01 : 70.5 + (m - 250) * 0.12, until: 320},
  'reverse sear': {d: {core: '54', cook: 60, rest: 10, method: 'combo', cookActive: 50, recipeSteps: [{title: 'Schroeien', coreAt: '47'}]}, core: m => 15 + m * 0.8, until: 30},
  'snel stijgend': {d: {core: '60', cook: 30, rest: 5}, core: m => 20 + m * 2.5, until: 12},
  'met handmatige punten': {d: {core: '75', cook: 90, rest: 10, manual: {points: [{t: START + 20 * MIN, core: 40}]}}, core: m => 20 + m, until: 30},
  'te weinig meetpunten': {d: {core: '75', cook: 90, rest: 10}, core: m => 20 + m, until: 2}
};
for (const [name, s] of Object.entries(scenarios)) await check('PITMASTER-05 zelfde ETA als de app: ' + name, async () => {
  const d = dish({...s.d});
  const w = rig(sessionOf([d]), {});
  const points = [];
  let status, last;
  for (let m = 0; m <= s.until; m += 1) {
    w.now = START + m * MIN;
    last = w.now;
    const core = Math.round(s.core(m) * 10) / 10, ambient = 118 + m % 3;
    w.states[PRO] = C(core, w.now);
    w.states[PROBES.pro + 'omgevingstemperatuur'] = C(ambient, w.now);
    points.push({t: w.now, core, ambient});
    status = await w.tick();
  }
  const app = appEstimate({d, points: points.slice(-480), now: last, heldUntil: last, dishes: [d]});
  console.log('      bron app:', app.source, app.state, '| fasedoelen', JSON.stringify(assess.phaseTargets(d)));
  if (s.until >= 10) assert.equal(app.source, 'curve', 'scenario moet de curve gebruiken');
  if (app.source === 'curve' && app.state !== 'reached') {
    assert.equal(status.cookEnd, Math.round(app.cookEnd), 'kooktijd');
    assert.equal(status.readyAt, Math.round(app.ready), 'klaar');
  } else if (app.state !== 'reached') assert.equal(status.readyAt, null);
});
await check('PITMASTER-05 ontbrekende, verouderde en zomertijdgevallen', () => {
  assert.equal(reading(C(50, START - 6 * MIN), START).core, null);
  assert.equal(serveAt({dateMode: 'manual', date: '2026-03-29', mealTime: '18:00'}, {}, START, 'Europe/Amsterdam'), Date.parse('2026-03-29T16:00:00Z'));
  assert.equal(serveAt({dateMode: 'manual', date: '2026-10-25', mealTime: '18:00'}, {}, START, 'Europe/Amsterdam'), Date.parse('2026-10-25T17:00:00Z'));
  const multi = {dateMode: 'manual', date: '2026-06-13', mealTime: '18:00', v46MultiServe: true, v46Dessert: '21:00'};
  assert.equal(serveAt(multi, {serveSlot: 'dessert'}, START, 'Europe/Amsterdam'), zonedTime('2026-06-13', '21:00'));
});

for (const dir of dirs) fs.rmSync(dir, {recursive: true, force: true});
const failed = results.filter(r => r[0] === 'fail').length;
console.log(`\n${results.length - failed}/${results.length} herstelcontroles geslaagd`);
if (failed) process.exitCode = 1;

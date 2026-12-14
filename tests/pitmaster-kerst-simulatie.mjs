// Simulatie voor de kerstbereidingen. ALLE METINGEN ZIJN VERZONNEN (FICTIEF): handgemaakte meetreeksen, geen echte
// MEATER, geen echte Home Assistant. Dit is een controle van de logica van de Pitmaster Agent en geen bewijs dat de
// agent de schatting in de praktijk goed doet; daarvoor dient docs/pitmaster-kerst-praktijktests.md.
//   node tests/pitmaster-kerst-simulatie.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';

const MIN = 60000, HOUR = 60 * MIN, START = Date.parse('2026-12-25T14:00:00Z');
const iso = t => new Date(t).toISOString();
const S = (value, at, unit = '°C') => ({state: String(value), last_changed: iso(at), last_updated: iso(at), last_reported: iso(at), attributes: {unit_of_measurement: unit}});
const id = (probe, kind) => PROBES[probe] + kind;
const dish = extra => ({phase: 'cooking', startedAt: START, rest: 10, grill: 120, method: 'indirect', ...extra});
/* Fictieve gerechten (serveertijd 19:00 Amsterdam = 18:00 UTC). */
const TOMAHAWK = dish({id: 'tomahawk', name: 'Tomahawk 1,5 kg (reverse sear)', kamado: 'large', meater: 'pro', core: '54', cook: 60, cookActive: 50, method: 'combo', recipeSteps: [{title: 'Schroeien', coreAt: '47'}], rest: 10});
const ZALM = dish({id: 'zalm', name: 'Gerookte zalm', kamado: 'small', meater: 'plus', core: '52', cook: 75, grill: 100, rest: 0});
const RIBS = dish({id: 'ribs', name: 'Short ribs', kamado: 'large', meater: '', core: '93', cook: 360, grill: 120, rest: 30});
const PULLED = dish({id: 'pulled', name: 'Pulled pork', kamado: 'small', meater: '', core: '95', cook: 600, grill: 120, rest: 60});
const session = dishes => ({version: 1, updatedAt: START, plan: {dateMode: 'manual', date: '2026-12-25', mealTime: '19:00', dishes}, session: {active: true, stage: 'live', created: iso(START - HOUR)}});

const dirs = [], results = [];
function rig(dishes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pit-kerst-')); dirs.push(dir);
  const world = {now: START, session: session(dishes), states: {}};
  const reader = {session: async () => world.session, states: async ids => Object.fromEntries(ids.filter(i => world.states[i]).map(i => [i, world.states[i]]))};
  const agent = new PitmasterAgent({reader, stateDir: dir, clock: () => world.now});
  return {world, agent, async at(minute, readings = {}) {
    world.now = START + minute * MIN;
    for (const [probe, [core, ambient, unit]] of Object.entries(readings)) { world.states[id(probe, 'interne_temperatuur')] = S(core, world.now, unit); world.states[id(probe, 'omgevingstemperatuur')] = S(ambient, world.now, unit); }
    return agent.tick();
  }};
}
const find = (status, key) => status.dishes.find(d => d.id === key);
const check = async (name, fn) => { try { await fn(); results.push(true); console.log('ok   ', name); } catch (error) { results.push(false); console.log('FOUT ', name, '—', String(error.message).split('\n')[0]); } };
const sear = m => 15 + m * 0.8, salmon = m => 8 + m * 0.7;

await check('vier gerechten, twee thermometers: alleen de twee met een thermometer krijgen een schatting; de rest blijft zonder advies', async () => {
  const w = rig([TOMAHAWK, ZALM, RIBS, PULLED]);
  let status;
  for (let m = 0; m <= 30; m++) status = await w.at(m, {pro: [Math.round(sear(m) * 10) / 10, 120], plus: [Math.round(salmon(m) * 10) / 10, 100]});
  assert.ok(find(status, 'tomahawk').readyAt !== null, 'tomahawk heeft een schatting');
  assert.ok(find(status, 'zalm').readyAt !== null, 'zalm heeft een schatting');
  for (const key of ['ribs', 'pulled']) { const d = find(status, key); assert.equal(d.level, 'no_data'); assert.equal(d.advice, null); assert.equal(d.readyAt, null); }
  assert.match(status.summary.text, /4 gerechten/); assert.match(status.summary.text, /2 zonder betrouwbare schatting \(geen advies\)/);
  assert.deepEqual(status.summary.unknown.map(u => u.name).sort(), ['Pulled pork', 'Short ribs']);
});

await check('gedeelde serveertijd: zolang niet alle gerechten een schatting hebben, wordt geen gezamenlijk moment beweerd', async () => {
  const w = rig([TOMAHAWK, ZALM, RIBS, PULLED]);
  let status;
  for (let m = 0; m <= 30; m++) status = await w.at(m, {pro: [sear(m), 120], plus: [salmon(m), 100]});
  const [group] = status.summary.shared;
  assert.equal(group.dishes.length, 4); assert.equal(group.allEstimated, false); assert.equal(group.readyAt, null); assert.equal(group.diffMin, null);
});

await check('kamado\'s: de samenvatting telt per grote en kleine kamado', async () => {
  const w = rig([TOMAHAWK, ZALM, RIBS, PULLED]);
  let status;
  for (let m = 0; m <= 30; m++) status = await w.at(m, {pro: [sear(m), 120], plus: [salmon(m), 100]});
  assert.equal(status.summary.kamados.large.dishes, 2); assert.equal(status.summary.kamados.small.dishes, 2);
  assert.equal(status.summary.kamados.large.unknown, 1); assert.equal(status.summary.kamados.small.unknown, 1);
});

await check('verouderde sensordata: een thermometer die stilvalt geeft geen advies meer en telt als onzeker', async () => {
  const w = rig([TOMAHAWK, ZALM]);
  for (let m = 0; m <= 30; m++) await w.at(m, {pro: [sear(m), 120], plus: [salmon(m), 100]});
  const status = await w.at(40, {plus: [salmon(40), 100]});   // de Pro meldt sinds minuut 30 niets meer
  const tomahawk = find(status, 'tomahawk');
  assert.equal(tomahawk.level, 'no_data'); assert.equal(tomahawk.advice, null); assert.match(tomahawk.note, /ouder dan 5 minuten/);
  assert.ok(status.summary.unknown.some(u => u.name.startsWith('Tomahawk')));
  assert.ok(find(status, 'zalm').readyAt !== null, 'de zalm blijft gewoon gevolgd');
});

await check('ontbrekende sensor: een niet bestaande thermometer geeft geen gok', async () => {
  const w = rig([TOMAHAWK]);
  const status = await w.at(10, {});
  assert.equal(find(status, 'tomahawk').level, 'no_data'); assert.equal(find(status, 'tomahawk').readyAt, null);
});

await check('Fahrenheit: dezelfde fictieve reeks in °F geeft dezelfde schatting als in °C', async () => {
  const c = rig([TOMAHAWK]), f = rig([TOMAHAWK]);
  let a, b;
  for (let m = 0; m <= 30; m++) { a = await c.at(m, {pro: [sear(m), 120]}); b = await f.at(m, {pro: [Math.round((sear(m) * 9 / 5 + 32) * 100) / 100, 248, '°F']}); }
  assert.ok(Math.abs(find(a, 'tomahawk').readyAt - find(b, 'tomahawk').readyAt) <= MIN, 'ETA binnen een minuut');
  assert.ok(Math.abs(find(a, 'tomahawk').core - find(b, 'tomahawk').core) < 0.1);
});

await check('te laat: een traag opwarmende tomahawk wordt als te laat gemeld, met het kritieke gerecht benoemd', async () => {
  const slow = {...TOMAHAWK, cook: 60, cookActive: 50};
  const w = rig([slow, dish({...ZALM})]);
  let status;
  for (let m = 0; m <= 40; m++) status = await w.at(m, {pro: [15 + m * 0.15, 120], plus: [salmon(m), 100]});
  const tomahawk = find(status, 'tomahawk');
  assert.equal(tomahawk.level, 'late'); assert.ok(tomahawk.diffMin > 10);
  assert.match(tomahawk.advice, /na de serveertijd/);
  assert.equal(status.summary.critical.name, TOMAHAWK.name); assert.match(status.summary.text, /1 te laat \(kritiek: Tomahawk/);
});

await check('thermometerwissel tijdens de bereiding: de nieuwe reeks begint opnieuw zonder oude metingen over te nemen', async () => {
  const w = rig([TOMAHAWK]);
  for (let m = 0; m <= 20; m++) await w.at(m, {pro: [sear(m), 120]});
  w.world.session = session([{...TOMAHAWK, meater: 'plus'}]);
  const status = await w.at(21, {plus: [30, 120]});
  const d = find(status, 'tomahawk');
  assert.equal(d.readyAt, null, 'geen schatting op één punt na de wissel'); assert.ok(['collecting', 'no_data'].includes(d.level));
});

await check('rusttijd wordt meegenomen: het gereedmoment ligt ná het bereiken van de richtkern', async () => {
  const w = rig([TOMAHAWK]);
  let status;
  for (let m = 0; m <= 30; m++) status = await w.at(m, {pro: [sear(m), 120]});
  const d = find(status, 'tomahawk');
  assert.ok(d.readyAt - d.cookEnd >= 9 * MIN, 'rust van 10 min zit in readyAt');
});

await check('geen onterechte gaarheidsmelding: een kern van 20 °C bij doel 54 °C meldt niets over gaarheid', async () => {
  const w = rig([TOMAHAWK]);
  const status = await w.at(5, {pro: [20, 120]});
  assert.notEqual(find(status, 'tomahawk').level, 'reached');
});

for (const dir of dirs) fs.rmSync(dir, {recursive: true, force: true});
const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} simulatiecontroles geslaagd (alle metingen FICTIEF)`);
if (failed) process.exitCode = 1;

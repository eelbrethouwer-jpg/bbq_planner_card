// Klokafwijking: kleine tolerantie (60 s), daarboven een expliciete melding. Alle metingen zijn verzonnen FIXTURES.
//   node tests/pitmaster-klok.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';
import {CLOCK_TOLERANCE_MS, activeDishes, assessDish, celsius, reading} from '../agent/pitmaster/assess.mjs';

const MIN = 60000, START = Date.parse('2026-06-13T14:00:00Z');
const iso = t => new Date(t).toISOString();
const state = (value, {changed = START, reported = changed, unit = '°C'} = {}) =>
  ({state: String(value), last_changed: iso(changed), last_updated: iso(changed), ...(reported === null ? {} : {last_reported: iso(reported)}), attributes: unit ? {unit_of_measurement: unit} : {}});
const dish = (extra = {}) => ({id: 1, name: 'Fixture', phase: 'cooking', startedAt: START - 10 * MIN, core: '65', cook: 120, rest: 10, meater: 'pro', grill: 120, method: 'indirect', ...extra});
const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(true); console.log('ok   ', name); }
  catch (error) { results.push(false); console.log('FOUT ', name, '—', String(error.message).split('\n')[0]); }
};

await check('tolerantie is 60 s: precies op de grens telt, 1 ms erboven niet', () => {
  assert.equal(CLOCK_TOLERANCE_MS, MIN);
  assert.equal(reading(state(50, {changed: START + MIN}), START).core, 50);
  const beyond = reading(state(50, {changed: START + MIN + 1}), START);
  assert.equal(beyond.core, null); assert.match(beyond.reason, /[Kk]lokafwijking/);
});
await check('de melding noemt hoeveel de klok afwijkt en wat te controleren', () => {
  const r = reading(state(50, {changed: START + 7 * MIN}), START);
  assert.match(r.reason, /ongeveer 7 min/); assert.match(r.reason, /Home Assistant/);
});
await check('last_reported in de toekomst geeft dezelfde melding, ook als last_changed klopt', () => {
  assert.match(reading(state(50, {changed: START, reported: START + 5 * MIN}), START).reason, /[Kk]lokafwijking/);
});
await check('last_changed in de toekomst met een normaal last_reported geeft ook die melding', () => {
  const r = reading(state(50, {changed: START + 5 * MIN, reported: START}), START);
  assert.equal(r.core, null); assert.match(r.reason, /[Kk]lokafwijking/);
});
await check('zonder enig tijdstempel: geen klokmelding maar "zonder geldig tijdstip"', () => {
  const r = reading({state: '50', attributes: {unit_of_measurement: '°C'}}, START);
  assert.equal(r.core, null); assert.match(r.reason, /zonder geldig tijdstip/);
});
await check('versheidsgrens ongewijzigd: 5 min geldig, 5 min + 1 ms verouderd', () => {
  assert.equal(reading(state(50, {changed: START - 5 * MIN}), START).core, 50);
  assert.match(reading(state(50, {changed: START - 5 * MIN - 1}), START).reason, /ouder dan 5 minuten/);
});
await check('°C en °F: normale waarden en grenzen; ontbrekende of onbekende eenheid geeft niets', () => {
  assert.equal(celsius(state(212, {unit: '°F'})).value, 100);
  assert.equal(celsius(state(32, {unit: '°F'})).value, 0);
  assert.equal(reading(state(248, {unit: '°F'}), START).core, 120);
  assert.equal(reading(state(249, {unit: '°F'}), START).core, null);
  assert.equal(reading(state(31, {unit: '°F'}), START).core, null);
  for (const unit of ['', 'K', 'C']) assert.equal(reading(state(50, {unit}), START).core, null, unit);
});
await check('wegvallende sensor: unavailable, unknown, leeg en ontbrekend geven nooit 0', () => {
  for (const value of ['unavailable', 'unknown', '', ' ']) assert.equal(reading(state(value), START).core, null, value);
  assert.equal(reading(undefined, START).core, null);
});
await check('een start in de toekomst blijft zichtbaar met klokmelding in plaats van stil te verdwijnen', () => {
  const d = dish({startedAt: START + 10 * MIN});
  assert.equal(activeDishes({plan: {dishes: [d]}}, START).length, 1);
  const out = assessDish({plan: {dateMode: 'auto', mealTime: '20:00'}, dish: d, points: [], live: {core: 50, at: START, changed: START}, now: START});
  assert.equal(out.level, 'uncertain'); assert.equal(out.core, null); assert.equal(out.advice, null); assert.equal(out.readyAt, null);
  assert.match(out.note, /[Kk]lokafwijking/);
});
await check('een start ver in de toekomst (meer dan 36 uur) blijft genegeerd', () => {
  assert.equal(activeDishes({plan: {dishes: [dish({startedAt: START + 37 * 60 * MIN})]}}, START).length, 0);
});
await check('agent: klokmelding komt in het statusbestand en er wordt geen meetpunt bewaard', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pit-klok-'));
  try {
    const d = dish();
    const agent = new PitmasterAgent({stateDir: dir, clock: () => START, reader: {
      session: async () => ({plan: {dateMode: 'auto', mealTime: '20:00', dishes: [d]}, session: {active: true, created: iso(START - 60 * MIN)}}),
      states: async () => ({[PROBES.pro + 'interne_temperatuur']: state(50, {changed: START + 4 * MIN})})}});
    const status = await agent.tick();
    assert.match(status.dishes[0].note, /[Kk]lokafwijking/);
    const stored = JSON.parse(fs.readFileSync(path.join(dir, 'pitmaster-state.json'), 'utf8'));
    assert.deepEqual(Object.values(stored.dishes).flatMap(e => e.points), []);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} klokcontroles geslaagd`);
if (failed) process.exitCode = 1;

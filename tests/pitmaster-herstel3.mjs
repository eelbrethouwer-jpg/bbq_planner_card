// Na de nachtreview van 14-12-2026 01:00: PITMASTER-01, 03 en 04. Alle metingen zijn verzonnen FIXTURES.
//   node tests/pitmaster-herstel3.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';
import {reading} from '../agent/pitmaster/assess.mjs';

const MIN = 60000, HOUR = 60 * MIN, START = Date.parse('2026-06-13T14:03:00Z');
const iso = t => new Date(t).toISOString();
const C = (value, changed, {updated = changed, reported = updated} = {}) => ({state: String(value), last_changed: iso(changed), last_updated: iso(updated), ...(reported === null ? {} : {last_reported: iso(reported)}), attributes: {unit_of_measurement: '°C'}});
const PRO = PROBES.pro + 'interne_temperatuur', PLUS = PROBES.plus + 'interne_temperatuur';
const dish = (extra = {}) => ({id: 1, name: 'Fixture', phase: 'cooking', startedAt: START, core: '65', cook: 120, rest: 10, meater: 'pro', grill: 120, method: 'indirect', ...extra});
const sessionOf = dishes => ({version: 1, updatedAt: START, plan: {dateMode: 'manual', date: '2026-06-13', mealTime: '20:00', dishes}, session: {active: true, stage: 'live', created: iso(START - HOUR)}});
const dirs = [];
function rig(session) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pit-h3-'));
  dirs.push(dir);
  const world = {now: START, session, states: {}};
  const reader = {session: async () => world.session, states: async ids => Object.fromEntries(ids.filter(id => world.states[id]).map(id => [id, world.states[id]]))};
  world.make = () => new PitmasterAgent({reader, stateDir: dir, clock: () => world.now});
  world.agent = world.make();
  world.tick = async () => (await world.agent.tick()).dishes[0];
  world.at = async (minute, state, id = PRO) => { world.now = START + minute * MIN; if (state !== undefined) world.states[id] = state; return world.tick(); };
  return world;
}
const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(true); console.log('ok   ', name); }
  catch (error) { results.push(false); console.log('FOUT ', name, '—', String(error.message).split('\n')[0]); }
};

await check('PITMASTER-01 zonder last_reported maakt een attribuutwijziging een oude waarde niet vers', () => {
  const state = C(70, START + MIN, {updated: START + 30 * MIN, reported: null});
  const live = reading(state, START + 31 * MIN);
  assert.equal(live.core, null); assert.match(live.reason, /ouder dan 5 minuten/);
  assert.equal(reading(C(70, START + 30 * MIN, {reported: null}), START + 31 * MIN).core, 70);
});
await check('PITMASTER-03 een daling na het bereikte doel is geen bewijs dat het gerecht klaar is', async () => {
  const w = rig(sessionOf([dish()]));
  assert.equal((await w.at(90, C(66, START + 90 * MIN))).level, 'reached');
  // Echte afkoeling terwijl de thermometer nog in het vlees zit.
  const cooled = await w.at(120, C(45, START + 120 * MIN));
  assert.equal(cooled.level, 'interrupted'); assert.equal(cooled.advice, null);
  assert.doesNotMatch(cooled.note, /niet meer aan dit gerecht gekoppeld/); assert.match(cooled.note, /bevestig|controleer/i);
});
await check('PITMASTER-04 na terugwisselen telt alleen een meting van na het koppelen', async () => {
  const w = rig(sessionOf([dish({meater: 'plus', core: '65'})]));
  await w.at(1, C(30, START + MIN), PLUS);
  w.session.plan.dishes[0].meater = 'pro';
  await w.at(2, C(31, START + 2 * MIN));
  // De Plus lag intussen ergens anders en meldt nog vers een hoge waarde van vóór het terugkoppelen.
  w.states[PLUS] = C(80, START + 3 * MIN, {reported: START + 4 * MIN});
  w.session.plan.dishes[0].meater = 'plus';
  const back = await w.at(4);
  assert.notEqual(back.level, 'reached'); assert.equal(back.core, null); assert.match(back.note, /koppel/i);
  w.agent = w.make();
  w.states[PLUS] = C(80, START + 3 * MIN, {reported: START + 5 * MIN});
  assert.equal((await w.at(5)).core, null, 'ook na herstart');
  const fresh = await w.at(6, C(41, START + 6 * MIN), PLUS);
  assert.equal(fresh.core, 41);
  assert.equal(Object.keys(w.agent.state.dishes).length, 3, 'drie koppelingen, drie reeksen');
});

for (const dir of dirs) fs.rmSync(dir, {recursive: true, force: true});
const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} herstelcontroles geslaagd`);
if (failed) process.exitCode = 1;

// Tweede herstelronde PITMASTER-01, 03 en 04 (herreview 13-12-2026). Alle metingen zijn verzonnen FIXTURES.
//   node tests/pitmaster-herstel2.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';
import {activeDishes, assessDish, reading} from '../agent/pitmaster/assess.mjs';

const MIN = 60000, HOUR = 60 * MIN, START = Date.parse('2026-06-13T14:03:00Z');
const iso = t => new Date(t).toISOString();
// changed = waarde veranderd; updated = toestand of attribuut veranderd; reported = opnieuw gemeld.
const C = (value, changed, {updated = changed, reported = updated, unit = '°C'} = {}) => ({state: String(value), last_changed: iso(changed), last_updated: iso(updated), last_reported: iso(reported), attributes: {unit_of_measurement: unit}});
const PRO = PROBES.pro + 'interne_temperatuur', PLUS = PROBES.plus + 'interne_temperatuur';
const dish = (extra = {}) => ({id: 1, name: 'Fixture', phase: 'cooking', startedAt: START, core: '65', cook: 120, rest: 10, meater: 'pro', grill: 120, method: 'indirect', ...extra});
const sessionOf = (dishes, extra = {}) => ({version: 1, updatedAt: START, plan: {dateMode: 'manual', date: '2026-06-13', mealTime: '20:00', dishes}, session: {active: true, stage: 'live', created: iso(START - HOUR)}, ...extra});
const dirs = [];
function rig(session, states = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pit-h2-'));
  dirs.push(dir);
  const world = {now: START, session, states, dir};
  const reader = {session: async () => world.session, states: async ids => Object.fromEntries(ids.filter(id => world.states[id]).map(id => [id, world.states[id]]))};
  world.make = () => new PitmasterAgent({reader, stateDir: dir, clock: () => world.now});
  world.agent = world.make();
  world.tick = async () => (await world.agent.tick()).dishes[0];
  world.at = async (minute, value, id = PRO) => { world.now = START + minute * MIN; world.states[id] = C(value, world.now); return world.tick(); };
  return world;
}
const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(true); console.log('ok   ', name); }
  catch (error) { results.push(false); console.log('FOUT ', name, '—', String(error.message).split('\n')[0]); }
};

await check('PITMASTER-01 alleen een attribuutwijziging na de start meldt geen bereikt doel', async () => {
  const w = rig(sessionOf([dish()]), {[PRO]: C(75, START - 30 * MIN, {updated: START + MIN})});
  w.now = START + 2 * MIN;
  const d = await w.tick();
  assert.equal(d.level, 'no_data'); assert.equal(d.core, null); assert.equal(d.advice, null);
});
await check('PITMASTER-01 de beoordeling zelf weigert een waarde van vóór de start en een niet-lopende bereiding', () => {
  const now = START + 2 * MIN, base = {plan: sessionOf([]).plan, points: [], now};
  const stale = reading(C(75, START - 30 * MIN, {updated: now}), now);
  assert.notEqual(assessDish({...base, dish: dish(), live: stale}).level, 'reached');
  const good = reading(C(75, START + MIN), now);
  assert.equal(assessDish({...base, dish: dish(), live: good}).level, 'reached');
  for (const bad of [dish({phase: 'resting'}), dish({startedAt: null})]) assert.notEqual(assessDish({...base, dish: bad, live: good}).level, 'reached');
});
await check('PITMASTER-03 een als inactief gemarkeerde sessie wordt niet gevolgd, ook met cooking', () => {
  assert.equal(activeDishes(sessionOf([dish()], {session: {active: false, stage: 'live', created: ''}}), START + HOUR).length, 0);
});
await check('PITMASTER-03 veel langer dan gepland is onzeker: zichtbaar, zonder advies', async () => {
  const w = rig(sessionOf([dish({cook: 60})]));
  w.session.plan.date = '2026-06-14';
  const d = await w.at(9 * 60, 70);
  assert.equal(d.level, 'uncertain'); assert.equal(d.advice, null); assert.equal(d.readyAt, null); assert.equal(d.core, 70);
  assert.match(d.note, /controleer/i);
  const slow = rig(sessionOf([dish({cook: 720, core: '93'})])); slow.session.plan.date = '2026-06-14';
  assert.notEqual((await slow.at(16 * 60, 80)).level, 'uncertain', 'low-and-slow binnen de grens');
});
await check('PITMASTER-03 na een temperatuurval herleeft de oude reeks niet vanzelf; opnieuw koppelen begint nieuw', async () => {
  const w = rig(sessionOf([dish({core: '93'})]));
  for (let m = 1; m <= 20; m++) await w.at(m, 40 + m);
  assert.equal((await w.at(21, 12)).level, 'interrupted');
  const back = await w.at(22, 62);
  assert.equal(back.level, 'interrupted'); assert.equal(back.readyAt, null); assert.match(back.note, /bevestig/i);
  w.session.plan.dishes[0].meater = ''; await w.at(23, 62);
  w.session.plan.dishes[0].meater = 'pro';
  const again = await w.at(24, 63);
  assert.equal(again.level, 'collecting');
  assert.equal(Math.max(...Object.values(w.agent.state.dishes).map(s => s.points.length)), 20, 'oude historie apart bewaard');
});
await check('PITMASTER-04 Plus → Pro → Plus: de derde koppeling begint nieuw, ook na een herstart', async () => {
  const w = rig(sessionOf([dish({meater: 'plus', core: '93'})]));
  for (let m = 1; m <= 30; m++) await w.at(m, 20 + m, PLUS);
  w.session.plan.dishes[0].meater = 'pro'; await w.at(31, 50);
  w.agent = w.make();
  w.session.plan.dishes[0].meater = 'plus';
  const third = await w.at(32, 52, PLUS);
  assert.equal(third.level, 'collecting'); assert.match(third.note, /gewisseld/i);
  assert.deepEqual(Object.values(w.agent.state.dishes).map(s => s.points.length).sort((a, b) => a - b), [1, 1, 30]);
});
await check('PITMASTER-04 opslag van versie 0.1.1 wordt zonder verlies overgenomen', async () => {
  const w = rig(sessionOf([dish({core: '93'})]));
  const key = `${w.session.session.created}|1:${START}|${PROBES.pro}`;
  fs.writeFileSync(path.join(w.dir, 'pitmaster-state.json'), JSON.stringify({schema: 1, history: [], current: {[`${w.session.session.created}|1:${START}`]: key}, dishes: {[key]: {points: [{t: START + MIN, core: 30, ambient: null}], first: null, done: false, seenAt: START + MIN}}}));
  w.agent = w.make();
  await w.at(2, 31);
  assert.deepEqual(Object.keys(w.agent.state.dishes), [key]);
  assert.equal(w.agent.state.dishes[key].points.length, 2);
});

for (const dir of dirs) fs.rmSync(dir, {recursive: true, force: true});
const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} herstelcontroles geslaagd`);
if (failed) process.exitCode = 1;

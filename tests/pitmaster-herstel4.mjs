// Herstelronde 7: PITMASTER-06 (agent): bindingsgeneratie in de epoch, snelle wissels tussen polls, ongeldige koppelmomenten.
// Alle metingen zijn verzonnen FIXTURES.   node tests/pitmaster-herstel4.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';

const MIN = 60000, HOUR = 60 * MIN, START = Date.parse('2026-06-13T14:03:00Z');
const iso = t => new Date(t).toISOString();
const S = (value, at, {changed = at, reported = at} = {}) => ({state: String(value), last_changed: iso(changed), last_updated: iso(at), ...(reported === null ? {} : {last_reported: iso(reported)}), attributes: {unit_of_measurement: '°C'}});
const PRO = PROBES.pro + 'interne_temperatuur', PLUS = PROBES.plus + 'interne_temperatuur';
const dish = (extra = {}) => ({id: 1, name: 'Fixture', phase: 'cooking', startedAt: START, core: '65', cook: 120, rest: 10, meater: 'plus', grill: 120, method: 'indirect', meaterSince: START, meaterSinceProbe: 'plus', ...extra});
const sessionOf = dishes => ({version: 1, updatedAt: START, plan: {dateMode: 'manual', date: '2026-06-13', mealTime: '20:00', dishes}, session: {active: true, stage: 'live', created: iso(START - HOUR)}});
const dirs = [];
function rig(d) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pit-h4-')); dirs.push(dir);
  const world = {now: START, session: sessionOf([d]), states: {}};
  const reader = {session: async () => world.session, states: async ids => Object.fromEntries(ids.filter(id => world.states[id]).map(id => [id, world.states[id]]))};
  world.make = () => new PitmasterAgent({reader, stateDir: dir, clock: () => world.now});
  world.agent = world.make();
  world.setDish = x => { world.session = sessionOf([x]); };
  world.at = async (minute, id, state) => { world.now = START + minute * MIN; if (state !== undefined) world.states[id] = state; return (await world.agent.tick()).dishes[0]; };
  return world;
}
const results = [];
const check = async (name, fn) => { try { await fn(); results.push(true); console.log('ok   ', name); } catch (error) { results.push(false); console.log('FOUT ', name, '—', String(error.message).split('\n')[0]); } };

await check('PITMASTER-06 Plus→Pro→Plus tussen twee polls: het nieuwe koppelmoment begint een nieuwe reeks, ook bij dezelfde thermometer', async () => {
  const w = rig(dish());
  for (let m = 1; m <= 10; m++) await w.at(m, PLUS, S(40 + m, START + m * MIN));
  const before = await w.at(10, PLUS);
  assert.equal(before.core, 50); assert.ok(before.readyAt !== null || before.level === 'collecting');
  // Tussen twee polls: Plus→Pro→Plus. De app zet bij elke keuze een nieuw koppelmoment (t=12 min); de Plus meldt nog zijn oude hoge waarde van minuut 10.
  w.setDish(dish({meaterSince: START + 12 * MIN}));
  const after = await w.at(13, PLUS, S(50, START + 13 * MIN, {changed: START + 10 * MIN}));
  assert.equal(after.core, null, 'oude waarde van vóór het nieuwe koppelmoment telt niet'); assert.notEqual(after.level, 'reached');
  const fresh = await w.at(14, PLUS, S(51, START + 14 * MIN));
  assert.equal(fresh.core, 51, 'een nieuwe meting na het koppelen telt'); assert.equal(fresh.readyAt, null, 'geen schatting op één punt: de oude reeks is niet meegenomen');
});

await check('PITMASTER-06 een eerder "onderbroken" of "bereikt" einde verhuist niet mee naar de nieuwe binding', async () => {
  const w = rig(dish({core: '65'}));
  await w.at(1, PLUS, S(30, START + MIN)); await w.at(2, PLUS, S(66, START + 2 * MIN));
  assert.equal((await w.at(3, PLUS)).level, 'reached');
  w.setDish(dish({core: '65', meaterSince: START + 20 * MIN}));       // ontkoppeld en opnieuw gekoppeld
  const next = await w.at(21, PLUS, S(25, START + 21 * MIN));
  assert.equal(next.core, 25); assert.notEqual(next.level, 'reached'); assert.notEqual(next.level, 'interrupted');
});

await check('PITMASTER-06 ongeldig koppelmoment (NaN, negatief, toekomst, tekst) is conservatief: geen oude waarde, geen crash, geen eindeloze nieuwe reeksen', async () => {
  for (const bad of [NaN, -5, 'ooit', START + 99 * HOUR, 0, null]) {
    const w = rig(dish({meaterSince: START}));
    await w.at(1, PLUS, S(40, START + MIN));
    w.setDish(dish({meaterSince: bad, meaterSinceProbe: 'plus'}));
    let status;
    for (let m = 2; m <= 5; m++) status = await w.at(m, PLUS, S(41, START + m * MIN, {changed: START + MIN}));
    assert.equal(status.core, null, String(bad) + ': oude waarde (changed vóór nu) telt niet');
    const keys = Object.keys(w.agent.state.dishes); assert.ok(keys.length <= 3, String(bad) + ': geen reeksenstorm: ' + keys.length);
    assert.notEqual(status.level, 'reached');
  }
});

await check('PITMASTER-06 oudere opslag zonder koppelmoment: alleen vastleggen, geen onnodige nieuwe reeks (migratie)', async () => {
  const w = rig(dish({meaterSince: undefined, meaterSinceProbe: undefined}));
  for (let m = 1; m <= 6; m++) await w.at(m, PLUS, S(40 + m, START + m * MIN));
  const keysBefore = Object.keys(w.agent.state.dishes).length;
  w.setDish(dish({meaterSince: START + 3 * MIN}));               // de app heeft de migratie nu opgeslagen
  const status = await w.at(7, PLUS, S(47, START + 7 * MIN));
  assert.equal(status.core, 47); assert.ok(Object.keys(w.agent.state.dishes).length <= keysBefore + 1);
});

await check('PITMASTER-06 herstart van de agent behoudt de bindingsgeneratie (geen dubbele nieuwe reeks, geen oude waarde)', async () => {
  const w = rig(dish());
  for (let m = 1; m <= 5; m++) await w.at(m, PLUS, S(40 + m, START + m * MIN));
  w.setDish(dish({meaterSince: START + 6 * MIN}));
  await w.at(7, PLUS, S(46, START + 7 * MIN));
  const n = Object.keys(w.agent.state.dishes).length;
  w.agent = w.make();                                              // herstart
  const status = await w.at(8, PLUS, S(47, START + 8 * MIN));
  assert.equal(status.core, 47); assert.equal(Object.keys(w.agent.state.dishes).length, n, 'geen extra reeks na herstart');
});

for (const dir of dirs) fs.rmSync(dir, {recursive: true, force: true});
const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} herstelcontroles geslaagd (FIXTURES)`);
if (failed) process.exitCode = 1;

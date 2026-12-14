// Pitmaster Agent 0.1. Alle metingen hieronder zijn verzonnen FIXTURES, geen echte MEATER-data.
//   node tests/pitmaster-agent.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createReader, SESSION_KEY} from '../agent/pitmaster/ha.mjs';
import {PitmasterAgent, PROBES} from '../agent/pitmaster/agent.mjs';
import {assessDish, reading, serveAt, zonedTime} from '../agent/pitmaster/assess.mjs';

const MIN = 60000, START = Date.parse('2026-06-13T12:00:00Z'); // 14:00 in Amsterdam
const ENTITY = PROBES.pro + 'interne_temperatuur';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitmaster-'));
const dish = {id: 1, name: 'Fixture varkensnek', phase: 'cooking', startedAt: START, core: '92', cook: 240, rest: 30, meater: 'pro', grill: 120, method: 'indirect'};
const session = {version: 1, updatedAt: START, plan: {dateMode: 'manual', date: '2026-06-13', mealTime: '17:00', dishes: [dish]}};
let now = START, core = 20, unavailable = false, offline = false;
const reader = {
  async session() { if (offline) throw Error('Geen verbinding'); return session; },
  async states() { return {[ENTITY]: {state: unavailable ? 'unavailable' : String(core), last_changed: new Date(now).toISOString(), last_updated: new Date(now).toISOString(), attributes: {unit_of_measurement: '°C'}}}; }
};
const make = () => new PitmasterAgent({reader, stateDir: dir, clock: () => now});
let count = 0;
const check = async (name, fn) => { await fn(); count++; console.log('ok', name); };

try {
  await check('tijdzone en serveerslots', () => {
    assert.equal(zonedTime('2026-06-13', '17:00'), Date.parse('2026-06-13T15:00:00Z'));
    assert.equal(zonedTime('2026-12-13', '17:00'), Date.parse('2026-12-13T16:00:00Z'));
    assert.equal(zonedTime('2026-13-01', '17:00'), null);
    assert.equal(serveAt({...session.plan, v46MultiServe: true}, {serveSlot: 'starter'}, now, 'Europe/Amsterdam'), zonedTime('2026-06-13', '17:30'));
    assert.equal(serveAt({dateMode: 'auto', date: '2020-01-01', mealTime: '18:00'}, {}, now, 'Europe/Amsterdam'), zonedTime('2026-06-13', '18:00'));
  });
  await check('onbeschikbaar of oud wordt nooit 0 en geeft geen advies', () => {
    for (const state of [undefined, {state: 'unavailable'}, {state: 'unknown'}, {state: ''}, {state: '55', last_updated: new Date(now - 6 * MIN).toISOString()}]) {
      const live = reading(state, now);
      assert.equal(live.core, null);
      const result = assessDish({plan: session.plan, dish, points: [], live, now});
      assert.equal(result.level, 'no_data');
      assert.equal(result.advice, null);
      assert.equal(result.core, null);
    }
  });

  let agent = make(), status;
  await check('eigen trend voorspelt te laat voor de serveertijd', async () => {
    for (let m = 0; m <= 60; m += 2) {
      now = START + m * MIN; core = Math.round((20 + m * 0.3) * 10) / 10;
      status = await agent.tick();
    }
    const d = status.dishes[0];
    assert.equal(status.status, 'watching');
    assert.equal(d.source, 'curve');
    assert.equal(d.level, 'late');
    assert.ok(d.diffMin > 10 && d.readyAt > d.serveAt);
    assert.match(d.advice, /na de serveertijd/);
  });
  await check('herstart midden in de sessie behoudt de meetpunten', async () => {
    agent = make();
    now += 2 * MIN; core = 38.6;
    const d = (await agent.tick()).dishes[0];
    assert.equal(d.source, 'curve');
    assert.equal(agent.state.dishes[`|1:${START}|${PROBES.pro}`].points.length, 32);
  });
  await check('sensoruitval wist het advies', async () => {
    unavailable = true; now += MIN;
    const d = (await agent.tick()).dishes[0];
    assert.equal(d.level, 'no_data');
    assert.equal(d.advice, null);
    assert.equal(d.readyAt, null);
    unavailable = false;
  });
  await check('richtkern bereikt: nauwkeurigheid vastgelegd, geen gaarheidsoordeel', async () => {
    now += 60 * MIN; core = 92;
    status = await agent.tick();
    assert.equal(status.dishes[0].level, 'reached');
    assert.match(status.dishes[0].advice, /Controleer zelf/);
    assert.equal(status.accuracy.count, 1);
    await agent.tick();
    assert.equal(agent.state.history.length, 1);
  });
  await check('uitval van Home Assistant laat geen oud advies staan', async () => {
    offline = true;
    await assert.rejects(agent.tick(), /Geen verbinding/);
    const saved = JSON.parse(fs.readFileSync(agent.statusFile, 'utf8'));
    assert.equal(saved.status, 'error');
    assert.deepEqual(saved.dishes, []);
    offline = false;
  });
  await check('oude of niet-lopende sessie doet niets', async () => {
    now = START + 48 * 60 * MIN;
    assert.equal((await agent.tick()).status, 'idle');
    assert.deepEqual(agent.state.dishes, {});
  });
  await check('client stuurt alleen leescommando\'s en lekt het token niet', async () => {
    const sent = [];
    class FakeSocket {
      constructor(url) { this.url = url; setImmediate(() => this.reply({type: 'auth_required'})); }
      reply(message) { this.onmessage({data: JSON.stringify(message)}); }
      send(text) {
        const message = JSON.parse(text); sent.push(message);
        setImmediate(() => message.type === 'auth' ? this.reply({type: message.access_token === 'goed' ? 'auth_ok' : 'auth_invalid'})
          : this.reply({type: 'result', id: message.id, success: true, result: message.type === 'get_states' ? [{entity_id: 'sensor.a', state: '1'}, {entity_id: 'sensor.anders', state: '2'}] : {value: session}}));
      }
      close() {}
    }
    const client = createReader({url: 'http://ha.test:8123', token: 'goed', WebSocketImpl: FakeSocket});
    assert.equal((await client.session()).updatedAt, START);
    assert.deepEqual(Object.keys(await client.states(['sensor.a'])), ['sensor.a']);
    assert.deepEqual(sent.filter(m => m.type !== 'auth').map(m => [m.type, m.key]), [['frontend/get_user_data', SESSION_KEY], ['get_states', undefined]]);
    const wrong = createReader({url: 'http://ha.test:8123', token: 'fout-geheim', WebSocketImpl: FakeSocket});
    await assert.rejects(wrong.session(), error => /geweigerd/.test(error.message) && !/geheim/.test(error.message));
    assert.throws(() => createReader({url: 'http://u:p@ha.test', token: 'x'}), /Ongeldige/);
    assert.throws(() => createReader({url: 'http://ha.test', token: ''}), /token/);
  });
  console.log(`\n${count}/${count} Pitmaster-controles geslaagd`);
} finally {
  fs.rmSync(dir, {recursive: true, force: true});
}

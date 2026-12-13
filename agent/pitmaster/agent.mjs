/* Pitmaster Agent (niveau 4): leest de lopende sessie, bewaart eigen meetpunten en schrijft alleen eigen
   bestanden. Meldingen en het wijzigen van recepten of de planning vallen buiten zijn bevoegdheid. */
import fs from 'node:fs';
import path from 'node:path';
import {activeDishes, assessDish, reading} from './assess.mjs';

export const PROBES = {pro: 'sensor.meater_probe_00e865be_', plus: 'sensor.meater_probe_c7dbf045_'};
const MIN = 60000;

export function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', {mode: 0o600});
  /* Windows weigert rename even als een ander proces het doel open heeft. */
  for (let attempt = 1; ; attempt++) {
    try { fs.renameSync(tmp, file); return; }
    catch (error) {
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt >= 8) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * attempt);
    }
  }
}
function load(file) {
  const empty = {schema: 1, dishes: {}, history: []};
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (error) { if (error.code === 'ENOENT') return empty; throw error; }
  try {
    const data = JSON.parse(text);
    if (data.schema !== 1) throw Error('Onbekend opslagschema');
    return data;
  } catch {
    fs.renameSync(file, `${file}.corrupt-${Date.now()}`);
    return empty;
  }
}

export class PitmasterAgent {
  constructor({reader, stateDir, clock = () => Date.now(), probes = PROBES, timeZone = 'Europe/Amsterdam', toleranceMin = 10}) {
    Object.assign(this, {reader, clock, probes, timeZone, toleranceMin});
    this.stateFile = path.join(stateDir, 'pitmaster-state.json');
    this.statusFile = path.join(stateDir, 'pitmaster-status.json');
    this.state = load(this.stateFile);
    this.inflight = null;
  }
  tick() {
    if (!this.inflight) this.inflight = this.#tick().finally(() => { this.inflight = null; });
    return this.inflight;
  }
  async #tick() {
    let session, dishes, states;
    try {
      session = await this.reader.session();
      dishes = activeDishes(session, this.clock());
      const ids = [...new Set(dishes.map(d => this.probes[d.meater]).filter(Boolean))].map(p => p + 'interne_temperatuur');
      states = ids.length ? await this.reader.states(ids) : {};
    } catch (error) {
      /* Bij uitval geen oud advies laten staan. */
      this.#status({status: 'error', error: error.message, dishes: []});
      throw error;
    }
    const now = this.clock();
    const results = dishes.map(dish => this.#dish(session.plan, dish, dishes, states, now));
    for (const [key, entry] of Object.entries(this.state.dishes)) if (now - entry.seenAt > 36 * 60 * MIN) delete this.state.dishes[key];
    writeJson(this.stateFile, this.state);
    return this.#status({status: results.length ? 'watching' : 'idle', sessionUpdatedAt: session?.updatedAt ?? null, dishes: results, accuracy: this.accuracy()});
  }
  #dish(plan, dish, all, states, now) {
    /* Een nieuwe keer op de BBQ is een nieuwe meetreeks. */
    const key = `${dish.id}:${dish.startedAt}`;
    const entry = this.state.dishes[key] ??= {points: [], first: null, done: false, seenAt: now};
    entry.seenAt = now;
    const prefix = this.probes[dish.meater];
    const unique = prefix && all.filter(d => d.meater === dish.meater).length === 1;
    const live = unique ? reading(states[prefix + 'interne_temperatuur'], now) : {core: null, reason: prefix ? 'Thermometer aan meer gerechten gekoppeld' : 'Geen thermometer gekoppeld'};
    if (live.core !== null && live.at >= Number(dish.startedAt) - MIN && live.at > (entry.points.at(-1)?.t ?? 0)) {
      entry.points.push({t: live.at, core: live.core});
      entry.points = entry.points.slice(-2000);
    }
    const result = assessDish({plan, dish, points: unique ? entry.points : [], live, now, timeZone: this.timeZone, toleranceMin: this.toleranceMin});
    /* Nauwkeurigheid: eerste eigen schatting tegenover het moment waarop de richtkern echt bereikt werd. */
    if (result.cookEnd !== null && !entry.first) entry.first = {at: now, cookEnd: result.cookEnd};
    if (result.level === 'reached' && !entry.done) {
      entry.done = true;
      if (entry.first && live.at - entry.first.at >= 15 * MIN) {
        this.state.history.push({dish: result.name, at: live.at, leadMin: Math.round((live.at - entry.first.at) / MIN), errorMin: Math.round((live.at - entry.first.cookEnd) / MIN)});
        this.state.history = this.state.history.slice(-50);
      }
    }
    return result;
  }
  accuracy() {
    const h = this.state.history;
    return h.length ? {count: h.length, meanAbsErrorMin: Math.round(h.reduce((s, x) => s + Math.abs(x.errorMin), 0) / h.length)} : {count: 0, meanAbsErrorMin: null};
  }
  #status(body) {
    const status = {at: new Date(this.clock()).toISOString(), ...body};
    writeJson(this.statusFile, status);
    return status;
  }
}

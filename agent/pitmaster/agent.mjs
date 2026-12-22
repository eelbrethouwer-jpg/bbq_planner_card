/* Pitmaster Agent (niveau 4): leest de lopende sessie, bewaart eigen meetpunten en schrijft alleen eigen
   bestanden. Meldingen en het wijzigen van recepten of de planning vallen buiten zijn bevoegdheid. */
import fs from 'node:fs';
import path from 'node:path';
import {CLOCK_TOLERANCE_MS, activeDishes, assessDish, celsius, reading, summarize} from './assess.mjs';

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
      dishes = activeDishes(session, this.clock(), this.timeZone);
      const ids = [...new Set(dishes.map(d => this.probes[d.meater]).filter(Boolean))].flatMap(p => [p + 'interne_temperatuur', p + 'omgevingstemperatuur']);
      states = ids.length ? await this.reader.states(ids) : {};
    } catch (error) {
      /* Bij uitval geen oud advies laten staan. */
      this.#status({status: 'error', error: error.message, dishes: []});
      throw error;
    }
    const now = this.clock();
    const created = String(session?.session?.created ?? '');
    const results = dishes.map(dish => this.#dish(session.plan, created, dish, dishes, states, now));
    this.state.current ??= {};
    for (const [key, entry] of Object.entries(this.state.dishes)) if (now - entry.seenAt > 36 * 60 * MIN) delete this.state.dishes[key];
    for (const [base, coupling] of Object.entries(this.state.current)) if (!this.state.dishes[coupling.key ?? coupling]) delete this.state.current[base];
    writeJson(this.stateFile, this.state);
    return this.#status({status: results.length ? 'watching' : 'idle', sessionUpdatedAt: session?.updatedAt ?? null, dishes: results, summary: summarize(results, this.timeZone), accuracy: this.accuracy()});
  }
  #dish(plan, created, dish, all, states, now) {
    /* Een meetreeks hoort bij één sessie, één keer op de BBQ en één koppeling van een thermometer. Iedere nieuwe
       koppeling, ook terug naar een eerdere, begint een nieuwe reeks; oude reeksen blijven apart bewaard. */
    const prefix = this.probes[dish.meater] ?? '', base = `${created}|${dish.id}:${dish.startedAt}`;
    let coupling = (this.state.current ??= {})[base];
    /* Opslag van 0.1.1 bewaarde alleen de sleutel. */
    if (typeof coupling === 'string') coupling = {prefix: coupling.slice(base.length + 1), n: 0, key: coupling};
    /* Het koppelmoment uit het sessiedocument (meaterSince) hoort bij de bindingsgeneratie: wijzigt het (ook bij dezelfde thermometer, bijv.
       Plus→Pro→Plus tussen twee polls of ontkoppelen/herkoppelen), dan begint een nieuwe reeks. Ongeldige waarden (NaN, negatief, toekomst)
       tellen als "nu zien we een onbekende binding": conservatief vanaf dit moment. */
    const rawDurable = dish.meaterSinceProbe === dish.meater ? Number(dish.meaterSince) : NaN;
    const durableOk = Number.isFinite(rawDurable) && rawDurable > 0 && rawDurable <= now + CLOCK_TOLERANCE_MS;
    const durableKey = dish.meaterSinceProbe === dish.meater ? String(dish.meaterSince ?? '') : '';
    const changedBinding = coupling && coupling.durableKey !== undefined && coupling.durableKey !== durableKey;
    if (!coupling || coupling.prefix !== prefix || changedBinding) {
      const n = coupling ? coupling.n + 1 : 0;
      /* Na een wissel telt alleen wat na het koppelen is gemeten: de thermometer kan net nog ergens anders in zitten. */
      const since = n ? (durableOk ? Math.max(rawDurable, 0) : now) : 0;
      coupling = {prefix, n, durableKey, key: n ? `${base}|${prefix}|${n}` : `${base}|${prefix}`, ...(n ? {since} : {})};
    } else if (coupling.durableKey === undefined) coupling = {...coupling, durableKey};   /* oudere opslag zonder koppelmoment: alleen vastleggen */
    this.state.current[base] = coupling;
    const key = coupling.key;
    const entry = this.state.dishes[key] ??= {points: [], first: null, done: false, seenAt: now};
    entry.seenAt = now;
    if (coupling.n && !entry.points.length && !entry.ended) entry.switched = true;
    const unique = prefix && all.filter(d => d.meater === dish.meater).length === 1;
    let live = unique ? reading(states[prefix + 'interne_temperatuur'], now) : {core: null, reason: prefix ? 'Thermometer aan meer gerechten gekoppeld' : 'Geen thermometer gekoppeld'};
    /* Geen waarde die al bestond vóór deze keer op de BBQ, ook niet als HA haar opnieuw meldt of bijwerkt. */
    if (live.core !== null && !(live.changed >= Number(dish.startedAt))) live = {core: null, reason: 'Nog geen nieuwe meting sinds de start'};
    /* Het durabele koppelmoment uit het gesynchroniseerde sessiedocument (door de app gezet) geldt ook voor de agent: een herlaad of een
       ander apparaat geeft dezelfde grens. Alleen als het bij deze thermometer hoort. */
    const durable = durableOk ? rawDurable : (dish.meaterSinceProbe === dish.meater && durableKey !== '' ? now : 0);
    const since = Math.max(coupling.since ?? 0, durable);
    if (live.core !== null && since && !(live.changed >= since)) live = {core: null, reason: 'Nog geen nieuwe meting sinds het koppelen'};
    const from = Math.max(Number(dish.startedAt), since);
    const target = Number(dish.core) > 0 ? Number(dish.core) : null;
    /* Eenmaal onderbroken of klaar blijft zo: een stijgende temperatuur bewijst niet dat het dezelfde bereiding is. */
    if (live.core !== null && !entry.ended) {
      const last = entry.points.at(-1);
      /* Een daling na het doel kan uit het vlees halen zijn, maar ook gewoon afkoelen met de thermometer erin. */
      if (last && entry.done && target !== null && live.core < target - 15) entry.ended = 'cooled';
      else if (last && !entry.done && live.core <= last.core - 25) entry.ended = 'interrupted';
      if (!entry.ended) this.#sample(entry, live, states[prefix + 'omgevingstemperatuur'], from, now);
    }
    if (entry.ended) {
      const result = assessDish({plan, dish, points: [], live: {core: null}, now, timeZone: this.timeZone, toleranceMin: this.toleranceMin});
      /* 'finished' is de oude naam in opgeslagen reeksen. */
      const cause = entry.ended === 'interrupted' ? 'Meetreeks onderbroken door een plotse daling' : 'Richtkern was bereikt; daarna daalde de temperatuur';
      Object.assign(result, {level: 'interrupted', readyAt: null, cookEnd: null, diffMin: null, advice: null,
        note: cause + '. Controleer het gerecht. Zit de thermometer er nog in, bevestig dat dan: kies in de app eerst geen MEATER en daarna weer deze'});
      return result;
    }
    const result = assessDish({plan, dish, points: unique ? entry.points : [], live, now, timeZone: this.timeZone, toleranceMin: this.toleranceMin});
    if (entry.switched && result.readyAt === null && result.level !== 'reached') { if (live.core !== null) result.note = 'Thermometer gewisseld; er worden opnieuw meetpunten verzameld'; }
    else entry.switched = false;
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
  /* Meetpunten op het moment dat kern of omgeving veranderde (last_changed), maximaal 480. */
  #sample(entry, live, ambientState, startedAt, now) {
    const changed = Date.parse(ambientState?.last_changed ?? '');
    const usable = Number.isFinite(changed) && changed >= startedAt && changed <= now + CLOCK_TOLERANCE_MS;
    const ambient = usable ? celsius(ambientState).value : null;
    const t = ambient === null ? live.changed : Math.max(live.changed, changed);
    const last = entry.points.at(-1);
    if (last && t < last.t) return;
    if (last && t === last.t) Object.assign(last, {core: live.core, ambient});
    else entry.points.push({t, core: live.core, ambient});
    entry.points = entry.points.slice(-480);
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

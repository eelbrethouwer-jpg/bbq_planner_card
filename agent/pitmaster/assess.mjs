/* Zuivere functies: van sessiedocument en metingen naar een oordeel per gerecht. De schatting komt uit
   engine/eta.mjs (dezelfde rekenkern als de app). Geen voedselveiligheidsoordeel, geen apparaatsturing. */
import {estimate} from '../../engine/eta.mjs';

const MIN = 60000, FRESH_MS = 5 * MIN;
/* Zoveel mag een tijdstempel op de klok van deze computer vooruitlopen. Daarboven is het een klokafwijking en telt de
   waarde niet; dat wordt gemeld in plaats van stil genegeerd. Gelijk aan v56ClockTol in de app. */
export const CLOCK_TOLERANCE_MS = MIN;
export const clockNote = (what, ahead) => `Klokafwijking: ${what} ligt ongeveer ${Math.max(1, Math.round(ahead / MIN))} min in de toekomst. Controleer de tijd van deze computer en van Home Assistant`;
const minutes = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(10000, n) : 0; };

/* Kloktijd in een tijdzone naar epoch; bij de zomertijdsprong schuift een niet-bestaande tijd door. */
export function zonedTime(date, time, timeZone = 'Europe/Amsterdam') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !/^\d{2}:\d{2}$/.test(time ?? '')) return null;
  const [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number);
  if (h > 23 || mi > 59 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const wall = Date.UTC(y, m - 1, d, h, mi);
  const format = new Intl.DateTimeFormat('en-US', {timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'});
  const offset = t => { const p = Object.fromEntries(format.formatToParts(t).map(x => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
  const guess = wall - offset(wall);
  return wall - offset(guess);
}
export const today = (now, timeZone) => new Intl.DateTimeFormat('en-CA', {timeZone}).format(now);

/* Zelfde regels als calc()/v46DishServe in de app. */
export function serveAt(plan, dish, now, timeZone) {
  const date = plan.dateMode === 'auto' ? today(now, timeZone) : plan.date;
  const main = zonedTime(date, plan.mealTime, timeZone);
  if (!plan.v46MultiServe || !['starter', 'dessert'].includes(dish.serveSlot)) return main;
  const slot = dish.serveSlot === 'starter' ? (plan.v46Starter || '17:30') : (plan.v46Dessert || '19:15');
  return zonedTime(date, slot, timeZone) ?? main;
}

/* Onzeker is een bereiding die veel langer duurt dan gepland of waarvan de serveerdag ruim voorbij is. Dat is
   geen bewijs dat ze gestopt is: ze blijft zichtbaar, maar zonder advies. Lange low-and-slow valt erbuiten omdat
   de grens meegroeit met de kooktijd. */
export function overdue(plan, dish, now, timeZone = 'Europe/Amsterdam') {
  const cook = minutes(dish.cook);
  if (now - Number(dish.startedAt) > (cook ? Math.max(2 * cook, cook + 360) : 720) * MIN) return true;
  const serve = plan?.dateMode === 'auto' ? null : serveAt(plan ?? {}, dish, now, timeZone);
  return serve !== null && now - serve > 12 * 60 * MIN && Number(dish.startedAt) < serve;
}

export function activeDishes(session, now, timeZone = 'Europe/Amsterdam') {
  /* De app zegt zelf of de sessie nog loopt. */
  if (session?.session?.stage === 'finished' || session?.session?.active === false) return [];
  const dishes = Array.isArray(session?.plan?.dishes) ? session.plan.dishes : [];
  return dishes.filter(d => d && d.phase === 'cooking' && Number(d.startedAt) > now - 36 * 60 * MIN && Number(d.startedAt) <= now + 36 * 60 * MIN);
}

/* De eenheid komt van de sensor. Alleen °C en °F; al het andere levert geen waarde op. */
export function celsius(state) {
  const text = String(state?.state ?? '').trim(), value = text === '' ? NaN : Number(text);
  if (!Number.isFinite(value)) return {value: null, reason: 'Sensor niet beschikbaar'};
  const unit = state.attributes?.unit_of_measurement;
  if (unit === '°C') return {value};
  if (unit === '°F') return {value: (value - 32) * 5 / 9};
  return {value: null, reason: 'Onbekende temperatuureenheid'};
}

/* Eén meting van een probe. Verouderd, onbeschikbaar of onzin levert geen waarde op (nooit 0).
   at = laatst gemeld (versheid), changed = moment waarop de waarde zelf veranderde (last_changed). last_updated
   telt daarvoor niet: dat verschuift ook als alleen een attribuut wijzigt. Zonder last_changed is changed onbekend. */
export function reading(state, now) {
  if (!state) return {core: null, reason: 'Sensor niet gevonden'};
  const {value: core, reason} = celsius(state);
  if (core === null) return {core: null, reason};
  if (core < 0 || core > 120) return {core: null, reason: 'Meetwaarde buiten bereik'};
  /* Zonder last_reported is alleen last_changed bewijs van een meting: last_updated verschuift ook door een attribuut. */
  const at = Date.parse(state.last_reported || state.last_changed || ''), since = Date.parse(state.last_changed || '');
  const changed = Number.isFinite(since) ? since : null;
  if (!Number.isFinite(at)) return {core: null, reason: 'Sensor zonder geldig tijdstip'};
  const ahead = Math.max(at, changed ?? at) - now;
  if (ahead > CLOCK_TOLERANCE_MS) return {core: null, reason: clockNote('de meting', ahead)};
  if (now - at > FRESH_MS) return {core: null, reason: 'Meting ouder dan 5 minuten', at};
  return {core, at, changed};
}

/* Zelfde fasedoelen als v510PhasePlan in de app (pariteit is getest tegen de app-broncode). */
export function phaseTargets(dish) {
  const goal = Number(dish?.core), target = dish && dish.core !== '' && dish.core != null && Number.isFinite(goal) && goal > 0 ? goal : null;
  if (target === null) return [];
  const clean = raw => {
    if (typeof raw !== 'number' && typeof raw !== 'string') return null;
    const text = String(raw).trim().replace(/[.,]$/, '').replace(',', '.');
    const v = /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
    return Number.isFinite(v) && v >= 0 && v <= 120 ? Math.round(v * 10) / 10 : null;
  };
  const steps = (Array.isArray(dish.recipeSteps) ? dish.recipeSteps : []).map(s => clean(s?.coreAt)).filter(c => c !== null && c < target);
  const out = [...new Set(steps)].sort((a, b) => a - b);
  return out.length || dish.method !== 'combo' ? out : [target - 7];
}

export function assessDish({plan, dish, points, live, now, timeZone = 'Europe/Amsterdam', toleranceMin = 10}) {
  /* Geldigheid voor deze bereiding wordt hier beslist, ongeacht wie aanroept. */
  const started = Number(dish.startedAt);
  const startAhead = started - now;
  if ((dish.phase && dish.phase !== 'cooking') || !(started > 0)) live = {core: null, reason: 'Geen lopende bereiding'};
  else if (live?.core != null && !(live.changed >= started)) live = {core: null, reason: 'Nog geen nieuwe meting sinds de start'};
  const goal = Number(dish.core), target = Number.isFinite(goal) && goal > 0 ? goal : null;
  const timed = ['combo', 'directindirect'].includes(dish.method);
  const active = dish.cookActive != null ? minutes(dish.cookActive) : minutes(dish.cook);
  const transition = dish.cookActive != null ? Math.max(0, minutes(dish.cook) - active) : (timed ? minutes(dish.transitionMins) : 0);
  const serve = serveAt(plan, dish, now, timeZone);
  const est = estimate({points, target, now, rest: minutes(dish.rest), startedAt: Number(dish.startedAt),
    cookMinutes: active, transitionMinutes: transition, heldUntil: live?.core != null ? live.at : null,
    phaseTargets: phaseTargets(dish),
    // Alleen handmetingen van deze keer op de BBQ.
    manual: Array.isArray(dish.manual?.points) ? dish.manual.points.filter(p => Number(p?.t) >= Number(dish.startedAt)) : [],
    grillPlanned: Number(dish.grill) > 0 ? Number(dish.grill) : null, grillNow: dish.manual?.grill ?? null});
  const measured = live?.core != null;
  const out = {id: String(dish.id), name: String(dish.name ?? '').slice(0, 60), kamado: ['large', 'small', 'all'].includes(dish.kamado) ? dish.kamado : null, target, core: measured ? live.core : null,
    serveAt: serve, readyAt: null, cookEnd: null, diffMin: null, source: est.source, level: 'no_data', advice: null};
  if (startAhead > CLOCK_TOLERANCE_MS && (!dish.phase || dish.phase === 'cooking')) {
    Object.assign(out, {core: null, level: 'uncertain', note: clockNote('het startmoment', startAhead)});
    return out;
  }
  if (overdue(plan, dish, now, timeZone)) {
    out.level = 'uncertain';
    out.note = 'Duurt veel langer dan gepland; controleer in de app of deze bereiding nog loopt';
    return out;
  }
  if (measured && target !== null && live.core >= target) {
    out.level = 'reached';
    out.advice = 'Richtkern bereikt volgens de thermometer. Controleer zelf de gaarheid.';
    return out;
  }
  if (!measured) { out.note = live?.reason || 'Geen thermometer gekoppeld'; return out; }
  if (est.source !== 'curve' || !est.ok) { out.level = 'collecting'; out.note = est.reason || 'Nog te weinig meetpunten voor een eigen schatting'; return out; }
  out.cookEnd = Math.round(est.cookEnd);
  out.readyAt = Math.round(est.ready);
  if (serve === null) { out.level = 'no_serve_time'; return out; }
  out.diffMin = Math.round((est.ready - serve) / MIN);
  if (out.diffMin > toleranceMin) { out.level = 'late'; out.advice = `Verwacht ongeveer ${out.diffMin} min na de serveertijd. Kijk of je de planning of de serveertijd wilt aanpassen.`; }
  else if (out.diffMin < -toleranceMin - 20) { out.level = 'early'; out.advice = `Verwacht ongeveer ${-out.diffMin} min voor de serveertijd. Houd rekening met langer warm houden.`; }
  else out.level = 'on_track';
  return out;
}

/* Overzicht over alle lopende gerechten: per serveertijd, per kamado en het kritieke gerecht. Alleen gerechten met een
   bruikbare schatting tellen mee; onzekere gerechten worden benoemd maar nooit "op schema" genoemd. Geen advies over
   voedselveiligheid. */
export function summarize(dishes, timeZone = 'Europe/Amsterdam') {
  const count = level => dishes.filter(d => d.level === level).length;
  const estimated = dishes.filter(d => d.readyAt !== null && d.serveAt !== null);
  const unknown = dishes.filter(d => !['on_track', 'late', 'early', 'reached'].includes(d.level));
  const late = estimated.filter(d => d.diffMin > 0).sort((a, b) => b.diffMin - a.diffMin);
  const clock = t => new Intl.DateTimeFormat('nl-NL', {timeZone, hour: '2-digit', minute: '2-digit'}).format(t);
  /* Gerechten met dezelfde serveertijd horen samen klaar te zijn: het laatste gerecht bepaalt het gezamenlijke moment. */
  const groups = new Map();
  for (const d of dishes) if (d.serveAt !== null) (groups.get(d.serveAt) ?? groups.set(d.serveAt, []).get(d.serveAt)).push(d);
  const shared = [...groups.entries()].filter(([, list]) => list.length > 1).map(([serveAt, list]) => {
    const complete = list.every(d => d.readyAt !== null || d.level === 'reached');
    const last = complete ? Math.max(...list.map(d => d.readyAt ?? serveAt)) : null;
    return {serveAt, dishes: list.map(d => d.name), allEstimated: complete, readyAt: last, diffMin: last === null ? null : Math.round((last - serveAt) / MIN)};
  });
  const kamados = {};
  for (const d of dishes) { const key = d.kamado ?? 'onbekend'; (kamados[key] ??= {dishes: 0, late: 0, unknown: 0}).dishes++; if (d.diffMin > 0) kamados[key].late++; if (unknown.includes(d)) kamados[key].unknown++; }
  const parts = [];
  if (count('on_track') + count('early')) parts.push(`${count('on_track') + count('early')} op schema`);
  if (late.length) parts.push(`${late.filter(d => d.level === 'late').length} te laat (kritiek: ${late[0].name}, ongeveer ${late[0].diffMin} min)`);
  if (count('reached')) parts.push(`${count('reached')} richtkern bereikt`);
  if (unknown.length) parts.push(`${unknown.length} zonder betrouwbare schatting (geen advies)`);
  const text = dishes.length ? `${dishes.length} gerecht${dishes.length > 1 ? 'en' : ''}: ${parts.join(', ') || 'nog geen schatting'}.` : 'Geen lopende bereidingen.';
  return {text, critical: late[0] ? {name: late[0].name, diffMin: late[0].diffMin, readyAt: late[0].readyAt, readyAtLocal: clock(late[0].readyAt)} : null, shared, kamados,
    unknown: unknown.map(d => ({name: d.name, level: d.level}))};
}

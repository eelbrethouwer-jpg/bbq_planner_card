/* Zuivere functies: van sessiedocument en metingen naar een oordeel per gerecht. De schatting komt uit
   engine/eta.mjs (dezelfde rekenkern als de app). Geen voedselveiligheidsoordeel, geen apparaatsturing. */
import {estimate} from '../../engine/eta.mjs';

const MIN = 60000, FRESH_MS = 5 * MIN;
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

export function activeDishes(session, now) {
  const dishes = Array.isArray(session?.plan?.dishes) ? session.plan.dishes : [];
  return dishes.filter(d => d && d.phase === 'cooking' && Number(d.startedAt) > now - 36 * 60 * MIN && Number(d.startedAt) <= now + MIN);
}

/* Eén meting van een probe. Verouderd, onbeschikbaar of onzin levert geen waarde op (nooit 0). */
export function reading(state, now) {
  if (!state) return {core: null, reason: 'Sensor niet gevonden'};
  const text = String(state.state ?? '').trim(), core = text === '' ? NaN : Number(text);
  if (!Number.isFinite(core) || core < 0 || core > 120) return {core: null, reason: 'Sensor niet beschikbaar'};
  const at = Date.parse(state.last_reported || state.last_updated || '');
  if (!Number.isFinite(at) || at > now + MIN) return {core: null, reason: 'Sensor zonder geldig tijdstip'};
  if (now - at > FRESH_MS) return {core: null, reason: 'Meting ouder dan 5 minuten', at};
  return {core, at};
}

export function assessDish({plan, dish, points, live, now, timeZone = 'Europe/Amsterdam', toleranceMin = 10}) {
  const goal = Number(dish.core), target = Number.isFinite(goal) && goal > 0 ? goal : null;
  const timed = ['combo', 'directindirect'].includes(dish.method);
  const active = dish.cookActive != null ? minutes(dish.cookActive) : minutes(dish.cook);
  const transition = dish.cookActive != null ? Math.max(0, minutes(dish.cook) - active) : (timed ? minutes(dish.transitionMins) : 0);
  const serve = serveAt(plan, dish, now, timeZone);
  const est = estimate({points, target, now, rest: minutes(dish.rest), startedAt: Number(dish.startedAt),
    cookMinutes: active, transitionMinutes: transition, heldUntil: live?.core != null ? live.at : null,
    manual: Array.isArray(dish.manual?.points) ? dish.manual.points : [],
    grillPlanned: Number(dish.grill) > 0 ? Number(dish.grill) : null, grillNow: dish.manual?.grill ?? null});
  const measured = live?.core != null;
  const out = {id: String(dish.id), name: String(dish.name ?? '').slice(0, 60), target, core: measured ? live.core : null,
    serveAt: serve, readyAt: null, cookEnd: null, diffMin: null, source: est.source, level: 'no_data', advice: null};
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

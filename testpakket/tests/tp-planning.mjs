/* Testpakket BBQ Planner: planningsrekenwerk met ONAFHANKELIJKE orakels (Playwright-Chromium, nagebootste klok, 390 px).
   Dekt: gezamenlijke serveertijd, meerdere gerechten op meerdere kamado's, rusttijden, vuur aansteken (voorverwarmen), bereiding over middernacht,
   conflicten tussen gerechten op dezelfde kamado, voorbereiding de avond ervoor. Verwachtingen worden in de test berekend met epoch-rekenwerk (Intl),
   niet met functies van de app. FIXTURES ONLY. */
import {loadPlaywright, startServer, openApp, makeCounter, hhmm, amsterdam, MIN} from '../lib/harness.mjs';
import {dish, plan} from '../lib/fixtures.mjs';
const c = makeCounter();
const NOW = amsterdam('2026-11-16', '09:00');
const {chromium} = await loadPlaywright();
const srv = await startServer();
const browser = await chromium.launch({headless: true});
try {
  const s = await openApp({browser, origin: srv.origin, now: NOW});
  const schedule = id => s.page.evaluate(i => { const el = document.getElementById('schedule-' + i); const t = [...el.querySelectorAll('.time')]; return {start: t[0]?.childNodes[0]?.textContent.trim(), hint: t[0]?.querySelector('span')?.textContent.trim() || '', cookEnd: t[1]?.textContent.trim()}; }, id);
  const alertsText = () => s.page.evaluate(() => [...document.querySelectorAll('#alerts > *')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  const conflicts = async () => (await alertsText()).filter(t => /kamado tussen/.test(t));

  // ---- 1. Gezamenlijke serveertijd, rusttijden, twee kamado's, voorverwarmen ----
  {
    const serve = amsterdam('2026-11-16', '19:00');
    const ds = [
      dish({id: 'a', name: 'TEST ribeye', kamado: 'large', method: 'indirect', grill: 120, cook: 55, rest: 8}),
      dish({id: 'b', name: 'TEST kip', kamado: 'small', method: 'indirect', grill: 180, cook: 70, rest: 10, category: 'gevogelte'}),
      dish({id: 'c', name: 'TEST zalm', kamado: 'small', method: 'indirect', grill: 160, cook: 25, rest: 0, category: 'vis'}),
      dish({id: 'd', name: 'TEST krieltjes', kamado: 'large', method: 'indirect', grill: 120, cook: 60, rest: 0, category: 'groenten'}),
    ];
    await s.setPlan(plan({mealTime: '19:00', dishes: ds}));
    for (const d of ds) {
      const want = {start: hhmm(serve - (d.cook + d.rest) * MIN), cookEnd: hhmm(serve - d.rest * MIN)};
      const got = await schedule(d.id);
      c.eq({start: got.start, cookEnd: got.cookEnd}, want, `${d.name}: start en einde bereiding = serveertijd - bereiding - rust`);
      c.eq(got.hint, '', `${d.name}: geen dagaanduiding op dezelfde dag`);
    }
    c.eq(await conflicts(), [], 'geen conflicten bij vergelijkbare temperaturen en dezelfde methode (grote 120/120, kleine 180/160)');
    const fires = await s.text('#fire-times');
    const large = hhmm(Math.min(...ds.filter(d => d.kamado === 'large').map(d => serve - (d.cook + d.rest) * MIN)) - 30 * MIN);
    const small = hhmm(Math.min(...ds.filter(d => d.kamado === 'small').map(d => serve - (d.cook + d.rest) * MIN)) - 25 * MIN);
    c.ok(fires.includes(large), `grote kamado aansteken om ${large} (eerste start - 30 min voorverwarmen): ${fires}`);
    c.ok(fires.includes(small), `kleine kamado aansteken om ${small} (eerste start - 25 min voorverwarmen): ${fires}`);
  }

  // ---- 2. Bereiding over middernacht ----
  {
    const serve = amsterdam('2026-11-17', '01:00');
    const ds = [
      dish({id: 'pp', name: 'TEST pulled pork', kamado: 'large', cook: 600, rest: 60, grill: 110, category: 'varken'}),
      dish({id: 'br', name: 'TEST brisket-stuk', kamado: 'small', cook: 240, rest: 0, grill: 110, category: 'rund'}),
    ];
    await s.setPlan(plan({date: '2026-11-17', mealTime: '01:00', dishes: ds}));
    for (const d of ds) {
      const st = serve - (d.cook + d.rest) * MIN, got = await schedule(d.id);
      c.eq(got.start, hhmm(st), `${d.name}: starttijd over middernacht`);
      c.eq(got.cookEnd, hhmm(serve - d.rest * MIN), `${d.name}: einde bereiding`);
      const dayBefore = new Intl.DateTimeFormat('nl-NL', {timeZone: 'Europe/Amsterdam', day: 'numeric'}).format(new Date(st)) !== new Intl.DateTimeFormat('nl-NL', {timeZone: 'Europe/Amsterdam', day: 'numeric'}).format(new Date(serve));
      c.eq(got.hint !== '', dayBefore, `${d.name}: dagaanduiding aanwezig precies als de start op een andere kalenderdag valt (${got.hint})`);
    }
  }

  // ---- 3. Conflicten op dezelfde kamado (orakel: eigen interval- en temperatuurregel) ----
  {
    const serve = amsterdam('2026-11-16', '19:00');
    const cases = [
      {id: 'direct/indirect overlap', a: {method: 'direct', grill: 230, cook: 30}, b: {method: 'indirect', grill: 230, cook: 60}, kam: ['large', 'large'], conflict: true},
      {id: 'temperatuurverschil 40', a: {method: 'indirect', grill: 120, cook: 60}, b: {method: 'indirect', grill: 160, cook: 60}, kam: ['large', 'large'], conflict: true},
      {id: 'temperatuurverschil 20', a: {method: 'indirect', grill: 120, cook: 60}, b: {method: 'indirect', grill: 140, cook: 60}, kam: ['large', 'large'], conflict: false},
      {id: 'zelfde tijd, andere kamado', a: {method: 'direct', grill: 230, cook: 30}, b: {method: 'indirect', grill: 120, cook: 60}, kam: ['large', 'small'], conflict: false},
    ];
    for (const k of cases) {
      const ds = [dish({id: 'x', name: 'TEST A', kamado: k.kam[0], rest: 0, ...k.a}), dish({id: 'y', name: 'TEST B', kamado: k.kam[1], rest: 0, ...k.b})];
      await s.setPlan(plan({mealTime: '19:00', dishes: ds}));
      const iv = ds.map(d => [serve - d.cook * MIN, serve]);
      const overlap = iv[0][0] < iv[1][1] && iv[1][0] < iv[0][1] && k.kam[0] === k.kam[1];
      c.eq(overlap && k.conflict, k.conflict, `${k.id}: fixture overlapt zoals bedoeld`);
      c.eq((await conflicts()).length > 0, k.conflict, `${k.id}: conflictmelding ${k.conflict ? 'aanwezig' : 'afwezig'}`);
    }
    // Niet-overlappend: A eindigt voor B begint (vaste starttijden), geen conflict.
    const ds = [dish({id: 'x', name: 'TEST A', kamado: 'large', method: 'direct', grill: 230, cook: 30, mode: 'manual', fixedStart: '16:00'}), dish({id: 'y', name: 'TEST B', kamado: 'large', method: 'indirect', grill: 120, cook: 60, mode: 'manual', fixedStart: '17:00'})];
    await s.setPlan(plan({mealTime: '19:00', dishes: ds}));
    c.eq(await conflicts(), [], 'A 16:00-16:30 en B 17:00-18:00 overlappen niet: geen conflict');
  }

  // ---- 4. Voorbereiding de avond ervoor ----
  {
    const prep = [{id: 'marineren', title: 'TEST marineren', daysBefore: 1, time: '19:00', duration: 30, notes: ''}];
    const ds = [dish({id: 'm', name: 'TEST spareribs', cook: 180, rest: 10, prepTasks: prep})];
    const due = amsterdam('2026-11-15', '19:00');
    for (const [label, nowMs, done, want] of [['voor het geplande moment', due - 60 * MIN, false, false], ['na het geplande moment, niet afgevinkt', due + 60 * MIN, false, true], ['na het geplande moment, afgevinkt', due + 60 * MIN, true, false]]) {
      const t = await openApp({browser, origin: srv.origin, now: nowMs, storage: {[ 'kamado-bereidingsplanner-v1']: plan({dishes: ds, v46Done: done ? {'2026-11-16|m:prep:marineren': true} : {}})}});
      const alerts = (await t.page.evaluate(() => [...document.querySelectorAll('#alerts > *')].map(e => e.textContent.replace(/\s+/g, ' ')))).filter(x => /Voorbereiding niet afgevinkt/.test(x));
      c.eq(alerts.length === 1 && /TEST marineren/.test(alerts[0]) && /15 november/.test(alerts[0]), want, `voorbereiding ${label}: melding ${want ? 'met titel en zondag 15 november' : 'afwezig'} (${alerts[0] ?? '-'})`);
      await t.context.close();
    }
  }
  c.ok(s.errors.length === 0, 'geen scriptfouten: ' + s.errors.join(' | '));
  await s.context.close();
} finally { await browser.close(); await srv.close(); }
c.done('tp-planning');

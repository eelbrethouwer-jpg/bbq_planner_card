/* Testpakket BBQ Planner: gesimuleerde MEATER-temperaturen en wegvallende verbinding (Playwright-Chromium, nagebootste klok).
   FIXTURES ONLY: de planner draait in een iframe op een testhost die de Home Assistant-kaart nabootst (zelfde origin) en berichten
   'bbq-ha-sensors-v1' stuurt. Geen echte Home Assistant, MEATER of iPhone. Alleen verse, echte sensordata zijn LIVE: dit bewijst dat
   (1) vers = LIVE, (2) oplopende metingen worden gevolgd, (3) een onveranderde waarde niet LIVE heet, (4) 'unavailable' = geen waarde en geen verzonnen cijfer,
   (5) herstel na uitval, (6) een bericht van de pagina zelf of zonder ouder-kaart wordt genegeerd, (7) niets van de telemetrie wordt opgeslagen. */
import {loadPlaywright, startServer, makeCounter, KEY, MIN, amsterdam} from '../lib/harness.mjs';
const c = makeCounter();
const NOW = amsterdam('2026-11-16', '16:00');
const {chromium} = await loadPlaywright();
const srv = await startServer();
const browser = await chromium.launch({headless: true});
try {
  const context = await browser.newContext({viewport: {width: 390, height: 900}, isMobile: true, hasTouch: true, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL', serviceWorkers: 'block'});
  await context.clock.install({time: new Date(NOW)});
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(srv.origin + '/testpakket/fixtures/ha-host.html', {waitUntil: 'load'});
  const f = page.frames().find(x => x !== page.mainFrame());
  await f.locator('#v5-root').waitFor(); await page.waitForTimeout(200);
  const act = async a => { await f.locator('#v5-root [data-v5-act="' + a + '"]').first().click(); await page.waitForTimeout(150); if (a === 'new') { const x = f.locator('#v5-root [data-v5-act="new-confirm"]'); if (await x.count()) { await x.first().click(); await page.waitForTimeout(150); } } };
  await act('new');
  await f.locator('[data-v5-recipe="Ribeye 500 g"]').click(); await page.waitForTimeout(100);
  await act('setup');
  await f.locator('select[data-v5-meater]').selectOption('pro'); await page.waitForTimeout(150);
  await act('prep'); await act('live');
  const slot = () => f.locator('[data-v5-dishcard] [data-v5-slot="core"]').first().innerText().then(t => t.replace(/\s+/g, ' ').trim());
  const stored = () => f.evaluate(k => localStorage.getItem(k), KEY);
  const send = async (probes, from = 'parent') => {
    if (from === 'parent') await page.evaluate(p => document.getElementById('app').contentWindow.postMessage({__bbq: 'bbq-ha-sensors-v1', probes: p}, location.origin), probes);
    else await f.evaluate(p => window.postMessage({__bbq: 'bbq-ha-sensors-v1', probes: p}, location.origin), probes); // door de pagina zelf: moet genegeerd worden
    await page.waitForTimeout(150);
  };
  let vnow = NOW; // virtuele tijd van de nagebootste klok (Date.now() in Node is de echte tijd)
  const ff = async ms => { await context.clock.fastForward(ms); vnow += ms; await page.waitForTimeout(200); };
  const stamp = ago => new Date(vnow - ago * 1000).toISOString();
  const reading = (core, ago = 2, st = String(core)) => ({pro: {internal: {state: st, last_updated: stamp(ago)}, ambient: {state: '120.4', last_updated: stamp(ago)}}});
  const base = await stored();

  c.ok(!/LIVE/.test(await slot()), 'vóór de eerste meting: niet LIVE (geen nepdata)');
  await send(reading(54.2, 2), 'self');
  c.ok(!/LIVE|54,2/.test(await slot()), 'bericht van de pagina zelf (niet van de ouder-kaart) wordt genegeerd');
  await send(reading(40.0));
  c.ok(/40,0 °C/.test(await slot()) && /LIVE/.test(await slot()), 'verse meting 40 °C is LIVE: ' + await slot());
  for (const v of [43.5, 47.1, 50.8]) { await ff(60000); await send(reading(v)); c.ok(new RegExp(String(v).replace('.', ',') + ' °C').test(await slot()) && /LIVE/.test(await slot()), `oplopende meting ${v} °C gevolgd`); }
  await ff(70000);
  c.ok(/Vertraagd/.test(await slot()) && !/● LIVE/.test(await slot()), 'na 70 s zonder nieuwe update: "Vertraagd", niet LIVE');
  await ff(5 * MIN);
  c.ok(!/● LIVE/.test(await slot()), 'na 5 min zonder verandering: nooit LIVE');
  await send(reading('', 1, 'unavailable'));
  c.ok(!/50,8/.test(await slot()) && /niet beschikbaar/i.test(await slot()), 'wegvallende verbinding (unavailable): geen waarde, melding "niet beschikbaar": ' + await slot());
  await send(reading('', 1, 'unknown'));
  c.ok(!/\d+,\d °C\s*→/.test((await slot()).replace(/→ \d+ °C/, '')) || /niet beschikbaar/i.test(await slot()), 'status unknown: geen verzonnen waarde');
  await send(reading(51.3, 1));
  c.ok(/51,3 °C/.test(await slot()) && /LIVE/.test(await slot()), 'herstel na uitval: nieuwe verse meting is weer LIVE');
  c.eq(await stored(), base, 'telemetrie wordt nergens in de planning-opslag bewaard (byte-gelijk)');
  c.ok(errors.length === 0, 'geen scriptfouten: ' + errors.join(' | '));
  await context.close();
} finally { await browser.close(); await srv.close(); }
c.done('tp-meater');

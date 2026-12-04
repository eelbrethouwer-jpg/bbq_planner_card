/* Gedeelde testhulp voor testpakket/tests/*. Geen netwerk (alleen 127.0.0.1), geen productiegegevens.
   - startServer(): statische server op een vrije poort voor de repo-root.
   - openApp(): Playwright-Chromium met een NAGEBOOTSTE klok (de tijd loopt alleen als de test hem laat lopen), Europe/Amsterdam.
   - Rekenhulp voor ORAKELS: tijden worden hier onafhankelijk van de app berekend (epoch-rekenwerk in milliseconden). */
import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';

export const ROOT = process.cwd();
export const APP = '/dist/BBQ_bereidingsplanner_MEATER_v4.html';
export const KEY = 'kamado-bereidingsplanner-v1';
export const MIN = 60000, HOUR = 3600000;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};

export async function loadPlaywright() {
  const req = createRequire(path.join(ROOT, 'package.json'));
  const tries = [() => req('playwright'), () => req('playwright-core'), () => createRequire('/opt/node22/lib/node_modules/')('playwright')];
  for (const t of tries) { try { return t(); } catch { /* volgende */ } }
  throw new Error('playwright niet gevonden (lokaal of globaal)');
}
export async function startServer() {
  const server = http.createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    const file = path.resolve(ROOT, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
    try { const data = await readFile(file); res.writeHead(200, {'content-type': types[path.extname(file)] || 'application/octet-stream'}); res.end(data); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return {server, origin: 'http://127.0.0.1:' + server.address().port, close: () => new Promise(r => server.close(r))};
}
export function makeCounter() {
  const c = {passed: 0, failed: 0, failures: []};
  c.ok = (cond, msg) => { if (cond) c.passed++; else { c.failed++; c.failures.push(msg); console.error('MISLUKT: ' + msg); } };
  c.eq = (got, want, msg) => c.ok(JSON.stringify(got) === JSON.stringify(want), msg + ' (kreeg ' + JSON.stringify(got) + ', verwacht ' + JSON.stringify(want) + ')');
  c.done = (title) => { console.log(`${c.passed} geslaagd, ${c.failed} mislukt — ${title}`); process.exit(c.failed ? 1 : 0); };
  return c;
}
/** Lokale kloktijd in Europe/Amsterdam als "HH:MM", onafhankelijk van de app (Intl, geen app-code). */
export const hhmm = (ms) => new Intl.DateTimeFormat('nl-NL', {timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date(ms));
/** Epoch (ms) van "YYYY-MM-DD HH:MM" in Europe/Amsterdam (zomer-/wintertijd netjes via twee iteraties). */
export function amsterdam(datum, tijd) {
  const [y, mo, d] = datum.split('-').map(Number), [h, mi] = tijd.split(':').map(Number);
  let guess = Date.UTC(y, mo - 1, d, h, mi);
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Amsterdam', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(new Date(guess)).map(p => [p.type, p.value]));
    const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    guess += Date.UTC(y, mo - 1, d, h, mi) - shown;
  }
  return guess;
}
export async function openApp({browser, origin, now, width = 390, height = 844, storage = null, mobile = true, extraContext = {}}) {
  const context = await browser.newContext({viewport: {width, height}, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 2, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL', serviceWorkers: 'block', ...extraContext});
  // Klok volledig bevriezen: Playwright laat de tijd na install() gewoon doorlopen; pauseAt() stopt dat, zodat tijdstippen exact zijn.
  await context.clock.install({time: new Date(now - 60000)});
  if (storage) await context.addInitScript(([s, flag]) => { if (!sessionStorage.getItem(flag)) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); sessionStorage.setItem(flag, '1'); } }, [storage, '__tp_seeded']);
  const page = await context.newPage(), errors = [], dialogs = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
  const load = async () => { await page.goto(origin + APP, {waitUntil: 'load'}); await page.locator('#v5-root').waitFor({state: 'attached'}); await page.waitForTimeout(150); };
  await load();
  await context.clock.pauseAt(new Date(now));
  await page.waitForTimeout(50);
  const s = {context, page, errors, dialogs, load};
  s.act = async a => { await page.locator('#v5-root [data-v5-act="' + a + '"]').first().click(); await page.waitForTimeout(150); if (a === 'new') { const c = page.locator('#v5-root [data-v5-act="new-confirm"]'); if (await c.count()) { await c.first().click(); await page.waitForTimeout(150); } } };
  s.nav = async a => { await page.locator('#v5-nav [data-v5-act="' + a + '"]').click(); await page.waitForTimeout(150); };
  s.add = async name => { await page.locator('[data-v5-recipe="' + name + '"]').click(); await page.waitForTimeout(100); };
  s.advance = async ms => { await page.clock.fastForward(ms); await page.waitForTimeout(200); };
  s.plan = async () => JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY));
  s.setPlan = async p => { await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(p)]); await load(); };
  s.raw = key => page.evaluate(k => localStorage.getItem(k), key);
  s.text = sel => page.locator(sel).first().innerText().then(t => t.replace(/\s+/g, ' ').trim());
  s.screen = () => page.evaluate(() => document.querySelector('#v5-root').dataset.screen);
  return s;
}

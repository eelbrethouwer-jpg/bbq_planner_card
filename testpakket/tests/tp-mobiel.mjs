/* Testpakket BBQ Planner: mobiele navigatie en lay-out (Playwright-Chromium) op iPhone-formaat (390x844), smalle telefoon (320x640),
   Android-tablet liggend (1280x800) en desktop (1440x900). Controleert per formaat: geen horizontale scroll, één zichtbare onderbalk onderaan het
   scherm, alle vier de tabs bereikbaar, de laatste inhoud wordt niet door de onderbalk afgedekt, de gegevens blijven na herladen, bevestigingspanelen
   blijven binnen het scherm, geen scriptfouten of window.alert/confirm. Screenshots: SCREENSHOTS_DIR (standaard testpakket/uitvoer/screenshots).
   NIET gedekt (zie README): echte iPhone, WebKit, echte safe-area-insets (zie bestaande tests/v520-mobile-ux.mjs voor geëmuleerde insets), offline met service worker. */
import {mkdirSync} from 'node:fs';
import {loadPlaywright, startServer, openApp, makeCounter, amsterdam} from '../lib/harness.mjs';
import {dish, plan} from '../lib/fixtures.mjs';
const c = makeCounter();
const NOW = amsterdam('2026-11-16', '16:30');
const SHOTS = process.env.SCREENSHOTS_DIR || new URL('../uitvoer/screenshots/', import.meta.url).pathname;
mkdirSync(SHOTS, {recursive: true});
const {chromium} = await loadPlaywright();
const srv = await startServer();
const browser = await chromium.launch({headless: true});
const formaten = [['iphone-390x844', 390, 844, true], ['telefoon-320x640', 320, 640, true], ['tablet-1280x800', 1280, 800, true], ['desktop-1440x900', 1440, 900, false]];
const ds = [dish({id: 'm1', name: 'TEST Ribeye', cook: 55, rest: 8, grill: 120}), dish({id: 'm2', name: 'TEST Kip', kamado: 'small', cook: 70, rest: 10, grill: 180, category: 'gevogelte'}), dish({id: 'm3', name: 'TEST Zalm', kamado: 'small', cook: 25, grill: 160, category: 'vis'})];
const stored = {'kamado-bereidingsplanner-v1': plan({date: '2026-11-16', mealTime: '19:00', dishes: ds}), 'bbq-v5-session-v1': {version: 1, active: true, stage: 'live', created: '2026-11-16T15:00:00.000Z', view: {screen: 'live', legacyTab: '', legacyReturn: '', scroll: 0, at: NOW - 60000}}};
try {
  for (const [naam, w, h, mobile] of formaten) {
    const s = await openApp({browser, origin: srv.origin, now: NOW, width: w, height: h, mobile, storage: stored});
    const {page} = s;
    const geen = async (label) => {
      const m = await page.evaluate(() => ({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth}));
      c.ok(m.sw <= m.cw + 1, `${naam} ${label}: geen horizontale scroll (${m.sw} <= ${m.cw})`);
    };
    c.eq(await s.screen(), 'live', `${naam}: actieve sessie opent op Live`);
    const navs = await page.locator('#v5-nav:visible').count();
    c.eq(navs, 1, `${naam}: precies één zichtbare onderbalk`);
    const nb = await page.locator('#v5-nav').boundingBox();
    c.ok(nb && Math.abs(nb.y + nb.height - h) <= 1 && nb.width <= w + 1, `${naam}: onderbalk zit onderaan het scherm (${JSON.stringify(nb)})`);
    for (const tab of ['home', 'recipes', 'live', 'more']) {
      await s.nav(tab);
      await geen('tab ' + tab);
      // scroll naar beneden: het laatste zichtbare bedienelement ligt niet onder de onderbalk
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(150);
      const overlap = await page.evaluate(() => {
        const nav = document.getElementById('v5-nav').getBoundingClientRect();
        const root = document.querySelector('body.v5-legacy') ? document.body : document.getElementById('v5-root');
        const els = [...root.querySelectorAll('button, a, input, select, textarea, summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('#v5-nav') && !e.closest('[hidden]'); });
        const last = els.map(e => e.getBoundingClientRect()).filter(r => r.top < innerHeight).sort((a, b) => b.bottom - a.bottom)[0];
        return last ? {bottom: Math.round(last.bottom), navTop: Math.round(nav.top)} : null;
      });
      c.ok(!overlap || overlap.bottom <= overlap.navTop + 1, `${naam} tab ${tab}: onderste bedienelement (${overlap?.bottom}) niet onder de onderbalk (${overlap?.navTop})`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({path: `${SHOTS}/mobiel-${naam}-${tab}.png`});
    }
    // gegevens blijven na herladen
    const voor = JSON.stringify((await s.plan()).dishes.map(d => [d.id, d.name, d.cook, d.rest, d.kamado]));
    await s.load();
    c.eq(JSON.stringify((await s.plan()).dishes.map(d => [d.id, d.name, d.cook, d.rest, d.kamado])), voor, `${naam}: planning na herladen ongewijzigd`);
    // bevestigingspaneel blijft binnen het scherm
    await s.nav('live');
    await s.act('finish');
    const panel = await page.locator('[data-v5-finish-confirm]').boundingBox();
    c.ok(panel && panel.x >= -1 && panel.x + panel.width <= w + 1, `${naam}: afrondpaneel binnen de breedte`);
    await page.screenshot({path: `${SHOTS}/mobiel-${naam}-afrondpaneel.png`});
    await s.act('finish-cancel');
    c.eq(s.dialogs, [], `${naam}: geen window.alert/confirm/prompt`);
    c.ok(s.errors.length === 0, `${naam}: geen scriptfouten ${s.errors.join(' | ')}`);
    await s.context.close();
  }
} finally { await browser.close(); await srv.close(); }
c.done('tp-mobiel');

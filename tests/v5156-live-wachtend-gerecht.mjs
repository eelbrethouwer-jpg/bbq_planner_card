/* v5.15.x "Live: een wachtend gerecht dat te laat is toont de verwachte tijd" (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: de ingebouwde voorbeeldrecepten met een nagebootste browserklok (Europe/Amsterdam; de tijd loopt alleen als de test hem laat lopen).
   Geen Home Assistant, MEATER of echte iPhone. Bewijst: op de gerechtkaart van een gerecht dat nog niet gestart is, maar waarvan de geplande
   starttijd al voorbij is, staat niet langer de oude planning ("Op tafel rond 18:30") maar de verwachte tijd als je nu begint
   (zelfde regel als de tijdlijn), met "N min later"; vóór de geplande start en na het starten verandert de kaart niet;
   de opslag blijft byte-gelijk. BBQ_ENGINES=chromium beperkt de engines. */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url||'/','http://localhost').pathname);
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const KEY='kamado-bereidingsplanner-v1';
const MIN=60000,HOUR=3600000;
const T_1500='2026-11-16T14:00:00Z'; // maandag 15:00 (Amsterdam); serveren 18:30; Kippenpoten gepland 17:35
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

try{
 for(const [engineName,engine] of [['chromium',chromium],['webkit',webkit]].filter(([n])=>(process.env.BBQ_ENGINES||'chromium,webkit').split(',').includes(n))){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
   await context.clock.install({time:new Date(T_1500)});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html',{waitUntil:'load'});
   await page.locator('#v5-root').waitFor();
   const act=async a=>{await page.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(150);};
   const advance=async ms=>{await page.clock.fastForward(ms);await page.waitForTimeout(250);};
   await act('new');const c=page.locator('#v5-root [data-v5-act="new-confirm"]');if(await c.count()){await c.first().click();await page.waitForTimeout(150);}
   for(const n of ['Ribeye 500 g','Kippenpoten']){await page.locator('[data-v5-recipe="'+n+'"]').click();await page.waitForTimeout(100);}
   await act('setup');await act('prep');await act('live');
   const kip=()=>page.locator('#v5-root').evaluate(root=>{const el=[...root.querySelectorAll('.v5-dc-when')].find(e=>e.closest('[data-v5-dish],.v5-dishcard,article,section')?.innerText.includes('Kippenpoten'));return el?el.parentElement.innerText.replace(/\s+/g,' '):null;});
   const before=await kip();
   ok(before&&/Op tafel rond 18:30/.test(before)&&/planning/.test(before)&&!/als je nu begint/.test(before),engineName+': 15:00, vóór de geplande start: planning ('+before+')');
   await advance(2*HOUR+15*MIN); // 17:15: nog vóór 17:35
   ok(!/als je nu begint/.test(await kip()),engineName+': 17:15, vóór de geplande start: nog geen verschuiving');
   await page.locator('[data-v5-act$=":cooking"]').first().click();await page.waitForTimeout(200); // Ribeye op de BBQ
   const stored=await page.evaluate(k=>localStorage.getItem(k),KEY);
   await advance(50*MIN); // 18:05: Kippenpoten is 30 min te laat
   const late=await kip();
   ok(/Op tafel rond 19:00/.test(late)&&/30 min later/.test(late)&&/als je nu begint/.test(late)&&/gepland om 17:35/.test(late),engineName+': 18:05, te laat: verwacht 19:00, 30 min later ('+late+')');
   ok(/Verwacht klaar 19:00/.test(await page.locator('#v5-root').innerText()),engineName+': de kaart is consistent met de banner "Verwacht klaar 19:00"');
   ok(await page.evaluate(k=>localStorage.getItem(k),KEY)===stored,engineName+': opslag byte-gelijk (de planning wordt niet stilzwijgend gewijzigd)');
   await page.locator('[data-v5-act$=":cooking"]').first().click();await page.waitForTimeout(250); // nu ook de Kippenpoten starten
   const started=await kip();
   ok(!/als je nu begint/.test(started)&&/op de BBQ sinds 18:05/.test(started),engineName+': na starten: schatting vanaf de echte start ('+started+')');
   ok(errors.length===0,engineName+': geen scriptfouten '+errors.join('|'));
   await context.close();console.log(engineName+': ok');
  }finally{await browser.close();}
 }
 console.log('v5.15.x live wachtend gerecht: '+checks+' controles geslaagd');
}finally{server.close();}

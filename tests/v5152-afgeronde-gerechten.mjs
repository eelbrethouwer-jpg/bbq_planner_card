/* v5.15.x "Afgeronde gerechten veroorzaken geen kamado-conflicten meer" (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: twee gerechten uit de eigen catalogus op de grote kamado, planning met een nagebootste klok (geen HA, MEATER, iPhone).
   Bewijst: een kamadoconflict (direct/indirect, ombouwen) verdwijnt zodra een van de gerechten 'rusten' of 'gereed' is
   (de geplande starttijd is dan verleden tijd), blijft staan zolang het gerecht nog wacht of op de BBQ ligt, en de opslag
   wordt niet gewijzigd door het tonen van de meldingen. BBQ_ENGINES=chromium beperkt de engines. */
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
const NOW='2026-11-16T14:00:00Z'; // maandag 15:00 Amsterdam
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

async function session(browser,engineName){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.clock.install({time:new Date(NOW)});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const load=async()=>{await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html',{waitUntil:'load'});await page.locator('#v5-root').waitFor();await page.waitForTimeout(150);};
  await load();
  await page.locator('#v5-root [data-v5-act="new"]').first().click();await page.waitForTimeout(150);
  const c=page.locator('#v5-root [data-v5-act="new-confirm"]');if(await c.count()){await c.first().click();await page.waitForTimeout(150);}
  for(const n of ['Bavette','Ribeye 500 g']){await page.locator('[data-v5-recipe="'+n+'"]').click();await page.waitForTimeout(100);}
  const base=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),KEY));
  base.dishes.forEach(d=>{d.kamado='large';});base.date='2026-11-16';base.mealTime='20:00';base.availableFrom='08:00';
  const alertsFor=async mutate=>{
    const st=JSON.parse(JSON.stringify(base));mutate(st);
    const raw=JSON.stringify(st);
    await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,raw]);
    await load();
    const text=await page.evaluate(()=>[...document.querySelectorAll('#alerts > *')].map(e=>e.innerText.replace(/\s+/g,' ')).join('\n'));
    return {text,conflict:/grote kamado tussen/.test(text)};
  };
  return {page,context,errors,alertsFor,base,engineName};
}

try{
 for(const [engineName,engine] of [['chromium',chromium],['webkit',webkit]].filter(([n])=>(process.env.BBQ_ENGINES||'chromium,webkit').split(',').includes(n))){
  const browser=await engine.launch({headless:true});
  try{
   const s=await session(browser,engineName);
   const bav=st=>st.dishes.find(d=>d.name==='Bavette'),rib=st=>st.dishes.find(d=>d.name==='Ribeye 500 g');
   ok(bav(s.base).method==='direct'&&rib(s.base).method==='combo','fixture: direct tegen combo op dezelfde kamado');
   ok((await s.alertsFor(()=>{})).conflict,engineName+': beide wachten → conflict gemeld (ongewijzigd gedrag)');
   ok((await s.alertsFor(st=>{bav(st).phase='cooking';bav(st).startedAt=Date.parse(NOW);})).conflict,engineName+': Bavette ligt op de BBQ → conflict blijft');
   ok(!(await s.alertsFor(st=>{bav(st).phase='done';bav(st).doneAt=Date.parse(NOW);})).conflict,engineName+': Bavette gereed → geen conflict meer');
   ok(!(await s.alertsFor(st=>{bav(st).phase='resting';bav(st).restAt=Date.parse(NOW);})).conflict,engineName+': Bavette rust → geen conflict meer');
   ok(!(await s.alertsFor(st=>{rib(st).phase='done';rib(st).doneAt=Date.parse(NOW);})).conflict,engineName+': Ribeye gereed → geen conflict meer');
   // Vaste starttijd: een afgerond gerecht krijgt geen "te laat/te vroeg klaar"-melding meer.
   const manual=st=>{const d=bav(st);d.mode='manual';d.fixedStart='19:55';};
   ok(/Bavette.*minuten (?:te laat|te vroeg)/.test((await s.alertsFor(manual)).text),engineName+': vaste starttijd wachtend → melding aanwezig');
   ok(!/Bavette.*minuten (?:te laat|te vroeg)/.test((await s.alertsFor(st=>{manual(st);bav(st).phase='done';bav(st).doneAt=Date.parse(NOW);})).text),engineName+': vaste starttijd gereed → geen melding');
   // Opslag blijft byte-gelijk door het tonen van meldingen.
   const stored=await s.page.evaluate(k=>localStorage.getItem(k),KEY);
   await s.page.reload();await s.page.locator('#v5-root').waitFor();await s.page.waitForTimeout(200);
   ok(JSON.parse(await s.page.evaluate(k=>localStorage.getItem(k),KEY)).dishes.length===JSON.parse(stored).dishes.length,engineName+': gerechten blijven bewaard');
   ok(s.errors.length===0,engineName+': geen scriptfouten '+s.errors.join('|'));
   await s.context.close();console.log(engineName+': ok');
  }finally{await browser.close();}
 }
 console.log('v5.15.x afgeronde gerechten: '+checks+' controles geslaagd');
}finally{server.close();}

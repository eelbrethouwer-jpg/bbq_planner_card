/* v5.21.0 weer bij de bereiding (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: de echte HA-kaart (dist/bbq_planner_card.js) met de echte planner in haar iframe, een nagebootste hass (weerentiteit en
   gebruikersdocumenten in het geheugen) en een nagebootste browserklok. Geen Home Assistant, MEATER of echte iPhone.
   Toetst: "Sessie afronden" bewaart buitentemperatuur en wind (omgerekend naar °C en km/h) lokaal en in het HA-document; de historie
   toont ze; zonder weerentiteit of bij een oude start blijft het veld weg; oude reviews blijven gelijk; de kaart schrijft niets naar
   apparaten; een review zonder weer uit een ouder apparaat wist het bewaarde weer niet.
   De bereiding heeft een handmatig ingevoerde eindkern (zonder eindkern maakt de bestaande HA-sync er 0 van; dat is niet van v5.21). */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url||'/','http://localhost').pathname);
  if(pathname==='/ha'){res.writeHead(200,{'content-type':types['.html']});res.end('<!doctype html><meta name="viewport" content="width=device-width"><body></body>');return;}
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const FIXTURE=JSON.parse(await readFile(path.join(root,'tests/fixtures/v570-session.json'),'utf8'));
const NOW='2026-11-16T14:00:00Z',START=Date.parse('2026-11-16T12:00:00Z');
const OLD={id:'oud-1',name:'Ribeye 500 g',date:'1-11-2026',createdAt:'2026-11-01T18:00:00.000Z',rating:4,finalCore:54,grill:120,targetCore:'54',thermometer:'none',lastMeasured:null,ambient:null,actualMinutes:70,photo:'',comment:'oud'};
const weather=(attributes,state='cloudy')=>({state,attributes,last_updated:NOW});
const METRIC=weather({temperature:4.2,temperature_unit:'°C',wind_speed:18,wind_speed_unit:'km/h'});

async function run(browser,{states,config={},startedAt=START}){
  const plan=JSON.parse(JSON.stringify(FIXTURE.state));
  plan.dishes=[plan.dishes[0]];
  Object.assign(plan.dishes[0],{phase:'resting',startedAt,restAt:startedAt+65*60000,doneAt:null,
    manual:{points:[{t:startedAt+50*60000,core:54.5}],grill:null}});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.addInitScript(([plan,session,old])=>{if(window.parent===window||localStorage.getItem('__seeded'))return;
    localStorage.setItem('kamado-bereidingsplanner-v1',JSON.stringify(plan));localStorage.setItem('bbq-v5-session-v1',JSON.stringify(session));
    localStorage.setItem('kamado-reviews-v1',JSON.stringify([old]));localStorage.setItem('__seeded','1');},[plan,FIXTURE.session,OLD]);
  await context.clock.install({time:new Date(NOW)});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(origin+'/ha');
  await page.addScriptTag({url:origin+'/dist/bbq_planner_card.js',type:'module'});
  await page.evaluate(([states,config])=>{
    window.__docs={};window.__calls=[];
    const card=document.createElement('bbq-planner-meater-card');card.setConfig(config);document.body.appendChild(card);
    card.hass={states,connected:true,callService:(...a)=>window.__calls.push(a),connection:{sendMessagePromise:async m=>{
      if(m.type==='frontend/get_user_data')return {value:window.__docs[m.key]??null};
      if(m.type==='frontend/set_user_data'){window.__docs[m.key]=m.value;return {};}
      return {};
    }}};
  },[states,config]);
  const frame=page.frameLocator('iframe');
  await frame.locator('#v5-root').waitFor();
  await context.clock.setFixedTime(new Date(NOW));
  const planner=page.frames().find(f=>f.url().includes('BBQ_bereidingsplanner'));
  // De browserklok staat stil: met een vast interval pollen in plaats van per animatieframe.
  await planner.waitForFunction(()=>document.querySelector('#review-sync-status')?.dataset.sync==='connected',null,{polling:100});
  const click=async a=>{await frame.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(150);};
  await click('finish');await click('finish-confirm');
  await page.waitForFunction(()=>window.__docs.bbq_planner_reviews_v1?.reviews?.length===2,null,{polling:100});
  const local=await planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-reviews-v1')));
  const remote=await page.evaluate(()=>window.__docs.bbq_planner_reviews_v1.reviews);
  await click('history');
  const history=await frame.locator('#v46-history').evaluate(el=>el.innerText.replace(/\s+/g,' '));
  return {context,page,frame,planner,errors,local,remote,history,
    saved:local.find(r=>r.comment!=='oud'),synced:remote.find(r=>r.comment!=='oud')};
}

try{
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   let s=await run(browser,{states:{'weather.forecast_home':METRIC}});
   assert.deepEqual(s.saved.weather,{temp:4.2,wind:18},name+': weer lokaal bewaard');
   assert.deepEqual(s.synced.weather,{temp:4.2,wind:18},name+': weer in het HA-document');
   assert.ok(!('weather' in s.local.find(r=>r.comment==='oud')),name+': oude review krijgt geen veld');
   assert.match(s.history,/Weer bij de bereiding: 16-11-2026: buiten 4 °C, wind 18 km\/h · 65 min/,name+': historie toont het weer: '+s.history);
   assert.deepEqual(await s.page.evaluate(()=>window.__calls),[],name+': geen service-aanroepen');
   // Een ouder apparaat kent het veld niet: zijn kopie mag het weer niet wissen.
   await s.planner.evaluate(()=>{const r=JSON.parse(localStorage.getItem('kamado-reviews-v1')).map(x=>{delete x.weather;return x;});
     window.parent.postMessage({__bbq:'bbq-reviews-write-v1',reviews:{version:1,reviews:r}},location.origin);});
   await s.page.waitForTimeout(200);
   assert.equal(await s.page.evaluate(()=>window.__docs.bbq_planner_reviews_v1.reviews.filter(r=>r.weather).length),1,name+': weer blijft bij samenvoegen');
   assert.deepEqual(s.errors,[],name+': geen fouten');
   await s.context.close();

   // Gekozen entiteit, omrekenen uit °F en m/s.
   s=await run(browser,{config:{weather_entity:'weather.tuin'},states:{'weather.forecast_home':METRIC,
     'weather.tuin':weather({temperature:50,temperature_unit:'°F',wind_speed:5,wind_speed_unit:'m/s'})}});
   assert.deepEqual(s.synced.weather,{temp:10,wind:18},name+': weather_entity en omrekening');
   await s.context.close();

   for(const [label,options] of [
     ['geen weerentiteit',{states:{}}],
     ['entiteit niet beschikbaar',{states:{'weather.forecast_home':weather(METRIC.attributes,'unavailable')}}],
     ['gekozen entiteit ontbreekt',{config:{weather_entity:'weather.weg'},states:{'weather.forecast_home':METRIC}}],
     ['bereiding van langer dan 24 uur geleden',{states:{'weather.forecast_home':METRIC},startedAt:START-48*3600000}],
   ]){
    s=await run(browser,options);
    assert.ok(!('weather' in s.saved)&&!('weather' in s.synced),name+': '+label+': geen weerveld');
    assert.doesNotMatch(s.history,/Weer bij de bereiding|buiten/,name+': '+label+': niets over weer in de historie');
    assert.deepEqual(s.errors,[],name+': '+label+': geen fouten');
    await s.context.close();
   }
   console.log('OK v5.21.0 weer bij de bereiding: '+name);
  }finally{await browser.close();}
 }
 console.log('PASS v5.21.0 weer bij de bereiding (FIXTURES, geen HA/MEATER/iPhone)');
}finally{server.close();}

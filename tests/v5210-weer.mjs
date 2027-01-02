/* v5.21.0 weer bij de bereiding (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: de echte HA-kaart (dist/bbq_planner_card.js) met de echte planner in haar iframe, een nagebootste hass (weerentiteit en
   gebruikersdocumenten in het geheugen) en een nagebootste browserklok. Geen Home Assistant, MEATER of echte iPhone.
   Toetst: het weer van tijdens de bereiding (omgerekend naar °C en km/h) gaat mee met "Sessie afronden", ook uren later en na een
   bereiding van 25 uur, lokaal en in het HA-document; de historie toont het; zonder meting tijdens de bereiding blijft het veld weg; oude reviews blijven gelijk; de kaart schrijft niets naar
   apparaten; een review zonder weer uit een ouder apparaat wist het bewaarde weer niet; een later ontvangen eerste meting komt zonder handeling
   in de gedeelde sessie (nieuwere wijzigingen van een ander apparaat blijven) en gaat mee bij afronden op dat andere apparaat.
   Ook: een opgeslagen en opnieuw geladen planning houdt de meting, en temperatuur en wind worden los van elkaar aangevuld.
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

async function run(browser,{states,config={},startedAt=START,phase='cooking',later=null,stored=null,advance=0}){
  const plan=JSON.parse(JSON.stringify(FIXTURE.state));
  plan.dishes=[plan.dishes[0]];
  Object.assign(plan.dishes[0],{phase,cook:180,startedAt,restAt:phase==='resting'?startedAt+65*60000:null,doneAt:null,
    manual:{points:[{t:startedAt+50*60000,core:54.5}],grill:null},...(stored?{weather:stored}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.addInitScript(([plan,session,old])=>{if(window.parent===window||localStorage.getItem('__seeded'))return;
    localStorage.setItem('kamado-bereidingsplanner-v1',JSON.stringify(plan));localStorage.setItem('bbq-v5-session-v1',JSON.stringify(session));
    localStorage.setItem('kamado-reviews-v1',JSON.stringify([old]));localStorage.setItem('__seeded','1');},[plan,FIXTURE.session,OLD]);
  // Alleen de datum staat vast; timers blijven echt. Met context.clock staan in WebKit (Playwright 1.56.1) alle timers in het iframe stil.
  await context.addInitScript(now=>{window.__now=now;const Real=Date;window.Date=class extends Real{
    constructor(...a){if(a.length)super(...a);else super(window.__now);}static now(){return window.__now;}};},Date.parse(NOW));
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
  const planner=page.frames().find(f=>f.url().includes('BBQ_bereidingsplanner'));
  await planner.waitForFunction(()=>document.querySelector('#review-sync-status')?.dataset.sync==='connected',null,{polling:100});
  // Tik in de app op "op de BBQ" en wacht tot die tik in het gedeelde document staat (geen vaste wachttijd).
  if(phase==='waiting'){await frame.locator('#v5-root [data-v5-act^="phase:"][data-v5-act$=":cooking"]').first().click();
    await page.waitForFunction(()=>window.__docs.bbq_planner_session_v1?.plan?.dishes?.[0]?.phase==='cooking',null,{polling:100,timeout:30000});}
  const tapped=await page.evaluate(()=>window.__docs.bbq_planner_session_v1?.plan?.dishes?.[0]?.weather??null);
  // Pas later opslaan: de klok gaat vooruit en Home Assistant meldt dan ander weer (of niets).
  if(advance)for(const f of page.frames())await f.evaluate(now=>{window.__now=now;},Date.parse(NOW)+advance);
  if(later)await page.evaluate(states=>{const card=document.querySelector('bbq-planner-meater-card');card.hass={...card._hass,states};},later);
  if(later)await page.waitForTimeout(200);
  const click=async a=>{await frame.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(150);};
  await click('finish');await click('finish-confirm');
  await page.waitForFunction(()=>window.__docs.bbq_planner_reviews_v1?.reviews?.length>=2,null,{polling:100});
  const local=await planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-reviews-v1')));
  const remote=await page.evaluate(()=>window.__docs.bbq_planner_reviews_v1.reviews);
  await click('history');
  const history=await frame.locator('#v46-history').evaluate(el=>el.innerText.replace(/\s+/g,' '));
  return {context,page,frame,planner,errors,local,remote,history,tapped,
    saved:local.find(r=>r.comment!=='oud'),synced:remote.find(r=>r.comment!=='oud')};
}

// Eén apparaat met een HA-gebruikersopslag die met andere apparaten wordt gedeeld (ha = Map in dit testproces).
async function device(browser,ha,{states,plan}){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.addInitScript(([plan,session])=>{if(window.parent===window||localStorage.getItem('__seeded'))return;
    localStorage.setItem('kamado-bereidingsplanner-v1',JSON.stringify(plan));localStorage.setItem('bbq-v5-session-v1',JSON.stringify(session));
    localStorage.setItem('__seeded','1');},[plan,FIXTURE.session]);
  await context.addInitScript(now=>{const Real=Date;window.Date=class extends Real{constructor(...a){if(a.length)super(...a);else super(now);}static now(){return now;}};},Date.parse(NOW));
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.exposeFunction('__get',key=>ha.has(key)?JSON.parse(ha.get(key)):null);
  await page.exposeFunction('__set',(key,value)=>{ha.set(key,JSON.stringify(value));});
  await page.goto(origin+'/ha');
  await page.addScriptTag({url:origin+'/dist/bbq_planner_card.js',type:'module'});
  await page.evaluate(states=>{
    const card=document.createElement('bbq-planner-meater-card');card.setConfig({});document.body.appendChild(card);
    card.hass={states,connected:true,callService:async()=>{},connection:{sendMessagePromise:async m=>{
      if(m.type==='frontend/get_user_data')return {value:await window.__get(m.key)};
      if(m.type==='frontend/set_user_data')await window.__set(m.key,m.value);
      return {};
    }}};
  },states);
  const frame=page.frameLocator('iframe');
  await frame.locator('#v5-root').waitFor();
  const planner=page.frames().find(f=>f.url().includes('BBQ_bereidingsplanner'));
  await planner.waitForFunction(()=>/^✓/.test(document.querySelector('#v518-sync-status')?.textContent||''),null,{polling:100});
  const weather=states=>page.evaluate(states=>{const card=document.querySelector('bbq-planner-meater-card');card.hass={...card._hass,states};},states);
  return {context,page,frame,planner,errors,weather};
}
const SESSION_DOC='bbq_planner_session_v1';
const sessionDoc=ha=>ha.has(SESSION_DOC)?JSON.parse(ha.get(SESSION_DOC)):null;
async function until(fn,msg){const end=Date.now()+15000;while(!fn()){assert.ok(Date.now()<end,'time-out: '+msg);await new Promise(r=>setTimeout(r,100));}}
const cookingPlan=()=>{const plan=JSON.parse(JSON.stringify(FIXTURE.state));plan.dishes=[plan.dishes[0]];
  Object.assign(plan.dishes[0],{phase:'cooking',cook:180,startedAt:START,restAt:null,doneAt:null,manual:{points:[{t:START+50*60000,core:54.5}],grill:null}});return plan;};

// De sensor ontbreekt bij de start en komt later: de eerste meting moet zonder handeling in de gedeelde sessie komen.
async function laterMeasurement(browser,name){
  const ha=new Map(),MORNING=weather({temperature:-3,temperature_unit:'°C',wind_speed:2,wind_speed_unit:'km/h'}),first={from:START,temp:4.2,wind:18};
  const A=await device(browser,ha,{states:{},plan:cookingPlan()});
  await until(()=>sessionDoc(ha),name+': A zet de bereiding in HA');
  // Een ander apparaat heeft intussen iets gewijzigd dat A nog niet kent.
  const newer=sessionDoc(ha);newer.updatedAt+=5000;newer.device='anderapparaat1';newer.plan.dishes[0].name='Gewijzigd elders';
  ha.set(SESSION_DOC,JSON.stringify(newer));
  await A.weather({'weather.forecast_home':METRIC});
  await until(()=>sessionDoc(ha).plan.dishes[0].weather,name+': later ontvangen meting komt in de gedeelde sessie');
  let doc=sessionDoc(ha);
  assert.deepEqual(doc.plan.dishes[0].weather,first,name+': eerste meting gedeeld');
  assert.equal(doc.plan.dishes[0].name,'Gewijzigd elders',name+': nieuwere wijziging van het andere apparaat blijft');
  assert.equal(doc.updatedAt,newer.updatedAt+1,name+': alleen de meting is nieuw');
  await A.page.waitForTimeout(1200);
  assert.deepEqual(sessionDoc(ha),doc,name+': A schrijft daarna niet over');
  // Apparaat B rondt af terwijl het daar ander weer is.
  const B=await device(browser,ha,{states:{'weather.forecast_home':MORNING},plan:cookingPlan()});
  for(const a of ['finish','finish-confirm']){await B.frame.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await B.page.waitForTimeout(150);}
  await until(()=>ha.has('bbq_planner_reviews_v1')&&JSON.parse(ha.get('bbq_planner_reviews_v1')).reviews.length,name+': B rondt af');
  assert.deepEqual(JSON.parse(ha.get('bbq_planner_reviews_v1')).reviews[0].weather,{temp:4.2,wind:18},name+': afronden op B houdt de eerste meting');
  assert.deepEqual([...A.errors,...B.errors],[],name+': apparaatwissel: geen fouten');
  await A.context.close();await B.context.close();

  // Gemeten voordat de gedeelde sessie binnen is: na het ontvangen alsnog delen.
  ha.clear();
  ha.set(SESSION_DOC,JSON.stringify({version:1,updatedAt:Date.parse(NOW)-60000,device:'anderapparaat1',plan:cookingPlan(),session:FIXTURE.session}));
  const C=await device(browser,ha,{states:{'weather.forecast_home':METRIC},plan:cookingPlan()});
  await until(()=>sessionDoc(ha).plan.dishes[0].weather,name+': meting van vóór de verbinding wordt gedeeld');
  assert.deepEqual(sessionDoc(ha).plan.dishes[0].weather,first,name+': meting van vóór de verbinding');
  assert.deepEqual(C.errors,[],name+': vóór de verbinding: geen fouten');
  await C.context.close();
}

// Plan opslaan en later (tijdens het rusten) weer laden: de meting gaat mee, maar alleen als die bij deze start hoort.
async function exportImport(browser,name){
  const ha=new Map(),plan=cookingPlan(),measured={from:START,temp:4.2,wind:18};
  Object.assign(plan.dishes[0],{phase:'resting',restAt:START+65*60000,weather:measured});
  const A=await device(browser,ha,{states:{},plan});
  const [download]=await Promise.all([A.page.waitForEvent('download'),A.planner.evaluate(()=>document.querySelector('#json-export').click())]);
  const file=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.deepEqual(file.plan.dishes[0].weather,measured,name+': meting staat in het bestand');
  const load=async content=>{
    const before=await A.planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-bereidingsplanner-v1')).dishes[0].id);
    await A.frame.locator('#json-file').setInputFiles({name:'plan.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(content))});
    await A.frame.getByRole('button',{name:'Ja, planning laden'}).click();
    // Een geladen gerecht krijgt een nieuw id: wacht daarop.
    await A.planner.waitForFunction(id=>JSON.parse(localStorage.getItem('kamado-bereidingsplanner-v1')).dishes[0]?.id!==id,before,{polling:100});
    return A.planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-bereidingsplanner-v1')).dishes[0]);
  };
  assert.deepEqual((await load(file)).weather,measured,name+': meting blijft na opnieuw laden');
  for(const wrong of [{from:START-3600000,temp:7,wind:12},{from:START,temp:'warm',wind:-1},'x',null]){
    const bad=JSON.parse(JSON.stringify(file));bad.plan.dishes[0].weather=wrong;
    assert.ok(!('weather' in await load(bad)),name+': ongeldige meting of andere start vervalt: '+JSON.stringify(wrong));
  }
  await load(file);
  for(const a of ['finish','finish-confirm']){await A.frame.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await A.page.waitForTimeout(150);}
  await until(()=>ha.has('bbq_planner_reviews_v1')&&JSON.parse(ha.get('bbq_planner_reviews_v1')).reviews.length,name+': afronden na laden');
  assert.deepEqual(JSON.parse(ha.get('bbq_planner_reviews_v1')).reviews[0].weather,{temp:4.2,wind:18},name+': afronden na laden houdt de meting');
  assert.deepEqual(A.errors,[],name+': export en import: geen fouten');
  await A.context.close();
}

// De weerentiteit levert eerst alleen temperatuur; wind komt later. Elke waarde houdt zijn eerste meting.
async function partialMeasurement(browser,name){
  const ha=new Map(),TEMP=weather({temperature:4.2,temperature_unit:'°C'}),BOTH=weather({temperature:9,temperature_unit:'°C',wind_speed:18,wind_speed_unit:'km/h'}),
    LATER=weather({temperature:-3,temperature_unit:'°C',wind_speed:2,wind_speed_unit:'km/h'}),full={from:START,temp:4.2,wind:18};
  const A=await device(browser,ha,{states:{'weather.forecast_home':TEMP},plan:cookingPlan()});
  await until(()=>sessionDoc(ha)?.plan.dishes[0].weather,name+': eerst alleen temperatuur');
  assert.deepEqual(sessionDoc(ha).plan.dishes[0].weather,{from:START,temp:4.2,wind:null},name+': alleen temperatuur gedeeld');
  const local=()=>A.planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-bereidingsplanner-v1')).dishes[0].weather);
  await A.weather({'weather.forecast_home':BOTH});
  await until(()=>sessionDoc(ha).plan.dishes[0].weather.wind!==null,name+': wind aangevuld in de gedeelde sessie');
  assert.deepEqual(sessionDoc(ha).plan.dishes[0].weather,full,name+': eerder gemeten temperatuur blijft');
  assert.deepEqual(await local(),full,name+': ook op dit apparaat aangevuld');
  const doc=sessionDoc(ha);
  await A.weather({'weather.forecast_home':LATER});await A.page.waitForTimeout(1200);
  assert.deepEqual(sessionDoc(ha),doc,name+': een volledige meting verandert niet meer');
  assert.deepEqual(A.errors,[],name+': gedeeltelijke meting: geen fouten');
  await A.context.close();

  // Dit apparaat kent alleen wind, de gedeelde bereiding alleen temperatuur: samen volledig.
  const own=cookingPlan(),shared=cookingPlan();own.dishes[0].weather={from:START,temp:null,wind:18};shared.dishes[0].weather={from:START,temp:4.2,wind:null};
  ha.clear();ha.set(SESSION_DOC,JSON.stringify({version:1,updatedAt:Date.parse(NOW)-60000,device:'anderapparaat1',plan:shared,session:FIXTURE.session}));
  const B=await device(browser,ha,{states:{},plan:own});
  await until(()=>sessionDoc(ha).plan.dishes[0].weather.wind!==null,name+': metingen van twee apparaten samen');
  assert.deepEqual(sessionDoc(ha).plan.dishes[0].weather,full,name+': temperatuur van het ene, wind van het andere apparaat');
  assert.deepEqual(await B.planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-bereidingsplanner-v1')).dishes[0].weather),full,name+': ook lokaal samen');
  assert.deepEqual(B.errors,[],name+': samenvoegen: geen fouten');
  await B.context.close();
}

try{
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   let s=await run(browser,{states:{'weather.forecast_home':METRIC}});
   assert.deepEqual(s.saved.weather,{temp:4.2,wind:18},name+': weer lokaal bewaard');
   assert.deepEqual(s.synced.weather,{temp:4.2,wind:18},name+': weer in het HA-document');
   assert.ok(!('weather' in s.local.find(r=>r.comment==='oud')),name+': oude review krijgt geen veld');
   assert.match(s.history,/Weer bij de bereiding: 16-11-2026: buiten 4 °C, wind 18 km\/h/,name+': historie toont het weer: '+s.history);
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
     ['pas gezien als het gerecht al rust',{states:{'weather.forecast_home':METRIC},phase:'resting'}],
     ['vergeten bereiding van gisteren zonder meting',{states:{'weather.forecast_home':METRIC},startedAt:START-48*3600000}],
   ]){
    s=await run(browser,options);
    assert.ok(!('weather' in s.saved)&&!('weather' in s.synced),name+': '+label+': geen weerveld');
    assert.doesNotMatch(s.history,/Weer bij de bereiding|buiten/,name+': '+label+': niets over weer in de historie');
    assert.deepEqual(s.errors,[],name+': '+label+': geen fouten');
    await s.context.close();
   }
   // Uitgesteld opslaan: de meting van tijdens de bereiding telt, niet het weer van het moment van opslaan.
   const MORNING=weather({temperature:-3,temperature_unit:'°C',wind_speed:2,wind_speed_unit:'km/h'});
   s=await run(browser,{states:{'weather.forecast_home':METRIC},later:{'weather.forecast_home':MORNING},advance:14*3600000});
   assert.deepEqual(s.synced.weather,{temp:4.2,wind:18},name+': de volgende ochtend opslaan houdt het weer van de bereiding');
   await s.context.close();

   // Low-and-slow van 25 uur: de bij de start bewaarde meting gaat mee, ook als de sensor nu ontbreekt.
   const long=START-23*3600000;
   s=await run(browser,{states:{},startedAt:long,stored:{from:long,temp:7,wind:12}});
   assert.deepEqual(s.synced.weather,{temp:7,wind:12},name+': bereiding van 25 uur houdt het weer');
   await s.context.close();

   // Een meting van een eerdere start van hetzelfde gerecht telt niet.
   s=await run(browser,{states:{},stored:{from:START-3600000,temp:7,wind:12}});
   assert.ok(!('weather' in s.synced),name+': meting van een eerdere start vervalt');
   await s.context.close();

   // Tik op "op de BBQ" in de app: de meting staat direct bij het gerecht, ook in het gedeelde sessiedocument.
   s=await run(browser,{states:{'weather.forecast_home':METRIC},phase:'waiting',startedAt:null,later:{'weather.forecast_home':MORNING},advance:14*3600000});
   assert.deepEqual(s.tapped,{from:Date.parse(NOW),temp:4.2,wind:18},name+': meting bij het gerecht in het sessiedocument');
   assert.deepEqual(s.synced.weather,{temp:4.2,wind:18},name+': getikte start, later opgeslagen');
   assert.deepEqual(s.errors,[],name+': tik op de BBQ: geen fouten');
   await s.context.close();
   await laterMeasurement(browser,name);
   await exportImport(browser,name);
   await partialMeasurement(browser,name);
   console.log('OK v5.21.0 weer bij de bereiding: '+name);
  }finally{await browser.close();}
 }
 console.log('PASS v5.21.0 weer bij de bereiding (FIXTURES, geen HA/MEATER/iPhone)');
}finally{server.close();}

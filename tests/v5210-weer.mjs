/* v5.21.0 weer bij de bereiding (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: de echte HA-kaart (dist/bbq_planner_card.js) met de echte planner in haar iframe, een nagebootste hass (weerentiteit en
   gebruikersdocumenten in het geheugen) en een nagebootste browserklok. Geen Home Assistant, MEATER of echte iPhone.
   Toetst: het weer van tijdens de bereiding (omgerekend naar °C en km/h) gaat mee met "Sessie afronden", ook uren later en na een
   bereiding van 25 uur, lokaal en in het HA-document; de historie toont het; zonder meting tijdens de bereiding blijft het veld weg; oude reviews blijven gelijk; de kaart schrijft niets naar
   apparaten; een review zonder weer uit een ouder apparaat wist het bewaarde weer niet; een later ontvangen eerste meting komt zonder handeling
   in de gedeelde sessie (nieuwere wijzigingen van een ander apparaat blijven) en gaat mee bij afronden op dat andere apparaat.
   De metingen staan in een eigen HA-document: een gelijktijdig bewaarde planning blijft staan, twee apparaten die tegelijk meten vullen
   elkaar aan, en een meting van na de bereiding (achterlopend apparaat) telt niet.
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
const SESSION_DOC='bbq_planner_session_v1',WEATHER_DOC='bbq_planner_weather_v1';
// Meting zoals die bij het gerecht en in het HA-document staat; at = meettijd.
const reading=(from,temp,wind,at=Date.parse(NOW))=>({from,temp,tempAt:temp===null?null:at,wind,windAt:wind===null?null:at});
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
    await page.waitForFunction(()=>window.__docs.bbq_planner_session_v1?.plan?.dishes?.[0]?.phase==='cooking'&&window.__docs.bbq_planner_weather_v1,null,{polling:100,timeout:30000});}
  const tapped=await page.evaluate(()=>({reading:window.__docs.bbq_planner_weather_v1?.readings?.[0]??null,plan:window.__docs.bbq_planner_session_v1?.plan?.dishes?.[0]??null}));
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
// ha.live: geopende apparaten die wijzigingen direct krijgen. ha.afterRead: wat er gebeurt tussen lezen en schrijven van de kaart.
async function device(browser,ha,{states,plan,live=false,later=0}){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.addInitScript(([plan,session])=>{if(window.parent===window||localStorage.getItem('__seeded'))return;
    localStorage.setItem('kamado-bereidingsplanner-v1',JSON.stringify(plan));localStorage.setItem('bbq-v5-session-v1',JSON.stringify(session));
    localStorage.setItem('__seeded','1');},[plan,FIXTURE.session]);
  await context.addInitScript(now=>{const Real=Date;window.Date=class extends Real{constructor(...a){if(a.length)super(...a);else super(now);}static now(){return now;}};},Date.parse(NOW)+later);
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.exposeFunction('__get',async key=>{const value=ha.has(key)?JSON.parse(ha.get(key)):null;if(ha.afterRead)await ha.afterRead(key);return value;});
  await page.exposeFunction('__set',(key,value)=>{ha.set(key,JSON.stringify(value));for(const p of ha.live||[])p.evaluate(([key,value])=>{for(const s of window.__subs||[])if(s.key===key)s.cb({value});},[key,value]).catch(()=>{});});
  await page.goto(origin+'/ha');
  await page.addScriptTag({url:origin+'/dist/bbq_planner_card.js',type:'module'});
  await page.evaluate(([states,live])=>{
    window.__subs=[];
    const card=document.createElement('bbq-planner-meater-card');card.setConfig({});document.body.appendChild(card);
    card.hass={states,connected:true,callService:async()=>{},connection:{sendMessagePromise:async m=>{
      if(m.type==='frontend/get_user_data')return {value:await window.__get(m.key)};
      if(m.type==='frontend/set_user_data')await window.__set(m.key,m.value);
      return {};
    },...(live?{subscribeMessage:async(cb,m)=>{const sub={key:m.key,cb};window.__subs.push(sub);return ()=>{window.__subs=window.__subs.filter(x=>x!==sub);};}}:{})}};
  },[states,live]);
  if(live)(ha.live||=[]).push(page);
  const frame=page.frameLocator('iframe');
  await frame.locator('#v5-root').waitFor();
  const planner=page.frames().find(f=>f.url().includes('BBQ_bereidingsplanner'));
  await planner.waitForFunction(()=>/^✓/.test(document.querySelector('#v518-sync-status')?.textContent||''),null,{polling:100});
  const weather=states=>page.evaluate(states=>{const card=document.querySelector('bbq-planner-meater-card');card.hass={...card._hass,states};},states);
  const local=()=>planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-bereidingsplanner-v1')).dishes[0].weather??null);
  const finish=async()=>{for(const a of ['finish','finish-confirm']){await frame.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(150);}
    await until(()=>reviewDoc(ha).length,'afronden');return reviewDoc(ha)[0];};
  return {context,page,frame,planner,errors,weather,local,finish};
}
const sessionDoc=ha=>ha.has(SESSION_DOC)?JSON.parse(ha.get(SESSION_DOC)):null;
const reviewDoc=ha=>ha.has('bbq_planner_reviews_v1')?JSON.parse(ha.get('bbq_planner_reviews_v1')).reviews:[];
// De gedeelde meting van het eerste (enige) gerecht, zonder het gerecht-id.
const shared=ha=>{const r=ha.has(WEATHER_DOC)?JSON.parse(ha.get(WEATHER_DOC)).readings[0]:null;if(!r)return null;const {id,...rest}=r;return rest;};
const same=(a,b)=>{try{assert.deepEqual(a,b);return true;}catch{return false;}};
async function until(fn,msg){const end=Date.now()+15000;while(!await fn()){assert.ok(Date.now()<end,'time-out: '+msg);await new Promise(r=>setTimeout(r,100));}}
const cookingPlan=()=>{const plan=JSON.parse(JSON.stringify(FIXTURE.state));plan.dishes=[plan.dishes[0]];
  Object.assign(plan.dishes[0],{phase:'cooking',cook:180,startedAt:START,restAt:null,doneAt:null,manual:{points:[{t:START+50*60000,core:54.5}],grill:null}});return plan;};
const sessionOf=(plan,age=60000)=>JSON.stringify({version:1,updatedAt:Date.parse(NOW)-age,device:'anderapparaat1',plan,session:FIXTURE.session});
const COLD=weather({temperature:-3,temperature_unit:'°C',wind_speed:2,wind_speed_unit:'km/h'});

// De sensor ontbreekt bij de start en komt later: de eerste meting moet zonder handeling bij de andere apparaten komen.
async function laterMeasurement(browser,name){
  const ha=new Map(),first=reading(START,4.2,18);
  const A=await device(browser,ha,{states:{},plan:cookingPlan()});
  await until(()=>sessionDoc(ha),name+': A zet de bereiding in HA');
  // Precies tussen het lezen en schrijven van de meting bewaart een ander apparaat een gewijzigde planning.
  const newer=sessionDoc(ha);newer.updatedAt+=5000;newer.device='anderapparaat1';newer.plan.dishes[0].name='Gewijzigd elders';
  ha.afterRead=()=>{ha.afterRead=null;ha.set(SESSION_DOC,JSON.stringify(newer));};
  await A.weather({'weather.forecast_home':METRIC});
  await until(()=>!ha.afterRead,name+': A bewaart de meting');
  await A.page.waitForTimeout(1200);
  assert.deepEqual(sessionDoc(ha),newer,name+': gelijktijdige wijziging van het andere apparaat blijft volledig staan');
  assert.deepEqual(shared(ha),first,name+': later ontvangen eerste meting gedeeld');
  // Apparaat B opent een minuut later en rondt af terwijl het daar ander weer is.
  const B=await device(browser,ha,{states:{'weather.forecast_home':COLD},plan:cookingPlan(),later:60000});
  await until(async()=>same(await B.local(),first),name+': B neemt de meting over');
  assert.deepEqual((await B.finish()).weather,{temp:4.2,wind:18},name+': afronden op B houdt de eerste meting');
  assert.deepEqual([...A.errors,...B.errors],[],name+': apparaatwissel: geen fouten');
  await A.context.close();await B.context.close();

  // Gemeten voordat de gedeelde bereiding binnen is: alsnog gedeeld.
  ha.clear();ha.set(SESSION_DOC,sessionOf(cookingPlan()));const before=ha.get(SESSION_DOC);
  const C=await device(browser,ha,{states:{'weather.forecast_home':METRIC},plan:cookingPlan()});
  await until(()=>shared(ha),name+': meting van vóór de verbinding wordt gedeeld');
  assert.deepEqual(shared(ha),first,name+': meting van vóór de verbinding');
  assert.equal(ha.get(SESSION_DOC),before,name+': de planning in HA is niet aangeraakt');
  assert.deepEqual(C.errors,[],name+': vóór de verbinding: geen fouten');
  await C.context.close();
}

// A heeft het gerecht al laten rusten; B loopt achter, denkt dat het nog op de BBQ ligt en krijgt dan pas een sensor.
async function staleDevice(browser,name){
  const ha=new Map(),rested=cookingPlan();Object.assign(rested.dishes[0],{phase:'resting',restAt:Date.parse(NOW)-30*60000});
  ha.set(SESSION_DOC,sessionOf(cookingPlan()));
  const B=await device(browser,ha,{states:{},plan:cookingPlan(),live:true});
  ha.set(SESSION_DOC,sessionOf(rested,30000)); // B krijgt dit bericht nog niet
  await B.weather({'weather.forecast_home':COLD});
  await until(()=>shared(ha),name+': B deelt zijn meting');
  const A=await device(browser,ha,{states:{'weather.forecast_home':COLD},plan:rested});
  await until(async()=>await A.local(),name+': A ontvangt de meting van B');
  assert.ok(!('weather' in await A.finish()),name+': weer van na de bereiding telt niet mee op A');
  // Ook B laat de meting vervallen zodra het de rusttijd kent.
  ha.delete('bbq_planner_reviews_v1');
  const C=await device(browser,(()=>{const copy=new Map(ha);copy.set(SESSION_DOC,sessionOf(rested,20000));return copy;})(),{states:{},plan:{...cookingPlan(),dishes:[{...cookingPlan().dishes[0],weather:await B.local()}]}});
  await until(()=>C.planner.evaluate(()=>JSON.parse(localStorage.getItem('kamado-bereidingsplanner-v1')).dishes[0].phase==='resting'),name+': achterlopend apparaat neemt de rusttijd over');
  assert.doesNotMatch(await C.frame.locator('body').innerText(),/buiten -?3 °C/,name+': geen weer van na de bereiding in beeld');
  assert.deepEqual([...A.errors,...B.errors,...C.errors],[],name+': achterlopend apparaat: geen fouten');
  for(const d of [A,B,C])await d.context.close();
  // Een eerdere meting van tijdens de bereiding gaat voor op de latere van een achterlopend apparaat.
  const own=JSON.parse(JSON.stringify(rested)),good=reading(START,7,12,START+60000);own.dishes[0].weather=good;
  const late=new Map([[SESSION_DOC,sessionOf(rested)],[WEATHER_DOC,JSON.stringify({version:1,readings:[{id:own.dishes[0].id,...reading(START,-3,2)}]})]]);
  const D=await device(browser,late,{states:{},plan:own});
  await until(()=>same(shared(late),good),name+': vroegste meting wint in HA');
  assert.deepEqual((await D.finish()).weather,{temp:7,wind:12},name+': afronden met de meting van tijdens de bereiding');
  await D.context.close();
}

// Twee apparaten lezen tegelijk en schrijven daarna allebei: de verloren meting wordt vanzelf opnieuw aangeboden.
async function simultaneous(browser,name){
  const ha=new Map([[SESSION_DOC,sessionOf(cookingPlan())]]);
  const A=await device(browser,ha,{states:{},plan:cookingPlan(),live:true}),B=await device(browser,ha,{states:{},plan:cookingPlan(),live:true});
  let waiting=[];ha.afterRead=key=>key===WEATHER_DOC?new Promise(ok=>{waiting.push(ok);if(waiting.length===2){ha.afterRead=null;for(const f of waiting)f();}}):null;
  await Promise.all([A.weather({'weather.forecast_home':weather({temperature:4.2,temperature_unit:'°C'})}),B.weather({'weather.forecast_home':weather({wind_speed:18,wind_speed_unit:'km/h'})})]);
  await until(()=>same(shared(ha),reading(START,4.2,18)),name+': beide metingen staan in HA');
  for(const d of [A,B]){await until(async()=>same(await d.local(),reading(START,4.2,18)),name+': beide metingen op elk apparaat');assert.deepEqual(d.errors,[],name+': tegelijk meten: geen fouten');}
  for(const d of [A,B])await d.context.close();
}

// Plan opslaan en later (tijdens het rusten) weer laden: de meting gaat mee, maar alleen als die bij deze start hoort.
async function exportImport(browser,name){
  const ha=new Map(),plan=cookingPlan(),measured=reading(START,4.2,18,START+600000);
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
  for(const wrong of [{...measured,from:START-3600000},{...measured,temp:'warm',wind:-1},{from:START,temp:7,wind:12},'x',null]){
    const bad=JSON.parse(JSON.stringify(file));bad.plan.dishes[0].weather=wrong;
    assert.ok(!('weather' in await load(bad)),name+': ongeldige meting of andere start vervalt: '+JSON.stringify(wrong));
  }
  await load(file);
  assert.deepEqual((await A.finish()).weather,{temp:4.2,wind:18},name+': afronden na laden houdt de meting');
  assert.deepEqual(A.errors,[],name+': export en import: geen fouten');
  await A.context.close();
}

// De weerentiteit levert eerst alleen temperatuur; wind komt later. Elke waarde houdt zijn eerste meting.
async function partialMeasurement(browser,name){
  const ha=new Map(),TEMP=weather({temperature:4.2,temperature_unit:'°C'}),BOTH=weather({temperature:9,temperature_unit:'°C',wind_speed:18,wind_speed_unit:'km/h'}),full=reading(START,4.2,18);
  const A=await device(browser,ha,{states:{'weather.forecast_home':TEMP},plan:cookingPlan()});
  await until(()=>shared(ha),name+': eerst alleen temperatuur');
  assert.deepEqual(shared(ha),reading(START,4.2,null),name+': alleen temperatuur gedeeld');
  await A.weather({'weather.forecast_home':BOTH});
  await until(()=>shared(ha).wind!==null,name+': wind aangevuld in HA');
  assert.deepEqual(shared(ha),full,name+': eerder gemeten temperatuur blijft');
  assert.deepEqual(await A.local(),full,name+': ook op dit apparaat aangevuld');
  const docs=[ha.get(WEATHER_DOC),ha.get(SESSION_DOC)];
  await A.weather({'weather.forecast_home':COLD});await A.page.waitForTimeout(1200);
  assert.deepEqual([ha.get(WEATHER_DOC),ha.get(SESSION_DOC)],docs,name+': een volledige meting verandert niet meer');
  assert.deepEqual(A.errors,[],name+': gedeeltelijke meting: geen fouten');
  await A.context.close();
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
   s=await run(browser,{states:{},startedAt:long,stored:reading(long,7,12,long+60000)});
   assert.deepEqual(s.synced.weather,{temp:7,wind:12},name+': bereiding van 25 uur houdt het weer');
   await s.context.close();

   // Een meting van een eerdere start van hetzelfde gerecht telt niet.
   s=await run(browser,{states:{},stored:reading(START-3600000,7,12)});
   assert.ok(!('weather' in s.synced),name+': meting van een eerdere start vervalt');
   await s.context.close();

   // Tik op "op de BBQ" in de app: de meting wordt direct gedeeld, in een eigen document.
   s=await run(browser,{states:{'weather.forecast_home':METRIC},phase:'waiting',startedAt:null,later:{'weather.forecast_home':MORNING},advance:14*3600000});
   assert.deepEqual(s.tapped.reading,{id:s.tapped.plan.id,...reading(Date.parse(NOW),4.2,18)},name+': meting bij de start direct gedeeld');
   assert.ok(!('weather' in s.tapped.plan),name+': het weer zit niet in de gedeelde planning');
   assert.deepEqual(s.synced.weather,{temp:4.2,wind:18},name+': getikte start, later opgeslagen');
   assert.deepEqual(s.errors,[],name+': tik op de BBQ: geen fouten');
   await s.context.close();
   await laterMeasurement(browser,name);
   await exportImport(browser,name);
   await partialMeasurement(browser,name);
   await staleDevice(browser,name);
   await simultaneous(browser,name);
   console.log('OK v5.21.0 weer bij de bereiding: '+name);
  }finally{await browser.close();}
 }
 console.log('PASS v5.21.0 weer bij de bereiding (FIXTURES, geen HA/MEATER/iPhone)');
}finally{server.close();}

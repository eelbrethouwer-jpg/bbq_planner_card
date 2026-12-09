/* v5.18.0 dezelfde bereiding op twee apparaten (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: twee losse browsercontexten (= twee apparaten met elk een eigen localStorage) die elk de ECHTE kaart
   (dist/bbq_planner_card.js) met de ECHTE planner-iframe laden op een nagebootste Home Assistant-pagina. De HA-verbinding is
   nagebootst: frontend/get_user_data, set_user_data en subscribe_user_data gaan naar één gedeelde opslag in dit testproces,
   zoals HA dat per gebruiker doet. Geen echte Home Assistant, HA-app, iPhone of MEATER; geen live MEATER-waarden.
   Toetst: apparaat A (lopende sessie op Live) zet zijn bereiding in HA; apparaat B (eigen, andere planning) neemt bij openen
   dezelfde bereiding en sessiestap over en bewaart zijn eigen planning eenmalig (terugzetknop); een wijziging op B (serveertijd)
   en een fase op Live op A komen op het andere apparaat aan; meldingsinstellingen blijven per apparaat en gaan niet naar HA;
   tijdens typen wacht de overname tot het veld wordt verlaten; een oudere schrijfactie overschrijft geen nieuwere versie in HA;
   terugzetten van de eigen planning; synchronisatie uit = niets meer heen of weer; geen pop-up-dialogen en geen paginafouten.
   Openbare website: geen synchronisatie en geen extra opslagsleutel. */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const host=`<!doctype html><html lang="nl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>FIXTURE HA</title></head><body>
<script type="module">
import '/dist/bbq_planner_card.js?v=5.18.0';
// FIXTURE: nagebootste HA-websocket (de opslag van het apparaat wordt vóór het laden gezaaid op deze pagina: zelfde origin als de iframe). De gedeelde opslag staat in het testproces (__haGet/__haSet).
const subs=new Map();let next=0;
window.__haPush=(key,value)=>{for(const s of subs.values())if(s.key===key)s.cb({value});};
const connection={
  sendMessagePromise:async m=>{
    if(m.type==='frontend/get_user_data')return {value:await window.__haGet(m.key)};
    if(m.type==='frontend/set_user_data'){await window.__haSet(m.key,m.value);return null;}
    if(m.type==='history/history_during_period')return {};
    return null;
  },
  subscribeMessage:async(cb,m)=>{const id=++next;subs.set(id,{key:m.key,cb});setTimeout(async()=>cb({value:await window.__haGet(m.key)}),0);return ()=>subs.delete(id);}
};
const card=document.createElement('bbq-planner-meater-card');card.setConfig({fullscreen:false});document.body.append(card);
card.hass={states:{},services:{notify:{}},devices:{},connection,connected:true};
window.__card=card;
</script></body></html>`;
const server=http.createServer(async(req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url||'/','http://localhost').pathname);
  if(pathname==='/__ha-host'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(host);return;}
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const FIXTURE=JSON.parse(await readFile(path.join(root,'tests/fixtures/v570-session.json'),'utf8'));
const PLAN='kamado-bereidingsplanner-v1',SESSION='bbq-v5-session-v1',LOCAL='bbq-v518-sync-v1',DOC='bbq_planner_session_v1';
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};
const until=async(fn,msg,ms=8000)=>{const end=Date.now()+ms;for(;;){const v=await fn();if(v)return v;if(Date.now()>end)throw new assert.AssertionError({message:'time-out: '+msg});await new Promise(r=>setTimeout(r,100));}};

async function device(browser,ha,{plan,session}){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.addInitScript(()=>{window.__dialogCalls=[];
    window.confirm=(...a)=>{window.__dialogCalls.push('confirm');return false};window.alert=()=>{window.__dialogCalls.push('alert')};window.prompt=()=>{window.__dialogCalls.push('prompt');return null};});
  await context.addInitScript(([pk,sk,p,s])=>{if(location.pathname==='/__ha-host'&&!sessionStorage.getItem('__seeded')){if(p)localStorage.setItem(pk,JSON.stringify(p));if(s)localStorage.setItem(sk,JSON.stringify(s));sessionStorage.setItem('__seeded','1');}},[PLAN,SESSION,plan,session]);
  const page=await context.newPage(),errors=[],dialogs=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
  await page.exposeFunction('__haGet',key=>ha.store.has(key)?JSON.parse(ha.store.get(key)):null);
  await page.exposeFunction('__haSet',(key,value)=>{if(process.env.DBG){const o=ha.store.has(key)?JSON.parse(ha.store.get(key)):null;console.log('SET',value.device,value.updatedAt,o&&o.updatedAt);if(o)for(const k of new Set([...Object.keys(o.plan),...Object.keys(value.plan)]))if(JSON.stringify(o.plan[k])!==JSON.stringify(value.plan[k]))console.log('  diff',k,JSON.stringify(o.plan[k]).slice(0,200),'=>',JSON.stringify(value.plan[k]).slice(0,200));if(o&&JSON.stringify(o.session)!==JSON.stringify(value.session))console.log('  sess',JSON.stringify(o.session),JSON.stringify(value.session));}ha.store.set(key,JSON.stringify(value));ha.writes++;for(const p of ha.pages)setTimeout(()=>p.evaluate(([k,v])=>window.__haPush(k,v),[key,value]).catch(()=>{}),30);});
  ha.pages.add(page);
  await page.goto(origin+'/__ha-host',{waitUntil:'load'});
  const frame=await until(async()=>{const f=page.frames().find(f=>f.url().includes('BBQ_bereidingsplanner_MEATER_v4.html'));return f&&await f.locator('#v5-root').count()?f:null;},'planner-iframe geladen');
  await frame.locator('#v5-root').waitFor();
  const d={context,page,frame,errors,dialogs};
  d.plan=()=>frame.evaluate(k=>JSON.parse(localStorage.getItem(k)),PLAN);
  d.session=()=>frame.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),SESSION);
  d.local=()=>frame.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),LOCAL);
  d.status=()=>frame.evaluate(()=>document.getElementById('v518-sync-status')?.textContent||'');
  return d;
}
const doc=ha=>ha.store.has(DOC)?JSON.parse(ha.store.get(DOC)):null;
const names=p=>(p?.dishes||[]).map(x=>x.name).join(', ');

for(const [engineName,engine] of [['chromium',chromium],['webkit',webkit]]){
  let browser;
  try{browser=await engine.launch();}catch(e){if(engineName==='webkit'&&!process.env.CI){console.log('SKIP webkit (niet geïnstalleerd): '+String(e.message).split('\n')[0]);continue;}throw e;}
  const ha={store:new Map(),pages:new Set(),writes:0};
  try{
    // ---- Apparaat A: lopende sessie op Live (fixture) en een eigen telefoon voor meldingen.
    const planA=JSON.parse(JSON.stringify(FIXTURE.state));planA.v46Notify=true;planA.v46NotifyService='notify.mobile_app_telefoon_a';planA.v46AlertSent={'x|fire':1};
    const A=await device(browser,ha,{plan:planA,session:FIXTURE.session});
    const first=await until(()=>doc(ha),'A zet de bereiding in HA');
ok(names(first.plan)==='Ribeye 500 g, Kippenpoten',engineName+': A publiceert zijn gerechten');
    ok(first.session&&first.session.active===true&&first.session.stage==='live',engineName+': sessiestap (actief, Live) gaat mee');
    ok(!('v46Notify' in first.plan)&&!('v46NotifyService' in first.plan)&&!('v46AlertSent' in first.plan),engineName+': meldingsinstellingen van A gaan niet naar HA');
    ok(!('view' in (first.session||{})),engineName+': scherm en scrollpositie blijven per apparaat');
    await until(async()=>(await A.status()).startsWith('✓'),'status A verbonden');

    // ---- Apparaat B: eigen, andere planning (één gerecht), andere telefoon, geen sessie.
    const planB=JSON.parse(JSON.stringify(FIXTURE.state));planB.dishes=[planB.dishes[1]];planB.dishes[0].name='Spareribs van B';planB.mealTime='17:00';
    planB.v46Notify=false;planB.v46NotifyService='notify.mobile_app_telefoon_b';
    const B=await device(browser,ha,{plan:planB,session:null});
    await until(async()=>names(await B.plan())==='Ribeye 500 g, Kippenpoten','B neemt de bereiding van A over');
    ok(true,engineName+': B toont dezelfde gerechten als A');
    const bPlan=await B.plan(),bSess=await B.session();
    ok(bPlan.mealTime===FIXTURE.state.mealTime,engineName+': B neemt de serveertijd van A over');
    ok(bPlan.v46NotifyService==='notify.mobile_app_telefoon_b'&&bPlan.v46Notify===false,engineName+': B houdt zijn eigen meldingsinstellingen');
    ok(bSess&&bSess.active===true&&bSess.stage==='live',engineName+': B krijgt dezelfde sessiestap (actief, Live)');
    const bLocal=await B.local();
    ok(bLocal&&bLocal.before&&names(bLocal.before.plan)==='Spareribs van B',engineName+': eigen planning van B eenmalig bewaard');
    ok(await B.frame.locator('#v518-restore').evaluate(el=>!el.hidden),engineName+': terugzetknop zichtbaar op B');
    ok(ha.store.has(DOC)&&doc(ha).device!==bLocal.device,engineName+': B overschrijft de versie in HA niet bij openen');

    // ---- Wijziging op B (serveertijd, via het echte invoerveld) komt op A aan.
    await B.frame.evaluate(()=>{const el=document.getElementById('meal-time');el.value='19:45';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await until(async()=>(await A.plan()).mealTime==='19:45','serveertijd van B komt op A aan');
    ok(true,engineName+': serveertijd van B staat op A');
    ok((await A.plan()).v46NotifyService==='notify.mobile_app_telefoon_a'&&(await A.plan()).v46AlertSent?.['x|fire']===1,engineName+': A houdt zijn eigen meldingsinstellingen en verzonden meldingen');
    ok(await A.frame.evaluate(()=>document.getElementById('meal-time').value)==='19:45',engineName+': invoerveld op A bijgewerkt');

    // ---- Fase op Live op A (Ribeye erop) komt op B aan, ook op het scherm Live van B.
    await A.frame.evaluate(()=>{const b=[...document.querySelectorAll('#v5-nav [data-v5-act="live"],#v5-root [data-v5-act="live"]')][0];if(b)b.click();});
    const ribId=FIXTURE.state.dishes[0].id;
    const onBtn=A.frame.locator('#v5-root [data-v5-act="phase:'+ribId+':cooking"]').first();
    await until(async()=>await onBtn.count(),'knop "erop" voor Ribeye op Live van A');
    await onBtn.click();
    await until(async()=>(await B.plan()).dishes.find(x=>x.id===ribId)?.phase==='cooking','fase van A komt op B aan');
    const rA=(await A.plan()).dishes.find(x=>x.id===ribId),rB=(await B.plan()).dishes.find(x=>x.id===ribId);
    ok(rB.startedAt===rA.startedAt&&Number.isFinite(rB.startedAt),engineName+': starttijd identiek op beide apparaten');

    // ---- Tijdens typen op A wacht de overname tot het veld wordt verlaten.
    // FIXTURE: een zichtbaar tekstveld in de pagina van A heeft de focus (zoals "Kern invoeren" of een opmerking).
    await A.frame.evaluate(()=>{const el=document.createElement('input');el.id='t-typing';el.type='text';el.style.cssText='position:fixed;top:0;left:0;z-index:99999';document.body.append(el);el.focus();});
    ok(await A.frame.evaluate(()=>document.activeElement?.id==='t-typing'),engineName+': A heeft focus in een tekstveld');
    await B.frame.evaluate(()=>{const el=document.getElementById('meal-time');el.value='20:15';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await until(async()=>(await A.status()).includes('zodra je klaar bent met typen'),'A meldt dat de overname wacht');
    ok((await A.plan()).mealTime==='19:45',engineName+': niets overschreven terwijl A typt');
    await A.frame.evaluate(()=>{const el=document.getElementById('t-typing');el.blur();el.remove();});
    await until(async()=>(await A.plan()).mealTime==='20:15','A neemt over na verlaten van het veld');
    ok(true,engineName+': overname na verlaten van het veld');

    // ---- Een oudere schrijfactie overschrijft geen nieuwere versie in HA (kaart, rechtstreeks).
    const current=doc(ha),stale={...JSON.parse(JSON.stringify(current)),updatedAt:current.updatedAt-60000,device:'oudapparaat01'};stale.plan.mealTime='06:00';
    await A.page.evaluate(d=>window.__card._saveSession(d),stale);
    await new Promise(r=>setTimeout(r,400));
    ok(doc(ha).plan.mealTime==='20:15'&&doc(ha).updatedAt===current.updatedAt,engineName+': oudere versie niet opgeslagen in HA');
    // Ongeldige documenten worden geweigerd.
    const before=ha.writes;await A.page.evaluate(()=>window.__card._saveSession({version:1,updatedAt:Date.now(),device:'x',plan:{}}));
    await new Promise(r=>setTimeout(r,200));
    ok(ha.writes===before,engineName+': ongeldig document niet opgeslagen');

    // ---- Terugzetten op B: eigen planning komt terug en gaat ook naar A.
    await B.frame.evaluate(()=>document.getElementById('v518-restore').click());
    await B.frame.locator('.v512-panel [data-v512="ok"]').click();
    await until(async()=>names(await B.plan())==='Spareribs van B','B zet zijn eigen planning terug');
    await until(async()=>names(await A.plan())==='Spareribs van B','teruggezette planning komt op A aan');
    ok(!(await B.local()).before,engineName+': reservekopie na terugzetten opgeruimd');

    // ---- Synchronisatie uit op A: wijzigingen gaan niet meer heen of weer.
    await A.frame.evaluate(()=>{const el=document.getElementById('v518-sync-on');el.checked=false;el.dispatchEvent(new Event('change',{bubbles:true}));});
    const writes=ha.writes;
    await A.frame.evaluate(()=>{const el=document.getElementById('meal-time');el.value='12:00';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await B.frame.evaluate(()=>{const el=document.getElementById('available-from');el.value='15:00';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await until(()=>ha.writes>writes,'B schrijft nog wel');
    await new Promise(r=>setTimeout(r,1200));
    ok(doc(ha).plan.mealTime!=='12:00',engineName+': uit = A stuurt niets naar HA');
    ok((await A.plan()).availableFrom!=='15:00',engineName+': uit = A neemt niets over');
    ok((await A.status()).includes('uit op dit apparaat'),engineName+': status meldt dat synchroniseren uit staat');

    for(const D of [A,B]){
      ok(!D.errors.length,engineName+': geen paginafouten '+D.errors.join(' | '));
      ok(!D.dialogs.length&&!(await D.frame.evaluate(()=>window.__dialogCalls.length)),engineName+': geen pop-up-dialogen');
    }
    await A.context.close();await B.context.close();

    // ---- Openbare website: geen synchronisatie, geen extra opslagsleutel.
    const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    const page=await ctx.newPage(),errs=[];page.on('pageerror',e=>errs.push(String(e)));
    await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html',{waitUntil:'load'});await page.locator('#v5-root').waitFor();
    await page.evaluate(()=>{const el=document.getElementById('meal-time');el.value='18:00';el.dispatchEvent(new Event('input',{bubbles:true}));});
    ok(await page.evaluate(k=>localStorage.getItem(k)===null,LOCAL),engineName+': openbare website schrijft geen bbq-v518-sync-v1');
    ok((await page.evaluate(()=>document.getElementById('v518-sync-status').textContent)).includes('Home Assistant-app'),engineName+': openbare website legt uit dat het in de HA-app werkt');
    ok(await page.evaluate(()=>document.getElementById('v518-sync-on').disabled),engineName+': schakelaar uit op de openbare website');
    ok(!errs.length,engineName+': geen paginafouten op de openbare website');
    await ctx.close();
    console.log('OK v5.18.0 bereiding op twee apparaten: '+engineName);
  }finally{await browser.close();}
}
server.close();
console.log('OK v5.18.0 sync: '+checks+' checks (FIXTURE: nagebootste HA-opslag, geen echte HA-app of iPhone)');

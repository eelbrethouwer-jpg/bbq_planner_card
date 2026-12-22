/* v5.18.2: twee kamado's met één serveertijd op 390 px — welk gerecht bepaalt het moment, klokafwijking en wegvallende MEATERs.
   FIXTURES ONLY (nagebootste HA-host met de echte kaart, nepklok); geen test met echte Home Assistant, MEATER of iPhone. */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile,mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const HOST=`<!doctype html><html lang="nl"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#111"><script type="module">
import '/dist/bbq_planner_card.js';
const IDS={pro:'sensor.meater_probe_00e865be_',plus:'sensor.meater_probe_c7dbf045_'};
window.__states={};window.__connected=true;
const hass=()=>({states:window.__states,connected:window.__connected,callService:async()=>{},
  connection:{sendMessagePromise:async m=>m&&m.type==='history/history_during_period'?{}:{value:null},subscribeMessage:async()=>()=>{}}});
const card=document.createElement('bbq-planner-meater-card');document.body.append(card);card.setConfig({});card.hass=hass();
// FIXTURE: HA keeps last_updated when a value does not change (as HA does). extra = optional fields (last_reported).
window.__set=(probe,values,extra={})=>{
  const t=new Date(Date.now()-2000).toISOString(),s={...window.__states};
  for(const [k,v] of Object.entries(values)){const id=IDS[probe]+k,old=s[id];s[id]={state:String(v),last_updated:old&&old.state===String(v)?old.last_updated:t,last_changed:old&&old.state===String(v)?old.last_changed:t,attributes:{unit_of_measurement:'°C'},...(extra[k]||{})};}
  window.__states=s;card.hass=hass();
};
window.__hass=()=>{card.hass=hass();};
window.__frame=()=>card.querySelector('iframe');
</script></body></html>`;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  if(req.url?.startsWith('/__ha-host')){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(HOST);return;}
  const pathname=decodeURIComponent(new URL(req.url||'/','http://localhost').pathname);
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const START='2026-11-16T15:55:00Z'; // 16:55 in Amsterdam
const KEY='kamado-bereidingsplanner-v1';
const idle=(core,ambient)=>({interne_temperatuur:core,omgevingstemperatuur:ambient,doeltemperatuur:'unavailable',kookstatus:'unavailable',
  kookt:'off',piektemperatuur:'unavailable',resterende_tijd:'unavailable',tijd_verstreken:'unavailable'});
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

async function open(browser,{ha=true}={}){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,
    timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.clock.install({time:new Date(START)});
  const page=await context.newPage(),errors=[],dialogs=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>{dialogs.push(d.message());d.accept();});
  await page.goto(origin+(ha?'/__ha-host':'/dist/BBQ_bereidingsplanner_MEATER_v4.html'),{waitUntil:'load'});
  const frame=()=>ha?page.frames().find(f=>f.url().includes('BBQ_bereidingsplanner')):page.mainFrame();
  await page.waitForFunction(()=>true);
  for(let i=0;i<50&&!(frame()&&await frame().locator('#v5-root').count());i++)await page.waitForTimeout(100);
  const s={context,page,f:frame(),errors,dialogs};
  // Helpers always use the current frame (s.f), also after an iframe reload.
  s.act=async a=>{await s.f.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(120);if(a==='new'){const c=s.f.locator('#v5-root [data-v5-act="new-confirm"]');if(await c.count()){await c.first().click();await page.waitForTimeout(120);}}};
  s.text=sel=>s.f.locator(sel).first().evaluate(el=>el.innerText.replace(/\s+/g,' ').trim());
  s.set=(probe,values,extra)=>page.evaluate(([p,v,e])=>window.__set(p,v,e),[probe,values,extra||{}]);
  s.store=()=>s.f.evaluate(k=>localStorage.getItem(k),KEY);
  s.dishes=async()=>JSON.parse(await s.store()).dishes;
  return s;
}
async function reloadFrame(s){
  // Reload the planner iframe inside the HA host (as the HA app does after switching apps) and wait for the new document.
  await s.page.evaluate(()=>{window.__frame().contentWindow.location.reload();});
  for(let i=0;i<100;i++){
    await s.page.waitForTimeout(100);
    const f=s.page.frames().find(x=>x.url().includes('BBQ_bereidingsplanner')&&!x.isDetached());
    try{if(f&&await f.evaluate(()=>!!document.querySelector('#v5-root')&&document.readyState==='complete')){s.f=f;await s.page.waitForTimeout(150);return f;}}catch(e){}
  }
  throw new Error('iframe not reloaded');
}
async function startSession(s,names){
  await s.act('new');
  for(const n of names){await s.f.locator('[data-v5-recipe="'+n+'"]').click();await s.page.waitForTimeout(80);}
  await s.act('setup');
}
async function goLive(s){await s.act('prep');if(await s.f.locator('#v5-root [data-v5-act="prep-confirm"]').count())await s.act('prep-confirm');await s.act('live');}
async function rise(s,probe='pro',minutes=40){
  // 9.5 → 45.5 °C in 40 min at 121 °C: a reading every 4 minutes (+3.6 °C).
  let core=9.5;
  for(let m=4;m<=minutes;m+=4){await s.context.clock.fastForward('04:00');core+=3.6;await s.set(probe,idle(core.toFixed(1),121));}
  await s.page.waitForTimeout(100);
}
const tick30=async s=>{await s.context.clock.runFor(31000);await s.page.waitForTimeout(80);};

const engines={chromium,webkit},list=(process.env.ENGINES||'chromium,webkit').split(',');
try{
 for(const engineName of list){
  const browser=await engines[engineName].launch({headless:true});
  try{
   const s=await open(browser);
   await s.set('pro',idle('9.5','121'));await s.set('plus',idle('8.0','110'));
   await s.act('new');
   const names=['Ribeye 500 g','Warmgerookte zalm op brioche'];
   for(const n of names){await s.f.locator('[data-v5-recipe="'+n+'"]').click();await s.page.waitForTimeout(80);}
   await s.act('setup');
   await s.f.evaluate(k=>{const p=JSON.parse(localStorage.getItem(k));p.dishes[0].kamado='large';p.dishes[0].meater='pro';p.dishes[1].kamado='small';p.dishes[1].meater='plus';p.mealTime='19:00';p.dateMode='manual';p.date='2026-11-16';localStorage.setItem(k,JSON.stringify(p));},KEY);
   s.f=await reloadFrame(s);
   await goLive(s);
   for(const d of await s.dishes()){await s.f.locator('[data-v5-dishcard="'+d.id+'"] [data-v5-act="phase:'+d.id+':cooking"]').click();await s.page.waitForTimeout(150);}
   let a=9.5,b=8;for(let m=0;m<6;m++){await s.context.clock.fastForward('04:00');a+=3.6;b+=2.4;await s.set('pro',idle(a.toFixed(1),121));await s.set('plus',idle(b.toFixed(1),110));}
   await tick30(s);
   let adjust=await s.text('.v5-tl-adjust');
   ok(/Verwacht klaar \d\d:\d\d .*bepaald door Warmgerookte zalm op brioche, kleine kamado/.test(adjust),engineName+': joint ready time names the deciding dish: '+adjust);
   ok(!/zonder actuele meting/.test(adjust),engineName+': no warning with current readings');
   ok(await s.f.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)<=1,engineName+': no horizontal overflow');
   // FIXTURE: beide thermometers melden een tijdstip 7 minuten in de toekomst.
   const future=await s.page.evaluate(()=>new Date(Date.now()+7*60000).toISOString());
   const ahead={interne_temperatuur:{state:'40',attributes:{unit_of_measurement:'°C'},last_changed:future,last_updated:future}};
   await s.set('pro',idle('40','121'),ahead);await s.set('plus',idle('30','110'),ahead);await tick30(s);
   const id=(await s.dishes())[0].id,card=await s.text('[data-v5-dishcard="'+id+'"]');
   ok(/klokafwijking, de meting ligt ongeveer \d+ min in de toekomst/.test(card)&&/— °C/.test(card),engineName+': clock deviation is explained on the card: '+card);
   adjust=await s.text('.v5-tl-adjust');
   ok(/zonder actuele meting voor Ribeye 500 g en Warmgerookte zalm op brioche/.test(adjust),engineName+': joint time warns about blind dishes: '+adjust);
   // FIXTURE: beide thermometers vallen weg.
   await s.set('pro',idle('unavailable','unavailable'));await s.set('plus',idle('unavailable','unavailable'));
   await s.context.clock.fastForward('12:00');await s.page.evaluate(()=>window.__hass());await tick30(s);
   const gone=await s.text('[data-v5-dishcard="'+id+'"]');
   ok(/Kerntemperatuur niet beschikbaar/.test(gone)&&/verouderd: meting \d+ min oud/.test(gone),engineName+': lost sensor is shown as old: '+gone);
   ok(/zonder actuele meting/.test(await s.text('.v5-tl-adjust')),engineName+': warning stays');
   ok(s.errors.length===0,engineName+': no page errors '+s.errors);
   await s.context.close();
  }finally{await browser.close();}
 }
 console.log('PASS v5.18.2 twee kamado\'s ('+list.join(', ')+'): '+checks+' controles');
}finally{server.close();}

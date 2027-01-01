/* v5.20.2: a delay on one dish moves the expected times of the dish waiting for it on the same kamado (Playwright, Chromium + WebKit, 390 px).
   FIXTURES ONLY: the public planner with a fake browser clock and edited recipe dishes; no Home Assistant, MEATER or iPhone test. */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url||'/','http://localhost').pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/dist/BBQ_bereidingsplanner_MEATER_v4.html';
const KEY='kamado-bereidingsplanner-v1';
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

// Large kamado: Ribeye 14:00–15:00, then Warmgerookte zalm op brioche (waiting). Small kamado: Krieltjes. Everything serves at 16:00.
async function run(browser,name,{second,grate2='rvs'}){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.clock.install({time:new Date('2026-11-16T12:00:00Z')}); // 13:00 in Amsterdam
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url,{waitUntil:'load'});
  const act=async a=>{await page.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(120);};
  await act('new');
  if(await page.locator('#v5-root [data-v5-act="new-confirm"]').count())await act('new-confirm');
  for(const n of ['Ribeye 500 g','Warmgerookte zalm op brioche','Krieltjes']){await page.locator('[data-v5-recipe="'+n+'"]').click();await page.waitForTimeout(80);}
  await page.evaluate(({key,second,grate2})=>{
    const s=JSON.parse(localStorage.getItem(key));
    s.date='2026-11-16';s.mealTime='16:00';s.availableFrom='12:00';
    const set=(re,kamado,fixedStart,cook,grate)=>Object.assign(s.dishes.find(d=>re.test(d.name)),
      {kamado,mode:'manual',fixedStart,cook,rest:0,method:'indirect',grate,grill:150});
    set(/Ribeye/,'large','14:00',60,'rvs');
    set(/zalm/,'large',second[0],second[1],grate2);
    set(/Krieltjes/,'small','15:00',60,'rvs');
    const raw=JSON.stringify(s);
    // The open page must not write its own copy back while leaving.
    const real=Storage.prototype.setItem;real.call(localStorage,key,raw);Storage.prototype.setItem=function(k,v){if(k!==key)real.call(this,k,v)};
  },{key:KEY,second,grate2});
  await page.reload({waitUntil:'load'});
  const dishes=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).dishes,KEY);
  const id=re=>dishes.find(d=>re.test(d.name)).id;
  await act('setup');await act('prep');if(await page.locator('[data-v5-act="prep-confirm"]').count())await act('prep-confirm');await act('live');
  // The first dish goes on 30 minutes late (14:30 instead of 14:00).
  await context.clock.fastForward('01:30:00');await page.waitForTimeout(100);
  await page.locator('[data-v5-dishcard="'+id(/Ribeye/)+'"] [data-v5-act="phase:'+id(/Ribeye/)+':cooking"]').click();await page.waitForTimeout(150);
  const saved=await page.evaluate(k=>localStorage.getItem(k),KEY);
  await context.clock.runFor(31000);await page.waitForTimeout(80);
  const row=await page.locator('[data-v5-act="card:'+id(/zalm/)+'"]').first().getAttribute('aria-label');
  const card=await page.locator('.v5-together').first().evaluate(el=>el.innerText.replace(/\s+/g,' ').trim());
  ok(await page.evaluate(k=>localStorage.getItem(k),KEY)===saved,name+': showing the expectation never writes');
  return {context,page,errors,act,row,card};
}
const times=row=>row.match(/verwacht (\d\d:\d\d)–(\d\d:\d\d)/).slice(1).join('–');

try{
  for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await engine.launch({headless:true});
    try{
      // 1. Back to back: 30 minutes delay moves the waiting dish, the joint serve time and (only after a tap) the plan.
      let s=await run(browser,name,{second:['15:00',60]});
      ok(times(s.row)==='15:30–16:30',name+': waiting dish moves 30 min: '+s.row);
      ok(/Samen serveren: verwacht 16:30/.test(s.card)&&/30 min later dan gepland \(16:00\)/.test(s.card),name+': joint time moves: '+s.card);
      ok(/Grote kamado · Warmgerookte zalm op brioche/.test(s.card)&&/wacht op Ribeye 500 g/.test(s.card),name+': card says why: '+s.card);
      const plan=()=>s.page.evaluate(k=>{const x=JSON.parse(localStorage.getItem(k));return x.mealTime},KEY);
      await s.act('adjust-open');
      ok(await plan()==='16:00',name+': opening the proposal changes nothing');
      // The proposal rounds up to whole 5 minutes; the few seconds of the fixture clock may tip it over.
      const apply=s.page.locator('#v5-root [data-v5-act^="adjust-apply:"]'),to=(await apply.getAttribute('data-v5-act')).slice('adjust-apply:'.length);
      ok(to==='16:30'||to==='16:35',name+': proposal follows the waiting dish: '+to);
      await apply.click();await s.page.waitForTimeout(150);
      ok(await plan()===to,name+': the plan changes after confirming');
      ok(s.errors.length===0,name+': no page errors '+s.errors.join(' | '));
      await s.context.close();
      // 2. Enough room between the two: the delay is absorbed.
      s=await run(browser,name,{second:['15:40',20]});
      ok(times(s.row)==='15:40–16:00',name+': room in the plan absorbs the delay: '+s.row);
      await s.context.close();
      // 3. Planned side by side on the grill: no waiting, nothing moves.
      s=await run(browser,name,{second:['14:30',90]});
      ok(times(s.row)==='14:30–16:00',name+': overlapping dishes stay: '+s.row);
      await s.context.close();
      // 4. Other grate: the planned changeover (10 min) is kept after the first dish comes off.
      s=await run(browser,name,{second:['15:10',50],grate2:'cast'});
      ok(times(s.row)==='15:40–16:30',name+': changeover kept: '+s.row);
      await s.context.close();
    }finally{await browser.close();}
  }
  console.log('v5202-uitloop-doorschuiven: '+checks+' checks OK');
}finally{server.close();}

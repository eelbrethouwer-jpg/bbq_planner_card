/* v5.22.0: a wrong tap on Live can be undone without losing the start time (Playwright, Chromium + WebKit, 390 px).
   FIXTURES ONLY: the public planner with a fake browser clock; no Home Assistant, MEATER or iPhone test. */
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
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

async function run(browser,name){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.clock.install({time:new Date('2026-11-16T09:00:00Z')}); // 10:00 in Amsterdam
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url,{waitUntil:'load'});
  const act=async a=>{await page.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(80);};
  await act('new');
  if(await page.locator('#v5-root [data-v5-act="new-confirm"]').count())await act('new-confirm');
  for(const n of ['Ribeye 500 g','Krieltjes']){await page.locator('[data-v5-recipe="'+n+'"]').click();await page.waitForTimeout(80);}
  await act('setup');await act('prep');if(await page.locator('[data-v5-act="prep-confirm"]').count())await act('prep-confirm');await act('live');
  const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
  const first=await state(),id=first.dishes.find(d=>/Ribeye/.test(d.name)).id,serve=first.mealTime;
  const other=JSON.stringify(first.dishes.find(d=>d.id!==id));
  const dish=async()=>(await state()).dishes.find(d=>d.id===id);
  const card=page.locator('[data-v5-dishcard="'+id+'"]');
  const open=async(step,why)=>{const s=await state(),key=s.date+'|'+id+':'+step;
    ok(!s.v46Done[key]&&!s.v5Actual?.[key],name+': '+step+' is open again '+why);
    const box=page.locator('[data-v5-check="'+key+'"]');if(await box.count())ok(!(await box.first().isChecked()),name+': '+step+' unchecked '+why);};
  const core=async v=>{await act('manual-open:'+id);const f=card.locator('[data-v5-manual-form="core:'+id+'"]');
    await f.locator('input').fill(v);await f.locator('button[type="submit"]').click();await page.waitForTimeout(80);};
  const fits=async why=>ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),name+': no horizontal overflow '+why);
  ok(await card.locator('[data-v5-act="undo:'+id+'"]').count()===0,name+': nothing to undo before the start');

  await act('phase:'+id+':cooking');const started=(await dish()).startedAt;
  await context.clock.fastForward('20:00');await core('40');
  await context.clock.fastForward('25:00');await act('phase:'+id+':resting');
  await fits('with the undo button');
  await act('undo:'+id);let d=await dish();
  ok(d.phase==='cooking'&&d.startedAt===started&&d.restAt===null,name+': back on the grill with the original start');
  ok(d.manual.points.length===1,name+': core reading kept');
  ok(/op BBQ 45 min/.test(await card.innerText()),name+': card counts from the original start');
  await open('off','after undoing rest');

  await act('phase:'+id+':resting');const restAt=(await dish()).restAt;
  await context.clock.fastForward('10:00');await act('phase:'+id+':done');await act('undo:'+id);d=await dish();
  ok(d.phase==='resting'&&d.restAt===restAt&&d.doneAt===null&&d.startedAt===started,name+': ready is undone to resting');
  await open('serve','after undoing ready');

  // "Planning aanpassen": resting or ready back to the grill keeps start time and readings.
  const choose=async value=>{await act('planning');const el=page.locator('#dishes [data-id="'+id+'"] [data-field="phase"]');
    await el.evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));},value);
    await page.locator('#v5-back').click();await page.waitForTimeout(80);};
  await choose('cooking');d=await dish();
  ok(d.phase==='cooking'&&d.startedAt===started&&d.manual.points.length===1,name+': planning keeps start and readings (resting)');
  await open('off','via planning');
  await act('phase:'+id+':resting');await act('phase:'+id+':done');await choose('cooking');d=await dish();
  ok(d.startedAt===started&&d.manual.points.length===1,name+': planning keeps start and readings (ready)');
  await open('serve','via planning');

  // Back to "not started" asks first.
  const before=JSON.stringify(await state());
  await act('undo:'+id);ok(JSON.stringify(await state())===before,name+': the first tap erases nothing');
  await fits('with the confirmation');
  await act('undo-cancel');ok(JSON.stringify(await state())===before,name+': cancel changes nothing');
  await act('undo:'+id);await act('undo-confirm:'+id);d=await dish();
  ok(d.phase==='waiting'&&d.startedAt===null&&d.manual===undefined,name+': not started again, no start time');
  await open('on','after undoing the start');
  await context.clock.fastForward('15:00');await act('phase:'+id+':cooking');
  ok((await dish()).startedAt>=started+70*60000,name+': a new start uses the current time');
  const last=await state();
  ok(last.mealTime===serve&&JSON.stringify(last.dishes.find(x=>x.id!==id))===other,name+': serve time and other dish unchanged');

  // No rest time: ready goes back to the grill.
  await page.evaluate(({key,id})=>{const s=JSON.parse(localStorage.getItem(key));s.dishes.find(d=>d.id===id).rest=0;
    const raw=JSON.stringify(s),real=Storage.prototype.setItem;real.call(localStorage,key,raw);
    Storage.prototype.setItem=function(k,v){if(k!==key)real.call(this,k,v)};},{key:KEY,id});
  await page.reload({waitUntil:'load'});
  if(await page.locator('#v5-root').getAttribute('data-screen')!=='live')await page.locator('#v5-nav [data-v5-act="live"]').click();
  const again=(await dish()).startedAt;
  await act('phase:'+id+':done');await act('undo:'+id);d=await dish();
  ok(d.phase==='cooking'&&d.startedAt===again,name+': without rest, ready is undone to the grill');
  await open('off','without rest');
  ok(errors.length===0,name+': no page errors '+errors.join(' | '));
  await context.close();
}

try{
  for(const name of engines){
    const browser=await {chromium,webkit}[name].launch({headless:true});
    try{await run(browser,name);}finally{await browser.close();}
  }
  console.log('PASS v5.22.0 verkeerde tik terugdraaien: '+checks+' checks, '+engines.join('+')+' (FIXTURES)');
}finally{server.close();}

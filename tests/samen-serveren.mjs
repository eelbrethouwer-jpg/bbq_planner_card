/* "Samen serveren" card on Live: expected joint serve time over both kamados (Playwright, Chromium + WebKit, 390 px).
   FIXTURES ONLY: the public planner with a fake browser clock and recipe dishes; no Home Assistant, MEATER or iPhone test.
   Optional: SCREENSHOTS_DIR=<dir> writes 390 px screenshots per engine. */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile,mkdir} from 'node:fs/promises';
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

async function open(browser,names){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.clock.install({time:new Date('2026-11-16T12:00:00Z')}); // 13:00 in Amsterdam
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url,{waitUntil:'load'});
  const act=async a=>{await page.locator('#v5-root [data-v5-act="'+a+'"]').first().click();await page.waitForTimeout(120);};
  await act('new');
  if(await page.locator('#v5-root [data-v5-act="new-confirm"]').count())await act('new-confirm');
  for(const n of names){await page.locator('[data-v5-recipe="'+n+'"]').click();await page.waitForTimeout(80);}
  await act('setup');
  const goLive=async()=>{await act('prep');if(await page.locator('[data-v5-act="prep-confirm"]').count())await act('prep-confirm');await act('live');};
  const store=()=>page.evaluate(k=>localStorage.getItem(k),KEY);
  const text=sel=>page.locator(sel).first().evaluate(el=>el.innerText.replace(/\s+/g,' ').trim());
  const tick=async()=>{await context.clock.runFor(31000);await page.waitForTimeout(80);};
  return {context,page,errors,act,goLive,store,text,tick};
}

try{
  for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await engine.launch({headless:true});
    try{
      // 1. Two kamados: joint time, per kamado, follows reality, never writes.
      const s=await open(browser,['Ribeye 500 g','Krieltjes']);
      await s.goLive();
      let card=await s.text('.v5-together');
      ok(/Samen serveren: verwacht \d\d:\d\d/.test(card),name+': joint time shown: '+card);
      ok(/op tijd voor \d\d:\d\d/.test(card),name+': untouched plan is on time: '+card);
      ok(/Grote kamado · Ribeye 500 g/.test(card)&&/Kleine kamado · Krieltjes/.test(card),name+': one line per kamado: '+card);
      const planned=card.match(/verwacht (\d\d:\d\d)/)[1];
      // Ribeye goes on the grill far too late: the joint time moves, the small kamado waits.
      const dishes=JSON.parse(await s.store()).dishes,rib=dishes.find(d=>/Ribeye/.test(d.name));
      await s.context.clock.fastForward('06:30:00');await s.page.waitForTimeout(100);
      await s.page.locator('[data-v5-dishcard="'+rib.id+'"] [data-v5-act="phase:'+rib.id+':cooking"]').click();await s.page.waitForTimeout(150);
      const saved=await s.store();
      await s.tick();
      card=await s.text('.v5-together');
      const later=card.match(/verwacht (\d\d:\d\d)/)[1];
      ok(later>planned&&/min later dan gepland/.test(card),name+': late start moves the joint time '+planned+' → '+later+': '+card);
      ok(/bepaalt de tijd/.test(await s.text('.v5-together li[data-v5-lane="large"]')),name+': large kamado decides');
      ok(/min eerder klaar; warm houden|bijna tegelijk/.test(await s.text('.v5-together li[data-v5-lane="small"]')),name+': small kamado waits: '+card);
      ok(await s.store()===saved,name+': the card never writes');
      ok(await s.page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)<=1,name+': no horizontal overflow');
      if(process.env.SCREENSHOTS_DIR){
        await mkdir(process.env.SCREENSHOTS_DIR,{recursive:true});
        await s.page.locator('.v5-together').screenshot({path:path.join(process.env.SCREENSHOTS_DIR,name+'-samen-serveren.png')});
      }
      ok(s.errors.length===0,name+': no page errors '+s.errors.join(' | '));
      await s.context.close();
      // 2. One kamado only: nothing to combine, no card.
      const one=await open(browser,['Ribeye 500 g']);await one.goLive();
      ok(await one.page.locator('.v5-together').count()===0,name+': no card with one kamado');
      ok(one.errors.length===0,name+': no page errors '+one.errors.join(' | '));
      await one.context.close();
    }finally{await browser.close();}
  }
  console.log('samen-serveren: '+checks+' checks OK');
}finally{server.close();}

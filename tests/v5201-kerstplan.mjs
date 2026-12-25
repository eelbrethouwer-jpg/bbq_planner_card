/* v5.20.1 Kerstdiner met één tik laden (Playwright, Chromium + WebKit; 390 px). Nagebootste browserklok; geen Home Assistant, MEATER of echte iPhone. */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import * as pw from 'playwright';
const root=process.cwd(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url||'/','http://localhost').pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/dist/BBQ_bereidingsplanner_MEATER_v4.html',KEY='kamado-bereidingsplanner-v1';
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
for(const name of engines){
  const browser=await pw[name].launch(process.env.CHROME_PATH&&name==='chromium'?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox']}:{});
  const open=async at=>{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
    await page.clock.install({time:new Date(at)});await page.goto(url);await page.waitForSelector('#v5-root [data-v5-act="new"]');
    return {context,page,errors};
  };
  const button='#v5-root [data-v5-act="kerst"]';
  for(const other of ['2026-12-24T13:00:00Z','2026-12-26T13:00:00Z']){const a=await open(other);assert.equal(await a.page.locator(button).count(),0,name+': geen kerstregel op '+other);await a.context.close();}
  const {context,page,errors}=await open('2026-12-25T13:30:00Z');
  const before=await page.evaluate(k=>localStorage.getItem(k),KEY);
  assert.ok((await page.locator(button).boundingBox()).height>=44,name+': tikdoel');
  await page.locator(button).tap();await page.getByText('Annuleren',{exact:true}).last().tap();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),before,name+': annuleren wijzigt niets');
  await page.locator(button).tap();await page.getByText('Ja, planning laden',{exact:true}).tap();
  await page.getByText('Start live BBQ-sessie').waitFor();
  const s=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),KEY));
  assert.deepEqual([s.date,s.v46Starter,s.mealTime,s.v46Dessert,s.v46MultiServe],['2026-12-25','17:00','18:00','19:00',true]);
  assert.deepEqual(s.dishes.map(d=>[d.kamado,d.fixedStart,d.meater]),[['large','15:20','plus'],['large','15:40','pro'],['small','16:50','none'],['small','17:25','none'],['large','18:25','none']]);
  await page.getByText('Start live BBQ-sessie').tap();await page.locator('nav button:visible',{hasText:'Vandaag'}).first().tap();
  assert.equal(await page.locator(button).count(),0,name+': regel weg na laden');
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT});
  await page.reload();await page.waitForTimeout(300);
  assert.equal(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),KEY)).dishes.length,5,name+': blijft na herladen');
  assert.deepEqual(errors,[],name+': geen paginafouten');
  await context.close();await browser.close();console.log('PASS v5.20.1 kerstplan '+name);
}
server.close();

/* v5.15.x "Zoeken bij 'Kies je gerechten'" (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: de ingebouwde voorbeeldrecepten; geen echte gebruikersdata. Bewijst: zoeken is hoofdletter- en accentongevoelig
   ("maiskolven" vindt "Maïskolven"), meerdere woorden hoeven niet aaneen te staan ("zalm brioche"), een zoekterm zonder
   resultaat toont een duidelijke melding met de zoekterm (zonder HTML-injectie), en zoeken verandert de opgeslagen planning niet.
   BBQ_ENGINES=chromium beperkt de engines. */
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
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

try{
 for(const [engineName,engine] of [['chromium',chromium],['webkit',webkit]].filter(([n])=>(process.env.BBQ_ENGINES||'chromium,webkit').split(',').includes(n))){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html',{waitUntil:'load'});
   await page.locator('#v5-root').waitFor();
   await page.locator('#v5-root [data-v5-act="new"]').first().click();await page.waitForTimeout(150);
   const c=page.locator('#v5-root [data-v5-act="new-confirm"]');if(await c.count()){await c.first().click();await page.waitForTimeout(150);}
   const names=()=>page.locator('#v5-recipe-list [data-v5-recipe]').evaluateAll(els=>els.map(e=>e.dataset.v5Recipe));
   const search=async t=>{await page.locator('#v5-search').fill(t);await page.waitForTimeout(60);return names();};
   const all=await names();ok(all.length>=10,engineName+': alle voorbeeldrecepten zichtbaar ('+all.length+')');
   const before=await page.evaluate(()=>Object.entries(localStorage).sort().map(e=>e.join('=')).join('\n'));
   assert.deepEqual(await search('MAISKOLVEN'),['Maïskolven']);checks++;
   assert.deepEqual(await search('maïskolven'),['Maïskolven']);checks++;
   assert.deepEqual(await search('zalm brioche'),['Warmgerookte zalm op brioche']);checks++;
   assert.deepEqual(await search('brioche zalm'),['Warmgerookte zalm op brioche']);checks++;
   ok((await search('  pulled  ')).includes('Pulled pork op brood'),engineName+': spaties rond de zoekterm');
   ok((await search('ribeye')).every(n=>/ribeye/i.test(n))&&(await names()).length>=1,engineName+': gewone zoekterm werkt nog');
   await search('<img src=x onerror=alert(1)>');
   ok((await names()).length===0&&await page.locator('#v5-recipe-list .v5-empty').innerText().then(t=>t.includes('Geen recepten gevonden voor')),engineName+': melding bij geen resultaat');
   ok(await page.locator('#v5-recipe-list img').count()===0,engineName+': zoekterm wordt niet als HTML gerenderd');
   assert.equal((await search('')).length,all.length);checks++;
   ok(await page.evaluate(()=>Object.entries(localStorage).sort().map(e=>e.join('=')).join('\n'))===before,engineName+': opslag onveranderd door zoeken');
   ok(errors.length===0,engineName+': geen scriptfouten '+errors.join('|'));
   await context.close();console.log(engineName+': ok');
  }finally{await browser.close();}
 }
 console.log('v5.15.x keuze zoeken: '+checks+' controles geslaagd');
}finally{server.close();}

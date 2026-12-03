/* v5.15.x "Boodschappenlijst: geen dubbele regels zonder hoeveelheid" (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: twee gerechten met verzonnen ingrediëntenregels (TESTRECEPT). Bewijst: een regel zonder hoeveelheid
   die in meerdere gerechten voorkomt ("zout", "Zout") staat één keer op de lijst, regels met hoeveelheid worden nog steeds
   opgeteld en geschaald naar het aantal personen, en de opslag van de planning verandert niet door het tonen van de lijst.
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
const KEY='kamado-bereidingsplanner-v1';
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

try{
 for(const [engineName,engine] of [['chromium',chromium],['webkit',webkit]].filter(([n])=>(process.env.BBQ_ENGINES||'chromium,webkit').split(',').includes(n))){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   const load=async()=>{await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html',{waitUntil:'load'});await page.locator('#v5-root').waitFor();await page.waitForTimeout(150);};
   await load();
   await page.locator('#v5-root [data-v5-act="new"]').first().click();await page.waitForTimeout(150);
   const c=page.locator('#v5-root [data-v5-act="new-confirm"]');if(await c.count()){await c.first().click();await page.waitForTimeout(150);}
   for(const n of ['Bavette','Kippenpoten']){await page.locator('[data-v5-recipe="'+n+'"]').click();await page.waitForTimeout(100);}
   const st=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),KEY));
   st.v45People=8;st.v45Base=4;
   st.dishes[0].name='TESTRECEPT A';st.dishes[0].recipeIngredients='500 g bavette\n1 el olie\nzout\nPeper\nzout';
   st.dishes[1].name='TESTRECEPT B';st.dishes[1].recipeIngredients='400 g kipdijfilet\n1 el olie\nZout\npeper';
   await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify(st)]);
   await load();
   const stored=await page.evaluate(k=>localStorage.getItem(k),KEY);
   const items=(await page.locator('#v45-shopping label span').allTextContents()).map(t=>t.replace(/\s+/g,' ').trim());
   const count=re=>items.filter(t=>re.test(t)).length;
   ok(count(/(^| )zout/i)===1,engineName+': "zout" staat één keer op de lijst: '+JSON.stringify(items));
   ok(count(/(^| )peper/i)===1,engineName+': "peper" staat één keer op de lijst');
   ok(items.some(t=>/^2 ?el olie/.test(t)||/^4 el olie/.test(t)),engineName+': olie met hoeveelheid is opgeteld en geschaald (8 personen, basis 4): '+items.join('|'));
   ok(items.some(t=>/^1[.]?000 g bavette/.test(t)),engineName+': hoeveelheid geschaald naar personen');
   ok(items.length===5,engineName+': precies 5 regels ('+items.length+')');
   ok(await page.evaluate(k=>localStorage.getItem(k),KEY)===stored,engineName+': opslag onveranderd door het tonen van de lijst');
   ok(errors.length===0,engineName+': geen scriptfouten '+errors.join('|'));
   await context.close();console.log(engineName+': ok');
  }finally{await browser.close();}
 }
 console.log('v5.15.x boodschappen: '+checks+' controles geslaagd');
}finally{server.close();}

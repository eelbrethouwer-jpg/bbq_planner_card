/* v5.15.x "Zoeken in je eigen receptenbibliotheek" (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: eigen recepten met duidelijk gemarkeerde testnamen in kamado-recipe-book-v1 (geen echte gebruikersdata).
   Bewijst: zoekveld verborgen bij lege bibliotheek, filter op naam/categorie/methode (accent- en hoofdletterongevoelig),
   teller "x van y", melding bij geen resultaat, opslag byte-gelijk na zoeken, zoekterm blijft bij herrender, acties
   (Plannen) werken op het gefilterde resultaat. BBQ_ENGINES=chromium beperkt de engines. */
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
const RECIPE_KEY='kamado-recipe-book-v1';
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};
const FIXTURE=[
  {name:'TESTRECEPT Ribeye Café',category:'rund',method:'combo',grill:120,cook:60,core:'54',rest:10,kamado:'large'},
  {name:'TESTRECEPT Pulled Pork',category:'varken',method:'indirect',grill:120,cook:600,core:'95',rest:30,kamado:'large'},
  {name:'TESTRECEPT Zalm op plank',category:'vis',method:'indirect',grill:180,cook:25,core:'52',rest:0,kamado:'small'},
  {name:'TESTRECEPT Kip <b>vet</b>',category:'gevogelte',method:'indirect',grill:200,cook:60,core:'74',rest:10,kamado:'small'}
];

async function open(browser,seed){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  if(seed)await context.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(k,v);sessionStorage.setItem('seeded','1');}},[RECIPE_KEY,JSON.stringify(seed)]);
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html',{waitUntil:'load'});
  await page.locator('#v5-root').waitFor();
  await page.locator('#v5-nav [data-v5-act="recipes"]').click();
  await page.waitForTimeout(150);
  return {context,page,errors};
}

try{
 for(const [engineName,engine] of [['chromium',chromium],['webkit',webkit]].filter(([n])=>(process.env.BBQ_ENGINES||'chromium,webkit').split(',').includes(n))){
  const browser=await engine.launch({headless:true});
  try{
   // 1. Lege bibliotheek: geen zoekveld, wel de oude lege melding.
   {const {context,page,errors}=await open(browser,null);
    ok(await page.locator('#library-search-wrap').isHidden(),engineName+': zoekveld verborgen bij lege bibliotheek');
    ok((await page.locator('#library-items').innerText()).includes('Nog geen eigen recepten'),engineName+': lege melding blijft');
    ok(errors.length===0,engineName+': geen scriptfouten (leeg) '+errors.join('|'));
    await context.close();}
   // 2. Gevulde bibliotheek.
   {const {context,page,errors}=await open(browser,FIXTURE);
    const box=page.locator('#library-search');
    ok(await box.isVisible(),engineName+': zoekveld zichtbaar bij eigen recepten');
    const bb=await box.boundingBox();ok(bb&&bb.height>=40&&bb.x>=0&&bb.x+bb.width<=390,engineName+': zoekveld past op 390 px en is tikbaar');
    const names=()=>page.locator('#library-items .library-item h4').allInnerTexts();
    ok((await names()).length===4,engineName+': alle 4 zichtbaar zonder zoekterm');
    const before=await page.evaluate(k=>localStorage.getItem(k),RECIPE_KEY);
    await box.fill('pulled');await page.waitForTimeout(50);
    assert.deepEqual(await names(),['TESTRECEPT Pulled Pork']);checks++;
    ok((await page.locator('#library-search-status').innerText()).trim()==='1 van 4 eigen recepten',engineName+': teller 1 van 4');
    ok(Number(await page.locator('#library-count').innerText())===4,engineName+': totaalaantal in kop blijft 4');
    await box.fill('CAFE');await page.waitForTimeout(50);
    assert.deepEqual(await names(),['TESTRECEPT Ribeye Café']);checks++; // accent- en hoofdletterongevoelig
    await box.fill('vis');await page.waitForTimeout(50);
    assert.deepEqual(await names(),['TESTRECEPT Zalm op plank']);checks++; // categorie
    await box.fill('→');await page.waitForTimeout(50);
    assert.deepEqual(await names(),['TESTRECEPT Ribeye Café']);checks++; // methode
    await box.fill('testrecept pork');await page.waitForTimeout(50);
    assert.deepEqual(await names(),['TESTRECEPT Pulled Pork']);checks++; // meerdere woorden = alle moeten passen
    await box.fill('<b>');await page.waitForTimeout(50);
    ok(await page.locator('#library-items .library-item h4 b').count()===0,engineName+': HTML in recept wordt geen markup');
    await box.fill('bestaatniet');await page.waitForTimeout(50);
    ok((await page.locator('#library-items').innerText()).includes('Geen eigen recept gevonden'),engineName+': melding bij geen resultaat');
    ok(await page.locator('#library-items [data-library-action]').count()===0,engineName+': geen acties bij geen resultaat');
    ok(await page.evaluate(k=>localStorage.getItem(k),RECIPE_KEY)===before,engineName+': opslag byte-gelijk na zoeken');
    // zoekterm blijft staan bij herrender (bv. na wijziging van de bibliotheek) en Plannen werkt op het resultaat
    await box.fill('zalm');await page.waitForTimeout(50);
    await page.locator('#library-items [data-library-action="use"]').click();await page.waitForTimeout(150);
    ok(await page.locator('#library-search').inputValue()==='zalm',engineName+': zoekterm blijft na renderen');
    const plan=JSON.parse(await page.evaluate(()=>localStorage.getItem('kamado-bereidingsplanner-v1')));
    ok(plan.dishes.some(d=>d.name==='TESTRECEPT Zalm op plank'),engineName+': Plannen op gefilterd resultaat voegt het juiste gerecht toe');
    await page.locator('#v5-nav [data-v5-act="recipes"]').click();await page.waitForTimeout(150);
    await box.fill('');await page.waitForTimeout(50);
    ok((await names()).length===4&&(await page.locator('#library-search-status').innerText()).trim()==='',engineName+': wissen toont alles weer');
    ok(errors.length===0,engineName+': geen scriptfouten '+errors.join('|'));
    await context.close();}
   console.log(engineName+': ok');
  }finally{await browser.close();}
 }
 console.log('v5.15.x bibliotheek zoeken: '+checks+' controles geslaagd');
}finally{server.close();}

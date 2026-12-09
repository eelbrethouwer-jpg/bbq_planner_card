/* v5.16.0 uitwisseling (sinds v5.17.0 ook plaats/categorie) met de Familie Planner (Playwright, Chromium + WebKit; 390 px).
   FIXTURES ONLY: de echte planner met een gezaaide planning en voorraadkast; geen netwerk naar de Familie Planner,
   geen Home Assistant, MEATER of echte iPhone.
   Toetst: een #fh-voorraad=-link toont een bevestiging in de pagina (geen window-dialoog), Annuleren laat de opslag
   byte-gelijk, Overnemen vervangt de voorraadkast (kg -> g, l -> ml, pak/stuk -> stuks, samenvoegen, opschonen, max. 120),
   de link verdwijnt uit de adresbalk, een beschadigde link verandert niets, "Kopieer voorraad" levert tekst die de
   Familie Planner kan plakken, en er worden geen netwerkverzoeken buiten de eigen oorsprong gedaan. */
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
const FIXTURE=JSON.parse(await readFile(path.join(root,'tests/fixtures/v570-session.json'),'utf8'));
const PLAN='kamado-bereidingsplanner-v1';
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};
const enc=o=>Buffer.from(JSON.stringify(o),'utf8').toString('base64url');
const PAYLOAD={v:1,kind:'pantry',source:'familie-planner',items:[
  {name:'Krieltjes',quantity:1.5,unit:'kg'},{name:'Halfvolle melk',quantity:2,unit:'pak'},{name:'Olijfolie',quantity:0.75,unit:'l'},
  {name:'krieltjes',quantity:250,unit:'g'},{name:'<b>Zout</b>',quantity:1,unit:null},{name:'',quantity:3},{name:'Rub',quantity:-1,unit:'g'},
  {name:'Eieren',quantity:6,unit:'stuk'}]};

async function open(browser,hash=''){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.addInitScript(()=>{window.__dialogCalls=[];window.__clip=null;
    window.confirm=(...a)=>{window.__dialogCalls.push('confirm:'+a[0]);return false};
    window.alert=(...a)=>{window.__dialogCalls.push('alert:'+a[0])};
    window.prompt=(...a)=>{window.__dialogCalls.push('prompt:'+a[0]);return null};
    try{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__clip=t;}}});}catch(e){}});
  await context.addInitScript(([k,plan])=>{if(!sessionStorage.getItem('__seeded')){localStorage.setItem(k,JSON.stringify(plan));sessionStorage.setItem('__seeded','1');}},
    [PLAN,{...FIXTURE.state,v46Pantry:[{name:'Houtskool',qty:2,unit:'stuks'},{name:'BBQ-saus',qty:250,unit:'ml'}]}]);
  const page=await context.newPage(),errors=[],dialogs=[],foreign=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
  page.on('request',r=>{const u=r.url();if(!u.startsWith(origin)&&!u.startsWith('data:')&&!u.startsWith('blob:'))foreign.push(u);});
  await context.route(u=>!String(u).startsWith(origin),r=>r.abort());
  await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html?v=5.18.0'+hash,{waitUntil:'load'});
  await page.locator('#v5-root').waitFor();
  return {context,page,errors,dialogs,foreign};
}
const pantry=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).v46Pantry,PLAN);

const ENGINES=[['chromium',chromium],['webkit',webkit]].filter(([n])=>!process.env.BROWSERS||process.env.BROWSERS.split(',').includes(n));
for(const [engineName,engine] of ENGINES){
  const browser=await engine.launch();
  try{
    // 1. Annuleren: niets verandert, link weg uit de adresbalk
    {
      const s=await open(browser,'#fh-voorraad='+enc(PAYLOAD));
      const panel=s.page.locator('.v512-panel');await panel.waitFor();
      ok((await panel.textContent()).includes('Voorraad overnemen uit de Familie Planner?'),engineName+': bevestiging zichtbaar');
      ok((await panel.textContent()).includes('5 producten'),engineName+': 5 geldige producten na opschonen/samenvoegen');
      ok((await panel.textContent()).includes('(2 producten) wordt vervangen'),engineName+': huidige voorraad genoemd');
      const before=await s.page.evaluate(k=>localStorage.getItem(k),PLAN);
      await panel.locator('[data-v512="cancel"]').click();await s.page.waitForTimeout(150);
      ok(await s.page.evaluate(k=>localStorage.getItem(k),PLAN)===before,engineName+': Annuleren laat opslag byte-gelijk');
      ok(!(await s.page.evaluate(()=>location.hash)),engineName+': link uit de adresbalk gehaald');
      ok(!s.dialogs.length&&!(await s.page.evaluate(()=>window.__dialogCalls.length)),engineName+': geen window-dialogen');
      ok(!s.errors.length,engineName+': geen paginafouten: '+s.errors.join(' | '));
      await s.context.close();
    }
    // 2. Overnemen: vervangt en converteert
    {
      const s=await open(browser,'#fh-voorraad='+enc(PAYLOAD));
      const panel=s.page.locator('.v512-panel');await panel.waitFor();
      await panel.locator('[data-v512="ok"]').click();await s.page.waitForTimeout(150);
      const p=await pantry(s.page);
      ok(Array.isArray(p),engineName+': voorraad is een lijst');
      ok(p.length===5,engineName+': 5 producten');
      ok(p.some(x=>x.name==='Krieltjes'&&x.qty===1750&&x.unit==='g'),engineName+': kg -> g en samengevoegd met 250 g');
      ok(p.some(x=>x.name==='Olijfolie'&&x.qty===750&&x.unit==='ml'),engineName+': l -> ml');
      ok(p.some(x=>x.name==='Halfvolle melk'&&x.qty===2&&x.unit==='stuks'),engineName+': pak -> stuks');
      ok(p.some(x=>x.name==='Zout'&&x.unit==='stuks')&&!p.some(x=>/[<>]/.test(x.name)),engineName+': HTML uit namen gehaald, geen eenheid -> stuks');
      ok(!p.some(x=>x.name==='Houtskool'),engineName+': oude voorraad vervangen');
      // overleeft herladen (opgeslagen in de bestaande planner-opslag)
      await s.page.reload({waitUntil:'load'});await s.page.locator('#v5-root').waitFor();
      ok((await pantry(s.page)).length===5,engineName+': na herladen behouden');
      ok(!(await s.page.locator('.v512-panel').count()),engineName+': geen nieuwe vraag na herladen');
      // kopiëren voor de Familie Planner
      await s.page.evaluate(()=>document.getElementById('v516-pantry-copy').click());await s.page.waitForTimeout(100);
      const clip=await s.page.evaluate(()=>window.__clip);
      ok(clip&&clip.split('\n')[0]==='1.750 g Krieltjes',engineName+': kopieertekst in Nederlandse notatie: '+clip);
      ok(!s.errors.length,engineName+': geen paginafouten: '+s.errors.join(' | '));
      ok(!s.foreign.length,engineName+': geen verzoeken buiten de eigen oorsprong: '+s.foreign.join(' '));
      await s.context.close();
    }
    // 3. Beschadigde link en verkeerd soort: niets verandert
    for(const bad of ['#fh-voorraad=%%%','#fh-voorraad=bm9n','#fh-voorraad='+enc({v:1,kind:'shopping',items:[{name:'x',quantity:1}]})]){
      const s=await open(browser,bad);await s.page.waitForTimeout(300);
      ok(!(await s.page.locator('.v512-panel').count()),engineName+': geen bevestiging bij '+bad.slice(0,30));
      ok((await pantry(s.page)).length===2,engineName+': voorraad ongewijzigd bij '+bad.slice(0,30));
      ok(!s.errors.length,engineName+': geen paginafouten');
      await s.context.close();
    }
  }finally{await browser.close();}
  console.log('OK v5.17.0 Familie Planner-uitwisseling: '+engineName);
}
server.close();
console.log('checks: '+checks);

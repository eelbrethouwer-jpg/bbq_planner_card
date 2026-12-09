/* v5.17.0 voorraad zoals in de Familie Planner (Playwright, Chromium + WebKit; 390 en 320 px).
   FIXTURES ONLY: de echte planner met een gezaaide planning en voorraadkast; geen netwerk naar een echte Familie Planner,
   geen Home Assistant, MEATER of echte iPhone.
   Toetst: oude voorraad zonder plaats/categorie laadt (voorraadkast + categorie op naam, opslag niet herschreven),
   bewaarplaats-chips filteren, kruiden & rubs als categorie, toevoegen met plaats en categorie, −/＋ per product (bij 0 weg),
   een link uit de Familie Planner met plaats/categorie/origin, onthouden adres na bevestigen (niet na Annuleren),
   "Ophalen uit Familie Planner" navigeert naar <adres>/#/naar-bbq, geen adres -> instelling open, ongeldig adres geweigerd,
   geen horizontale overloop, geen window-dialogen en geen verzoeken buiten de eigen oorsprong (behalve de bewuste navigatie). */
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
const FAMILY='https://gezin.fixture.invalid';
let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;};
const enc=o=>Buffer.from(JSON.stringify(o),'utf8').toString('base64url');
const OLD=[{name:'Houtskool',qty:2,unit:'stuks'},{name:'Paprikapoeder',qty:50,unit:'g'},{name:'Krieltjes',qty:500,unit:'g'}];
const PAYLOAD={v:1,kind:'pantry',source:'familie-planner',origin:FAMILY,items:[
  {name:'Brisket',quantity:2.5,unit:'kg',location:'vriezer',category:'vlees & vis'},
  {name:'Zeezout',quantity:1,unit:'pak',location:'voorraadkast',category:'houdbaar'},
  {name:'Halfvolle melk',quantity:2,unit:'pak',location:'koelkast',category:'zuivel'},
  {name:'Krieltjes',quantity:1,unit:'kg',location:'koelkast',category:'groente & fruit'},
  {name:'Krieltjes',quantity:500,unit:'g',location:'voorraadkast',category:'groente & fruit'},
  {name:'Iets',quantity:1,unit:null,location:'zolder',category:'raar'}]};

async function open(browser,{hash='',width=390,pantry=OLD,extra={}}={}){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Amsterdam',locale:'nl-NL',serviceWorkers:'block'});
  await context.addInitScript(()=>{window.__dialogCalls=[];
    window.confirm=(...a)=>{window.__dialogCalls.push('confirm:'+a[0]);return false};
    window.alert=(...a)=>{window.__dialogCalls.push('alert:'+a[0])};
    window.prompt=(...a)=>{window.__dialogCalls.push('prompt:'+a[0]);return null};});
  await context.addInitScript(([k,plan])=>{if(!sessionStorage.getItem('__seeded')){localStorage.setItem(k,JSON.stringify(plan));sessionStorage.setItem('__seeded','1');}},
    [PLAN,{...FIXTURE.state,v46Pantry:pantry,...extra}]);
  const page=await context.newPage(),errors=[],dialogs=[],foreign=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
  page.on('request',r=>{const u=r.url();if(!u.startsWith(origin)&&!u.startsWith('data:')&&!u.startsWith('blob:'))foreign.push(u);});
  await context.route(u=>!String(u).startsWith(origin),r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>fixture</title>'}));
  await page.goto(origin+'/dist/BBQ_bereidingsplanner_MEATER_v4.html?v=5.18.0'+hash,{waitUntil:'load'});
  await page.locator('#v5-root').waitFor();
  return {context,page,errors,dialogs,foreign};
}
const state=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),PLAN);
const run=(page,fn,arg)=>page.evaluate(fn,arg);
// Het voorraadblok staat in een ingeklapte sectie van de v5-schil; we bedienen de echte knoppen via de DOM.
const click=(page,sel)=>page.evaluate(s=>document.querySelector(s).click(),sel);
const listText=page=>page.evaluate(()=>document.getElementById('v46-pantry-list').textContent);

const ENGINES=[['chromium',chromium],['webkit',webkit]].filter(([n])=>!process.env.BROWSERS||process.env.BROWSERS.split(',').includes(n));
for(const [engineName,engine] of ENGINES){
  const browser=await engine.launch();
  try{
    // 1. Oude voorraad: laadt met standaardplaats en categorie op naam; opslag ongewijzigd; chips en groepen.
    {
      const s=await open(browser);
      const before=await s.page.evaluate(k=>localStorage.getItem(k),PLAN);
      const t=await listText(s.page);
      ok(/Houtskool & hout/.test(t)&&/Kruiden & rubs/.test(t)&&/Groente & fruit/.test(t),engineName+': groepen brandstof, kruiden, groente: '+t.slice(0,160));
      ok(await run(s.page,()=>[...document.querySelectorAll('[data-v517-loc]')].map(b=>b.textContent).join('|'))==='Alles (3)|🧊 Koelkast (0)|❄️ Vriezer (0)|🥫 Voorraadkast (3)|Overig (0)',engineName+': chips met aantallen');
      ok(await s.page.evaluate(k=>localStorage.getItem(k),PLAN)===before,engineName+': laden herschrijft de opslag niet');
      await click(s.page,'[data-v517-loc="koelkast"]');
      ok(/Niets in deze bewaarplaats/.test(await listText(s.page)),engineName+': filter koelkast leeg');
      ok(await run(s.page,()=>document.getElementById('v517-pantry-loc').value)==='koelkast',engineName+': toevoegen volgt gekozen plaats');
      // toevoegen in de koelkast met automatische categorie; daarna kruiden handmatig
      await run(s.page,()=>{const $=id=>document.getElementById(id);$('v46-pantry-name').value='Spareribs';$('v46-pantry-qty').value='1200';$('v46-pantry-unit').value='g';$('v46-pantry-add').click();});
      await run(s.page,()=>{const $=id=>document.getElementById(id);$('v46-pantry-name').value='Mijn huisblend';$('v46-pantry-qty').value='3';$('v46-pantry-unit').value='el';$('v517-pantry-loc').value='voorraadkast';$('v517-pantry-cat').value='kruiden & rubs';$('v46-pantry-add').click();});
      let p=(await state(s.page)).v46Pantry;
      ok(p.some(x=>x.name==='Spareribs'&&x.loc==='koelkast'&&x.cat==='vlees & vis'&&x.qty===1200),engineName+': spareribs in koelkast, vlees & vis');
      ok(p.some(x=>x.name==='Mijn huisblend'&&x.loc==='voorraadkast'&&x.cat==='kruiden & rubs'),engineName+': eigen blend als kruiden & rubs');
      ok(p.find(x=>x.name==='Paprikapoeder').cat==='kruiden & rubs',engineName+': oude paprikapoeder krijgt kruiden & rubs');
      // −/＋: g per 100, stuks per 1; bij 0 weg
      await click(s.page,'[data-v517-loc="alles"]');
      const idx=async n=>(await state(s.page)).v46Pantry.findIndex(x=>x.name===n);
      await click(s.page,`[data-v517-step="1"][data-v517-i="${await idx('Paprikapoeder')}"]`);
      ok((await state(s.page)).v46Pantry.find(x=>x.name==='Paprikapoeder').qty===150,engineName+': ＋ bij gram = 100 erbij');
      await click(s.page,`[data-v517-step="-1"][data-v517-i="${await idx('Houtskool')}"]`);
      ok((await state(s.page)).v46Pantry.find(x=>x.name==='Houtskool').qty===1,engineName+': − bij stuks = 1 eraf');
      await click(s.page,`[data-v517-step="-1"][data-v517-i="${await idx('Houtskool')}"]`);
      ok(!(await state(s.page)).v46Pantry.some(x=>x.name==='Houtskool'),engineName+': bij 0 uit de voorraad');
      ok(!s.errors.length,engineName+': geen paginafouten: '+s.errors.join(' | '));
      ok(!s.foreign.length,engineName+': geen externe verzoeken');
      await s.context.close();
    }
    // 2. Ophalen zonder adres: instelling gaat open, geen navigatie; ongeldig adres geweigerd; geldig adres bewaard.
    {
      const s=await open(browser);
      await click(s.page,'#v517-sync');await s.page.waitForTimeout(100);
      ok(await run(s.page,()=>document.getElementById('v517-sync-setup').open),engineName+': zonder adres opent de instelling');
      ok(s.page.url().startsWith(origin),engineName+': geen navigatie zonder adres');
      await run(s.page,()=>{document.getElementById('v517-family-url').value='javascript:alert(1)';document.getElementById('v517-family-save').click();});
      ok(!(await state(s.page)).v517FamilyUrl,engineName+': javascript:-adres geweigerd');
      await run(s.page,()=>{document.getElementById('v517-family-url').value='gezin.fixture.invalid/';document.getElementById('v517-family-save').click();});
      ok((await state(s.page)).v517FamilyUrl===FAMILY,engineName+': adres zonder https aangevuld en bewaard');
      await Promise.all([s.page.waitForURL(u=>String(u).startsWith(FAMILY)),click(s.page,'#v517-sync')]);
      ok(s.page.url()===FAMILY+'/#/naar-bbq',engineName+': Ophalen opent <adres>/#/naar-bbq: '+s.page.url());
      ok(!s.dialogs.length,engineName+': geen window-dialogen');
      await s.context.close();
    }
    // 3. Link uit de Familie Planner met plaats/categorie/origin; Annuleren onthoudt niets, Overnemen wel.
    {
      const s=await open(browser,{hash:'#fh-voorraad='+enc(PAYLOAD)});
      const panel=s.page.locator('.v512-panel');await panel.waitFor();
      ok((await panel.textContent()).includes('6 producten'),engineName+': 6 producten (krieltjes per plaats apart)');
      await panel.locator('[data-v512="cancel"]').click();await s.page.waitForTimeout(150);
      ok(!(await state(s.page)).v517FamilyUrl,engineName+': Annuleren onthoudt geen adres');
      await s.context.close();
    }
    {
      const s=await open(browser,{hash:'#fh-voorraad='+enc(PAYLOAD)});
      const panel=s.page.locator('.v512-panel');await panel.waitFor();
      await panel.locator('[data-v512="ok"]').click();await s.page.waitForTimeout(150);
      const st=await state(s.page),p=st.v46Pantry;
      ok(st.v517FamilyUrl===FAMILY,engineName+': adres van de Familie Planner onthouden');
      ok(p.length===6,engineName+': 6 producten');
      ok(p.some(x=>x.name==='Brisket'&&x.loc==='vriezer'&&x.cat==='vlees & vis'&&x.qty===2500&&x.unit==='g'),engineName+': brisket in vriezer, kg -> g');
      ok(p.some(x=>x.name==='Zeezout'&&x.cat==='kruiden & rubs'),engineName+': zeezout naar kruiden & rubs (naam gaat voor houdbaar)');
      ok(p.some(x=>x.name==='Halfvolle melk'&&x.loc==='koelkast'&&x.cat==='zuivel'),engineName+': melk koelkast/zuivel');
      ok(p.filter(x=>x.name==='Krieltjes').map(x=>x.loc+':'+x.qty).sort().join(',')==='koelkast:1000,voorraadkast:500',engineName+': krieltjes per plaats');
      ok(p.some(x=>x.name==='Iets'&&x.loc==='voorraadkast'&&x.cat==='overig'),engineName+': onbekende plaats/categorie -> voorraadkast/overig');
      ok(!p.some(x=>x.name==='Houtskool'),engineName+': Familie Planner is leidend: oude voorraad vervangen');
      ok(/gezin\.fixture\.invalid/.test(await run(s.page,()=>document.getElementById('v517-sync-status').textContent)),engineName+': status noemt het adres');
      ok(!s.errors.length,engineName+': geen paginafouten: '+s.errors.join(' | '));
      ok(!s.foreign.length,engineName+': geen externe verzoeken');
      await s.context.close();
    }
    // 4. Een origin met rommel wordt niet onthouden.
    {
      const s=await open(browser,{hash:'#fh-voorraad='+enc({...PAYLOAD,origin:'javascript:alert(1)'})});
      const panel=s.page.locator('.v512-panel');await panel.waitFor();
      await panel.locator('[data-v512="ok"]').click();await s.page.waitForTimeout(150);
      ok(!(await state(s.page)).v517FamilyUrl,engineName+': ongeldige origin niet onthouden');
      await s.context.close();
    }
    // 5. Smal scherm: geen horizontale overloop in het voorraadblok.
    for(const width of [390,320]){
      const s=await open(browser,{width,extra:{v517FamilyUrl:FAMILY}});
      await s.page.locator('[data-v5-act="more"]').first().click();
      await run(s.page,()=>{let el=document.getElementById('v517-pantry');while(el){if(el.tagName==='DETAILS')el.open=true;el=el.parentElement;}
        for(const d of document.querySelectorAll('#v517-pantry details'))d.open=true;document.getElementById('v517-pantry').scrollIntoView();});
      await s.page.waitForTimeout(150);
      const over=await run(s.page,()=>{const a=document.getElementById('v517-pantry'),r=a.getBoundingClientRect();
        return {w:r.width,right:r.right,iw:innerWidth,area:r.width>0&&r.right<=innerWidth+1,doc:document.documentElement.scrollWidth<=innerWidth+1,items:[...a.querySelectorAll('.v517-item,.v517-chip,button,select,input')].filter(e=>e.getBoundingClientRect().width>0).every(e=>e.getBoundingClientRect().right<=Math.min(innerWidth,r.right)+1)};});
      ok(over.area&&over.doc&&over.items,engineName+' '+width+' px: geen horizontale overloop '+JSON.stringify(over));
      if(engineName==='chromium'&&process.env.SHOT)await s.page.locator('#v517-pantry').screenshot({path:`/tmp/v5170-${width}.png`});
      await s.context.close();
    }
  }finally{await browser.close();}
  console.log('OK v5.17.0 voorraad: '+engineName);
}
server.close();
console.log('checks: '+checks);

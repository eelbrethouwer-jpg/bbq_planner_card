/* "Al gerealiseerd" verwerking. FIXTURES ONLY: nagebootste GitHub-bron en wachtrij, geen cockpit of starter. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {verwerker,volgende,weergave,kaartHtml,bestandsopslag,scopeHash} from '../agent/cockpit-al-gerealiseerd/kern.mjs';
import {githubBron} from '../agent/cockpit-al-gerealiseerd/github.mjs';

const voorbeeld=JSON.parse(fs.readFileSync(new URL('../agent/cockpit-al-gerealiseerd/voorbeeld-27.json',import.meta.url)));
const REPO=voorbeeld.repo,CHECKS=['html-javascript','mobile-browser'];
const beleid={checks:{[REPO]:CHECKS},reviewers:['codex','eigenaar']};
const kopie=x=>structuredClone(x);
const bron=(o={})=>({
  mainSha:async()=>o.main??voorbeeld.commit_sha,
  bevat:async(r,kop,v)=>!(o.bevatNiet||[]).some(([a,b])=>a===kop&&b===v),
  pr:async()=>o.pr===undefined?{merged:true,base:'main',merge_sha:voorbeeld.pr.merge_sha,bestanden:voorbeeld.bestanden}:o.pr,
  bestandSha:async(r,ref,p)=>o.sha?o.sha(ref,p):'blob-'+p,
  release:async()=>o.release===undefined?{draft:false}:o.release,
  checks:async()=>o.checks??CHECKS.map(naam=>({naam,uitslag:'success'})),
});
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alg-'));
let n=0;
function opzet({bronOpties,historie=true,extra={}}={}){
  const pad=path.join(dir,'staat'+(n++)+'.json'),opslag=bestandsopslag(pad);
  const basis={repo:REPO,soort:'werk',opdracht:voorbeeld.scope};
  opslag.schrijf({opdrachten:[
    ...(historie?[{...basis,besluit_id:'B15',opdrachtnummer:15,status:'AFGEROND',pr:78}]:[]),
    {...basis,besluit_id:voorbeeld.besluit_id,opdrachtnummer:27,poging:voorbeeld.poging,status:'IN_UITVOERING',besluit:{go_op:'FIXTURE'},...extra},
    {...basis,besluit_id:'B28',opdrachtnummer:28,status:'WACHT',opdracht:'Iets anders'},
  ]});
  const maak=(b=bron(bronOpties))=>verwerker({opslag,bron:b,beleid});
  return {opslag,maak,v:maak(),o:()=>opslag.lees().opdrachten.find(x=>x.opdrachtnummer===27),next:()=>volgende(opslag.lees(),REPO)?.opdrachtnummer??null};
}
let tests=0;const test=async(naam,fn)=>{try{await fn();tests++;}catch(e){console.error('FAAL: '+naam);throw e;}};

await test('#27 al gerealiseerd en #28 kan starten',async()=>{
  const t=opzet();assert.equal(t.next(),null);
  assert.equal((await t.v.meld(kopie(voorbeeld))).uitkomst,'AL_GEREALISEERD');
  assert.equal(t.next(),28);
  assert.deepEqual(t.o().besluit,{go_op:'FIXTURE'});
  const w=weergave(t.opslag.lees());
  assert.deepEqual(w.historie.map(k=>k.opdrachtnummer),[15,27]);
  const k=w.historie[1];
  assert.equal(k.release,'v5.19.0');assert.equal(k.pr,78);assert.equal(k.eerder_besluit,'B15');
  assert.match(kaartHtml(k),/Al gerealiseerd/);
  assert.doesNotMatch(kaartHtml({...k,scope:'<img onerror=1>'}),/<img/);
});
await test('alleen de melding van Claude is niet genoeg',async()=>{
  const t=opzet({historie:false});
  assert.equal((await t.v.meld(kopie(voorbeeld))).uitkomst,'REVIEW_NODIG');
  assert.equal(t.next(),28,'wachtrij is vrij, opdracht blijft open');
  const hash=t.o().melding_sha256;
  assert.equal((await t.v.review(voorbeeld.besluit_id,{melding_sha256:hash,oordeel:'akkoord',reviewer:'claude'})).uitkomst,'GENEGEERD');
  assert.equal((await t.v.review(voorbeeld.besluit_id,{melding_sha256:'0',oordeel:'akkoord',reviewer:'codex'})).uitkomst,'GENEGEERD');
  assert.equal((await t.v.review(voorbeeld.besluit_id,{melding_sha256:hash,oordeel:'akkoord',reviewer:'codex'})).uitkomst,'AL_GEREALISEERD');
});
await test('gedeeltelijk gerealiseerd',async()=>{
  const gevallen=[[m=>m.eisen.push({eis:'Melding op telefoon',status:'deels',bewijs:'ontbreekt'}),'akkoord','REVIEW_NODIG'],
    [m=>m.beperkingen[0].raakt_scope=true,'deels','REVIEW_NODIG'],[m=>m.beperkingen[0].raakt_scope=true,'akkoord','AL_GEREALISEERD']];
  for(const [wijzig,oordeel,verwacht] of gevallen){
    const t=opzet(),m=kopie(voorbeeld);wijzig(m);
    assert.equal((await t.v.meld(m)).uitkomst,'REVIEW_NODIG');
    assert.equal((await t.v.review(m.besluit_id,{melding_sha256:t.o().melding_sha256,oordeel,reviewer:'codex'})).uitkomst,verwacht);
  }
});
const onjuist={
  'commit niet op main':{bevatNiet:[[voorbeeld.commit_sha,voorbeeld.commit_sha]]},
  'bewijs zonder de PR':{bevatNiet:[[voorbeeld.commit_sha,voorbeeld.pr.merge_sha]]},
  'PR bestaat niet':{pr:null},
  'PR niet gemerged':{pr:{merged:false,base:'main',merge_sha:voorbeeld.pr.merge_sha,bestanden:voorbeeld.bestanden}},
  'vreemde bestanden':{pr:{merged:true,base:'main',merge_sha:voorbeeld.pr.merge_sha,bestanden:['x']}},
  'bestand ontbreekt':{sha:()=>null},
  'verouderd':{main:'a'.repeat(40),sha:(ref,p)=>ref+p},
  'geen release':{release:null},
  'conceptrelease':{release:{draft:true}},
  'release zonder PR':{bevatNiet:[['v5.19.0',voorbeeld.pr.merge_sha]]},
  'CI rood':{checks:[{naam:CHECKS[0],uitslag:'success'},{naam:CHECKS[1],uitslag:'failure'}]},
  'CI ontbreekt':{checks:[]},
};
await test('onjuist of verouderd bewijs, ook niet te overrulen met review',async()=>{
  for(const [naam,bronOpties] of Object.entries(onjuist)){
    const t=opzet({bronOpties});
    assert.equal((await t.v.meld(kopie(voorbeeld))).uitkomst,'REVIEW_NODIG',naam);
    assert.ok(t.o().redenen.hard.length,naam);
    assert.equal((await t.v.review(voorbeeld.besluit_id,{melding_sha256:t.o().melding_sha256,oordeel:'akkoord',reviewer:'codex'})).uitkomst,'REVIEW_NODIG',naam);
  }
});
await test('ongeldige of afwijkende melding',async()=>{
  for(const wijzig of [m=>m.releaseakkoord=true,m=>m.commit_sha='5cd6f49',m=>m.bestanden=['../x'],m=>{m.scope='Andere scope';m.scope_sha256=scopeHash(m.scope);},m=>m.repo='a/b',m=>delete m.tests]){
    const t=opzet(),m=kopie(voorbeeld);wijzig(m);
    assert.equal((await t.v.meld(m)).uitkomst,'REVIEW_NODIG');
    weergave(t.opslag.lees()).review.forEach(kaartHtml);
  }
  const t=opzet(),m=kopie(voorbeeld);m.tests='kapot';await t.v.meld(m);
  assert.match(kaartHtml(weergave(t.opslag.lees()).review[0]),/ongeldige melding/);
});
await test('dubbele, gelijktijdige en vertraagde melding',async()=>{
  const t=opzet();
  const [a,b]=await Promise.all([t.v.meld(kopie(voorbeeld)),t.v.meld(kopie(voorbeeld))]);
  assert.deepEqual([a.uitkomst,b.uitkomst].sort(),['AL_GEREALISEERD','GENEGEERD']);
  assert.equal(t.o().verloop.filter(x=>x.wat==='al gerealiseerd').length,1);
  const laat=kopie(voorbeeld);laat.eisen[0].status='nee';
  assert.equal((await t.v.meld(laat)).uitkomst,'GENEGEERD');assert.equal(t.o().status,'AL_GEREALISEERD');
  for(const extra of [{poging:'NIEUWE-POGING'},{status:'PR_GEREED'},{status:'INGETROKKEN'},{soort:'release'}]){
    const u=opzet({extra});
    assert.equal((await u.v.meld(kopie(voorbeeld))).uitkomst,'GENEGEERD');
    assert.equal(u.o().status,extra.status??'IN_UITVOERING');
  }
});
await test('ingetrokken tijdens de controle',async()=>{
  const t=opzet();
  t.v.ontvang(kopie(voorbeeld));
  const bezig=t.v.beoordeel(voorbeeld.besluit_id);
  const s=t.opslag.lees();s.opdrachten[1].status='INGETROKKEN';t.opslag.schrijf(s);
  assert.equal((await bezig).uitkomst,'GENEGEERD');assert.equal(t.o().status,'INGETROKKEN');
});
await test('herstart en GitHub-storing',async()=>{
  const t=opzet();
  const stuk={...bron(),mainSha:async()=>{throw new Error('HTTP 503');}};
  await assert.rejects(t.maak(stuk).meld(kopie(voorbeeld)),/503/);
  assert.equal(t.o().status,'IN_UITVOERING');assert.equal(t.next(),null);
  assert.deepEqual((await t.maak().herstel()).map(r=>r.uitkomst),['AL_GEREALISEERD']);
  assert.deepEqual(await t.maak().herstel(),[]);
  assert.equal(t.next(),28);
});
await test('gewone bouw- en releaseopdrachten blijven ongemoeid',async()=>{
  for(const soort of ['werk','release']){
    const t=opzet({extra:{soort}}),voor=JSON.stringify(t.opslag.lees());
    assert.deepEqual(await t.v.herstel(),[]);
    assert.equal(JSON.stringify(t.opslag.lees()),voor);assert.equal(t.next(),null);
  }
});
await test('GitHub-bron: 404 is onbewezen, andere fouten gaan door',async()=>{
  const leeg=githubBron(async()=>null);
  assert.equal(await leeg.pr(REPO,1),null);assert.equal(await leeg.bevat(REPO,'a','b'),false);
  await assert.rejects(async()=>leeg.pr('../x',1),/ongeldige repository/);
  await assert.rejects(githubBron(async()=>{throw new Error('HTTP 503');}).release(REPO,'v1'),/503/);
});
fs.rmSync(dir,{recursive:true,force:true});
console.log('cockpit-al-gerealiseerd: '+tests+' scenario\'s OK');

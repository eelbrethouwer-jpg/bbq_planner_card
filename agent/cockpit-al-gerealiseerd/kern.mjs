// Eindmelding "Al gerealiseerd": controle, verwerking en weergave. Geen netwerk; GitHub komt via `bron`.
// Uitgangspunt: een melding van Claude is een bewering. Alles wat kan, wordt opnieuw opgehaald.
// Er wordt hier nooit iets gemerged, getagd, uitgebracht, gestart of goedgekeurd.
import {createHash} from 'node:crypto';
import fs from 'node:fs';

export const SCHEMA='aio-al-gerealiseerd/1';
const SHA=/^[0-9a-f]{40}$/;
const sha256=t=>createHash('sha256').update(t).digest('hex');
export const scopeHash=t=>sha256(String(t).normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().toLowerCase());
const stabiel=v=>Array.isArray(v)?'['+v.map(stabiel).join(',')+']'
  :v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stabiel(v[k])).join(',')+'}':JSON.stringify(v);
export const meldingHash=m=>sha256(stabiel(m));

/* ---------- vorm ---------- */
const VELDEN=['schema','besluit_id','opdrachtnummer','poging','repo','scope','scope_sha256','commit_sha','pr','release','bestanden','eisen','tests','beperkingen'];
const tekst=v=>typeof v==='string'&&v.trim().length>0;
const lijst=v=>Array.isArray(v)&&v.length<=200;
export function vormfouten(m){
  if(!m||typeof m!=='object'||Array.isArray(m))return ['geen object'];
  const f=[];
  // Onbekende velden weigeren: een melding kan zo geen goedkeuring of status meesmokkelen.
  for(const k of Object.keys(m))if(!VELDEN.includes(k))f.push('onbekend veld '+k);
  if(m.schema!==SCHEMA)f.push('schema');
  for(const k of ['besluit_id','poging','repo','scope'])if(!tekst(m[k]))f.push(k);
  if(!Number.isInteger(m.opdrachtnummer))f.push('opdrachtnummer');
  if(!SHA.test(m.commit_sha||''))f.push('commit_sha');
  if(tekst(m.scope)&&m.scope_sha256!==scopeHash(m.scope))f.push('scope_sha256 hoort niet bij scope');
  if(!m.pr||!Number.isInteger(m.pr.nummer)||!SHA.test(m.pr.merge_sha||''))f.push('pr');
  if(m.release!==null&&!tekst(m.release?.tag))f.push('release (tag of null)');
  if(!lijst(m.bestanden)||!m.bestanden.length||!m.bestanden.every(p=>tekst(p)&&!p.startsWith('/')&&!p.split('/').includes('..')&&!/[?#%]/.test(p)))f.push('bestanden');
  if(!lijst(m.eisen)||!m.eisen.length||!m.eisen.every(e=>e&&tekst(e.eis)&&['ja','deels','nee'].includes(e.status)&&tekst(e.bewijs)))f.push('eisen');
  if(!lijst(m.tests)||!m.tests.length||!m.tests.every(t=>t&&tekst(t.naam)&&tekst(t.bestand)&&['geslaagd','mislukt','niet_uitgevoerd'].includes(t.resultaat)&&tekst(t.omgeving)))f.push('tests');
  if(!lijst(m.beperkingen)||!m.beperkingen.every(b=>b&&tekst(b.tekst)&&typeof b.raakt_scope==='boolean'))f.push('beperkingen');
  return f;
}

/* ---------- bewijs ----------
   hard = bewijs klopt niet; ook een review kan dat niet wegnemen.
   zacht = verwijzingen kloppen, maar een mens of Codex moet de inhoud beoordelen.
   Fouten van `bron` (netwerk, rate limit) worden doorgegeven: dan verandert er niets. */
export async function controleer(m,opdracht,staat,bron,beleid){
  const hard=[],zacht=[];
  if(m.repo!==opdracht.repo)hard.push('andere repository dan het besluit');
  if(m.opdrachtnummer!==opdracht.opdrachtnummer)hard.push('ander opdrachtnummer');
  if(m.scope_sha256!==scopeHash(opdracht.opdracht))hard.push('scope wijkt af van het besluit');
  const eisenChecks=beleid.checks?.[opdracht.repo];
  if(!eisenChecks?.length)zacht.push('geen verplichte CI-controles ingesteld voor deze repository');
  const main=await bron.mainSha(m.repo);
  if(!await bron.bevat(m.repo,main,m.commit_sha))hard.push('commit '+m.commit_sha.slice(0,7)+' staat niet op main');
  const pr=await bron.pr(m.repo,m.pr.nummer);
  if(!pr)hard.push('PR #'+m.pr.nummer+' bestaat niet');
  else{
    if(!pr.merged||pr.base!=='main')hard.push('PR #'+m.pr.nummer+' is niet naar main gemerged');
    if(pr.merge_sha!==m.pr.merge_sha)hard.push('merge-SHA van de PR klopt niet');
    else if(!await bron.bevat(m.repo,m.commit_sha,pr.merge_sha))hard.push('bewijscommit bevat de PR niet');
    if(!m.bestanden.some(p=>pr.bestanden.includes(p)))hard.push('geen enkel bewijsbestand hoort bij de PR');
  }
  for(const p of new Set([...m.bestanden,...m.tests.map(t=>t.bestand)])){
    const toen=await bron.bestandSha(m.repo,m.commit_sha,p),nu=await bron.bestandSha(m.repo,main,p);
    if(!toen)hard.push('bestand ontbreekt op bewijscommit: '+p);
    else if(toen!==nu)hard.push('verouderd bewijs, sindsdien gewijzigd op main: '+p);
  }
  if(m.release){
    const r=await bron.release(m.repo,m.release.tag);
    if(!r||r.draft)hard.push('release '+m.release.tag+' is niet gepubliceerd');
    else if(!await bron.bevat(m.repo,m.release.tag,m.pr.merge_sha))hard.push('release '+m.release.tag+' bevat de PR niet');
  }
  const runs=await bron.checks(m.repo,m.commit_sha);
  for(const naam of eisenChecks||[]){
    const r=runs.filter(x=>x.naam===naam);
    if(!r.length||r.some(x=>x.uitslag!=='success'))hard.push('CI-controle niet groen op bewijscommit: '+naam);
  }
  if(m.tests.some(t=>t.resultaat==='mislukt'))hard.push('gemelde test is mislukt');
  if(!m.tests.some(t=>t.resultaat==='geslaagd'))zacht.push('geen geslaagde test gemeld');
  for(const e of m.eisen)if(e.status!=='ja')hard.push('eis '+e.status+' gerealiseerd: '+e.eis);
  for(const b of m.beperkingen)if(b.raakt_scope)zacht.push('beperking raakt de opdracht: '+b.tekst);
  // Automatisch afronden kan alleen als de cockpit zelf al weet dat precies deze scope met deze PR is geleverd.
  const eerder=staat.opdrachten.find(o=>o!==opdracht&&o.repo===opdracht.repo&&o.status==='AFGEROND'
    &&o.pr===m.pr.nummer&&scopeHash(o.opdracht)===m.scope_sha256);
  if(!eerder)zacht.push('geen eerder afgeronde opdracht met dezelfde scope en PR; onafhankelijke review nodig');
  return {hard,zacht,main,eerder:eerder?.besluit_id??null};
}

/* ---------- opslag: één schrijver, atomair ---------- */
export function bestandsopslag(pad){
  return {
    lees:()=>JSON.parse(fs.readFileSync(pad,'utf8')),
    schrijf(s){
      const tmp=pad+'.tmp',fd=fs.openSync(tmp,'w',0o600);
      try{fs.writeFileSync(fd,JSON.stringify(s,null,1));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
      fs.renameSync(tmp,pad);
    },
  };
}

/* ---------- verwerking ----------
   Staat: {opdrachten:[{besluit_id,opdrachtnummer,poging,repo,soort,opdracht,status,pr?,besluit?,verloop?}]}
   Elke wijziging is lees → wijzig → schrijf zonder await ertussen. */
export function verwerker({opslag,bron,beleid,nu=()=>new Date().toISOString()}){
  const muteer=fn=>{const s=opslag.lees(),uit=fn(s);opslag.schrijf(s);return uit;};
  const zoek=(s,id)=>s.opdrachten.find(o=>o.besluit_id===id);
  const noteer=(o,wat,extra={})=>(o.verloop??=[]).push({op:nu(),wat,...extra});

  // Stap 1: melding vastleggen vóór de controle, zodat een herstart haar niet kwijtraakt.
  function ontvang(m){
    const fouten=vormfouten(m);
    return muteer(s=>{
      const o=zoek(s,m?.besluit_id);
      if(!o)return {uitkomst:'GENEGEERD',reden:'onbekend besluit'};
      const hash=meldingHash(m);
      const weiger=reden=>{noteer(o,'melding genegeerd',{reden,melding_sha256:hash});return {uitkomst:'GENEGEERD',reden};};
      if(o.melding_sha256===hash)return weiger('dubbele melding');
      if(o.status!=='IN_UITVOERING')return weiger('te laat: status is '+o.status);
      if(o.soort!=='werk')return weiger('alleen opdrachten van soort werk');
      if(m.poging!==o.poging)return weiger('hoort bij een andere uitvoering');
      if(o.openstaand)return weiger('er staat al een melding open');
      if(fouten.length){
        Object.assign(o,{status:'REVIEW_NODIG',melding:m,melding_sha256:hash,redenen:{hard:fouten.map(f=>'ongeldige melding: '+f),zacht:[]}});
        noteer(o,'review nodig');return {uitkomst:'REVIEW_NODIG'};
      }
      o.openstaand=m;noteer(o,'melding ontvangen',{melding_sha256:hash});
      return {uitkomst:'ONTVANGEN'};
    });
  }

  // Stap 2: controleren en in één schrijfactie afronden. Herhalen is veilig.
  async function beoordeel(id){
    const s=opslag.lees(),o=zoek(s,id);
    if(!o?.openstaand||o.status!=='IN_UITVOERING')return {uitkomst:'GENEGEERD',reden:'niets open'};
    const m=o.openstaand,hash=meldingHash(m);
    const r=await controleer(m,o,s,bron,beleid);
    return muteer(v=>{
      const x=zoek(v,id);
      if(x.status!=='IN_UITVOERING'||!x.openstaand||meldingHash(x.openstaand)!==hash)return {uitkomst:'GENEGEERD',reden:'intussen verwerkt of ingetrokken'};
      const status=r.hard.length||r.zacht.length?'REVIEW_NODIG':'AL_GEREALISEERD';
      Object.assign(x,{status,melding:m,melding_sha256:hash,redenen:{hard:r.hard,zacht:r.zacht},main_bij_controle:r.main,eerder_besluit:r.eerder});
      delete x.openstaand;
      noteer(x,status==='AL_GEREALISEERD'?'al gerealiseerd':'review nodig',{melding_sha256:hash});
      return {uitkomst:status,redenen:x.redenen};
    });
  }

  // Uitslag van de bestaande Codex-reviewcyclus of van de eigenaar. Alleen de starter roept dit aan,
  // uit een kanaal dat Claude niet kan beschrijven.
  async function review(id,{melding_sha256,oordeel,reviewer}){
    const s=opslag.lees(),o=zoek(s,id);
    if(!o||o.status!=='REVIEW_NODIG')return {uitkomst:'GENEGEERD',reden:'geen open review'};
    if(!(beleid.reviewers||[]).includes(reviewer))return {uitkomst:'GENEGEERD',reden:'onbekende reviewer'};
    if(melding_sha256!==o.melding_sha256)return {uitkomst:'GENEGEERD',reden:'review hoort bij een andere melding'};
    // Opnieuw controleren: main kan sinds de melding veranderd zijn.
    const r=oordeel==='akkoord'&&!vormfouten(o.melding).length?await controleer(o.melding,o,s,bron,beleid):null;
    return muteer(v=>{
      const x=zoek(v,id);
      if(x.status!=='REVIEW_NODIG'||x.melding_sha256!==melding_sha256)return {uitkomst:'GENEGEERD',reden:'intussen verwerkt'};
      x.review={reviewer,oordeel,op:nu()};
      if(r&&!r.hard.length){x.status='AL_GEREALISEERD';x.main_bij_controle=r.main;}
      else if(r)x.redenen={hard:r.hard,zacht:r.zacht};
      noteer(x,'review: '+oordeel,{reviewer});
      return {uitkomst:x.status,redenen:x.redenen};
    });
  }

  // Na een herstart: rond elke vastgelegde maar onbeoordeelde melding af.
  async function herstel(){
    const uit=[];
    for(const o of opslag.lees().opdrachten.filter(o=>o.openstaand))uit.push(await beoordeel(o.besluit_id));
    return uit;
  }

  async function meld(m){
    const r=ontvang(m);
    return r.uitkomst==='ONTVANGEN'?beoordeel(m.besluit_id):r;
  }
  return {ontvang,beoordeel,review,herstel,meld};
}

// Volgende opdracht voor een project: niets zolang er één in uitvoering is. Starten blijft taak van de starter.
export function volgende(staat,repo){
  const eigen=staat.opdrachten.filter(o=>o.repo===repo);
  if(eigen.some(o=>o.status==='IN_UITVOERING'))return null;
  return eigen.filter(o=>o.status==='WACHT').sort((a,b)=>a.opdrachtnummer-b.opdrachtnummer)[0]??null;
}

/* ---------- weergave ---------- */
export function weergave(staat){
  // Een misvormde melding wordt bewaard, maar niet als bewijs getoond.
  const kaart=(o,m=o.melding&&!vormfouten(o.melding).length?o.melding:null)=>({
    besluit_id:o.besluit_id,opdrachtnummer:o.opdrachtnummer,status:o.status,scope:o.opdracht,repo:o.repo,
    commit:m?.commit_sha??null,pr:m?.pr.nummer??o.pr??null,release:m?.release?.tag??null,
    tests:m?.tests??[],eisen:m?.eisen??[],beperkingen:m?.beperkingen??[],
    redenen:[...(o.redenen?.hard??[]),...(o.redenen?.zacht??[])],eerder_besluit:o.eerder_besluit??null,
    review:o.review??null,besluit:o.besluit??null,
  });
  const klaar=['AFGEROND','AL_GEREALISEERD'];
  return {
    wachtrij:staat.opdrachten.filter(o=>['WACHT','IN_UITVOERING'].includes(o.status)).map(o=>kaart(o)),
    review:staat.opdrachten.filter(o=>o.status==='REVIEW_NODIG').map(o=>kaart(o)),
    historie:staat.opdrachten.filter(o=>klaar.includes(o.status)).map(o=>kaart(o)),
  };
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export function kaartHtml(k){
  const li=a=>a.map(x=>'<li>'+esc(x)+'</li>').join('');
  return '<article data-status="'+esc(k.status)+'"><h3>#'+esc(k.opdrachtnummer)+' · '+esc({AL_GEREALISEERD:'Al gerealiseerd',REVIEW_NODIG:'Review nodig'}[k.status]??k.status)+'</h3>'+
    '<p>'+esc(k.scope)+'</p><p>Besluit '+esc(k.besluit_id)+' · '+esc(k.repo)+' · commit '+esc(k.commit??'–')+' · PR '+esc(k.pr??'–')+' · release '+esc(k.release??'–')+'</p>'+
    '<h4>Tests</h4><ul>'+li(k.tests.map(t=>t.naam+': '+t.resultaat+' ('+t.omgeving+')'))+'</ul>'+
    '<h4>Beperkingen</h4><ul>'+li(k.beperkingen.map(b=>b.tekst))+'</ul>'+
    (k.redenen.length?'<h4>Waarom review</h4><ul>'+li(k.redenen)+'</ul>':'')+'</article>';
}

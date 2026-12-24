// Alleen-lezen GitHub-bron voor kern.mjs, via `gh api`. 404 = bestaat niet; elke andere fout wordt doorgegeven.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
const REPO=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function githubBron(api=async pad=>{
  try{return JSON.parse((await run('gh',['api',pad],{maxBuffer:32e6})).stdout);}
  catch(e){if(/HTTP 404|HTTP 422/.test(e.stderr||''))return null;throw e;}
}){
  const get=(repo,pad)=>{
    if(!REPO.test(repo)||repo.includes('..'))throw new Error('ongeldige repository');
    return api('repos/'+repo+'/'+pad);
  };
  const enc=encodeURIComponent;
  return {
    async mainSha(repo){const c=await get(repo,'commits/main');if(!c)throw new Error('main niet leesbaar');return c.sha;},
    async bevat(repo,kop,voorouder){
      const c=await get(repo,'compare/'+enc(voorouder)+'...'+enc(kop)+'?per_page=1');
      return !!c&&['ahead','identical'].includes(c.status);
    },
    async pr(repo,n){
      const p=await get(repo,'pulls/'+Number(n));
      if(!p)return null;
      const bestanden=[];
      for(let page=1;page<=30;page++){
        const f=await get(repo,'pulls/'+Number(n)+'/files?per_page=100&page='+page);
        bestanden.push(...(f||[]).map(x=>x.filename));
        if(!f||f.length<100)break;
      }
      return {merged:p.merged===true,merge_sha:p.merge_commit_sha,base:p.base.ref,bestanden};
    },
    async bestandSha(repo,ref,pad){
      const c=await get(repo,'contents/'+pad.split('/').map(enc).join('/')+'?ref='+enc(ref));
      return c&&!Array.isArray(c)?c.sha:null;
    },
    async release(repo,tag){const r=await get(repo,'releases/tags/'+enc(tag));return r?{draft:r.draft===true}:null;},
    async checks(repo,sha){
      const uit=[];
      for(let page=1;page<=10;page++){
        const r=await get(repo,'commits/'+enc(sha)+'/check-runs?per_page=100&page='+page);
        uit.push(...(r?.check_runs||[]).map(x=>({naam:x.name,uitslag:x.conclusion})));
        if(!r||r.check_runs.length<100)break;
      }
      return uit;
    },
  };
}

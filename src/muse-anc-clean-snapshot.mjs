#!/usr/bin/env node
// R0.13: clean ANC source distribution candidate. No Muse or publication.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createSnapshot} from './muse-anc-snapshot.mjs';

export const PIN='29ee06c974c1fa5e4a683d2c26134b6b3f06de47';
export const TREE='56fa0e634f6be3de5687aeeb3485f3325332d89d';
export const BENCHMARK_PIN='9a074bf23a3edd7df1584c4c1d07ff3d43b5216e';
export const BENCHMARK_TREE='90a5384b1f123e2a8b2de91288137a929d3c4eb2';
const NOTICE='LICENSE_HISTORY.md';
const NOTICE_OID='5840b4b7cbd1145b6f0acff73e90cfcfd62d5e92';
const LICENSE_OID='41616666b17c0f6b5c892c15baa39ce556f0175e';
const HEX=/^[a-f0-9]{40}$/;
const MAX=16*1024*1024;
const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('GIT_'))),
  GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:os.devNull,GIT_NO_REPLACE_OBJECTS:'1',
  GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'};
function git(dir,args){
  const r=spawnSync('git',['-C',dir,'-c','core.hooksPath='+os.devNull,'-c','core.fsmonitor=false',...args],
    {env,maxBuffer:MAX,timeout:60000,windowsHide:true});
  if(r.error||r.status!==0)throw Error('Git '+args[0]+' failed: '+String(r.error?.message||r.stderr).slice(0,300));
  return r.stdout;
}
const txt=(dir,args)=>git(dir,args).toString('utf8').trim();
const sha=(b,algorithm='sha256')=>createHash(algorithm).update(b).digest('hex');
const utf8=b=>{const s=b.toString('utf8');if(!Buffer.from(s).equals(b)||s.includes('\0'))throw Error('non-text content');return s;};
export function inspectTree(root,commit,expectedTree){
  if(!HEX.test(commit)||!HEX.test(expectedTree)||txt(root,['rev-parse',commit+'^{commit}'])!==commit||
    txt(root,['rev-parse',commit+'^{tree}'])!==expectedTree)throw Error('source identity mismatch');
  const entries=git(root,['ls-tree','-r','-z','--full-tree',commit]).toString('utf8').split('\0').filter(Boolean);
  if(!entries.length||entries.length>512)throw Error('tracked path cap');
  const rows=[];let total=0;const names=new Set();
  for(const entry of entries){
    const m=/^(100644|100755) blob ([a-f0-9]{40})\t([A-Za-z0-9_./-]+)$/.exec(entry);
    if(!m||m[3].split('/').some(x=>!x||x==='.'||x==='..'||['.git','.muse'].includes(x.toLowerCase()))||
      names.has(m[3].toLowerCase()))throw Error('unsafe or duplicate path');
    names.add(m[3].toLowerCase());
    const raw=git(root,['cat-file','blob',m[2]]);
    total+=raw.length;
    if(raw.length>512*1024||total>MAX)throw Error('blob budget');
    const oid=sha(Buffer.concat([Buffer.from('blob '+raw.length+'\0'),raw]),'sha1');
    if(oid!==m[2])throw Error('blob identity mismatch');
    const text=utf8(raw);
    rows.push({path:m[3],mode:m[1],oid,bytes:raw.length,sha256:sha(raw),text});
  }
  return rows;
}
export function scopeFlags(row){
  const terms=['hemavit','hemawit','tiekat','hqrma'];
  const retired=['anchor_sim_v0','anc/continuity.py','anc/parallax_bridge.py','anc/report.py',
    'anc.continuity','anc.parallax_bridge','anc.report','test_anc_v02','test_anc_v03','docs/infographics/',
    'anc_whitepaper','__tiekat_version__'];
  const p=row.path.toLowerCase(),s=row.text.toLowerCase();
  const flags=[];
  if(terms.some(x=>p.includes(x))||retired.some(x=>p.includes(x)))flags.push('RETIRED_PATH');
  if(!(row.path===NOTICE&&row.oid===NOTICE_OID)&&terms.some(x=>s.includes(x)))flags.push('RETIRED_NAME');
  if(retired.some(x=>s.includes(x)))flags.push('RETIRED_REFERENCE');
  return flags;
}
function manifest(rows){return rows.map(({text,...r})=>r);}
const isCorpus=p=>p.endsWith('.py')&&!/^(validation\/harbor_controlled_|tests\/test_harbor_controlled_|validation\/active_scope_guard\.py$|tests\/test_active_scope_guard\.py$)/.test(p);
export function assertCorpus(benchmark,distribution){
  const subset=benchmark.filter(r=>isCorpus(r.path));
  const map=new Map(distribution.map(r=>[r.path,r]));
  if(subset.length!==113||subset.reduce((a,r)=>a+r.bytes,0)!==511322)throw Error('benchmark census mismatch');
  for(const r of subset){
    const d=map.get(r.path);
    if(!d||d.mode!==r.mode||d.oid!==r.oid||d.sha256!==r.sha256)throw Error('benchmark member drift: '+r.path);
  }
  return manifest(subset);
}
export function assertIsolation(dest,synthetic,original,expectedTree){
  if(txt(dest,['rev-parse','HEAD'])!==synthetic||txt(dest,['rev-parse','HEAD^{tree}'])!==expectedTree||
    txt(dest,['rev-list','--parents','--all'])!==synthetic||txt(dest,['remote'])||
    txt(dest,['for-each-ref','--format=%(refname)'])!=='refs/heads/main')throw Error('snapshot refs/ancestry mismatch');
  const reachable=txt(dest,['rev-list','--objects','--no-object-names','HEAD']).split('\n').filter(Boolean).sort();
  const stored=txt(dest,['cat-file','--batch-all-objects','--batch-check=%(objectname)']).split('\n').filter(Boolean).sort();
  if(reachable.includes(original)||stored.includes(original)||JSON.stringify(reachable)!==JSON.stringify(stored))
    throw Error('snapshot object isolation mismatch');
  if(fs.existsSync(path.join(dest,'.git','objects','info','alternates')))throw Error('alternate object store');
  git(dest,['fsck','--full','--strict','--no-reflogs']);
  return {reachableObjects:reachable.length,storedObjects:stored.length,originalCommitPresent:false};
}
export function qualify(source,dest){
  if(!path.isAbsolute(source)||!path.isAbsolute(dest))throw Error('absolute paths required');
  const refs=txt(source,['for-each-ref','--format=%(refname) %(objectname)']);
  const status=txt(source,['status','--porcelain=v1','--untracked-files=all']);
  const rows=inspectTree(source,PIN,TREE);
  if(rows.length!==321||rows.reduce((a,r)=>a+r.bytes,0)!==1105529)throw Error('distribution census mismatch');
  if(rows.find(r=>r.path===NOTICE)?.oid!==NOTICE_OID||rows.find(r=>r.path==='LICENSE')?.oid!==LICENSE_OID)
    throw Error('license or historical notice changed');
  for(const r of rows){const flags=scopeFlags(r);if(flags.length)throw Error('scope flags: '+r.path+' '+flags.join(','));}
  const benchmark=inspectTree(source,BENCHMARK_PIN,BENCHMARK_TREE);
  const subset=assertCorpus(benchmark,rows);
  const plan=createSnapshot(source,dest,PIN,TREE);
  const isolation=assertIsolation(dest,plan.syntheticGitCommit,PIN,TREE);
  const snapshot=inspectTree(dest,plan.syntheticGitCommit,TREE);
  const files=manifest(rows);
  if(JSON.stringify(files)!==JSON.stringify(manifest(snapshot)))throw Error('snapshot manifest mismatch');
  if(txt(source,['for-each-ref','--format=%(refname) %(objectname)'])!==refs||
    txt(source,['status','--porcelain=v1','--untracked-files=all'])!==status)throw Error('source changed');
  return {schema:'gitporch.anc.clean-snapshot.r013.v1',sourceCommit:PIN,sourceTree:TREE,
    syntheticCommit:plan.syntheticGitCommit,trackedFiles:files.length,sourceBytes:1105529,
    files,manifestSha256:sha(JSON.stringify(files)),isolation,sourceUnchanged:true,
    historicalNoticePreserved:true,scopeFlags:0,benchmark:{sourceCommit:BENCHMARK_PIN,sourceTree:BENCHMARK_TREE,
      files:subset.length,sourceBytes:511322,manifestSha256:sha(JSON.stringify(subset)),allMembersIdentical:true},
    originalHistoryImported:false,originalCommitSignaturesImported:false,
    actualMuseInvoked:false,actualMuseFidelityVerified:false,rightsReviewComplete:false,
    remotePublicationAuthorized:false,published:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [source,dest,...rest]=process.argv.slice(2);
    if(!source||!dest||rest.length)throw Error('Usage: muse-anc-clean-snapshot.mjs <absolute-source> <fresh-absolute-destination>');
    console.log(JSON.stringify(qualify(source,dest),null,2));
  }catch(e){console.error('[R0.13] '+e.message);process.exitCode=1;}
}

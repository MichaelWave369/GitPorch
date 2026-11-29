#!/usr/bin/env node
// R0.11 exact original ANC main, Git-only full baseline; no Muse invocation.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createGitHistoryBaseline} from './muse-bridge-history-baseline.mjs';
import {ANC_HISTORY_PIN, ANC_HISTORY_TREE, requireAncProfile} from './muse-anc-history-profile.mjs';
const [source,out,...extra]=process.argv.slice(2);
if(!source||!out||extra.length||!path.isAbsolute(source)||!path.isAbsolute(out))throw Error('absolute source and output required');
const git=(args)=>{
  const r=spawnSync('git',['-C',source,'-c','core.fsmonitor=false',...args],{encoding:'utf8',timeout:30000,maxBuffer:1024*1024,env:{...process.env,GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'}});
  if(r.error||r.status!==0)throw Error('Git read failed: '+args[0]);
  return r.stdout.trim();
};
if(git(['remote'])||git(['status','--porcelain=v1','--untracked-files=all']))throw Error('clean disconnected disposable Git source required');
const baseline=createGitHistoryBaseline(source,'main','anc-r011');
requireAncProfile(baseline);
const octopus=baseline.commits.filter(c=>c.parents.length>2).length;
if(octopus)throw Error('Muse verifier does not support octopus merges');
const raw=JSON.stringify(baseline,null,2)+'\n';
if(Buffer.byteLength(raw)>32*1024*1024)throw Error('baseline artifact cap');
fs.writeFileSync(out,raw,{flag:'wx',mode:0o600});
console.log(JSON.stringify({schema:'gitporch.muse-anc-r011-history-preflight.v1',
  originalCommit:ANC_HISTORY_PIN,originalTree:ANC_HISTORY_TREE,
  commits:baseline.commits.length,merges:baseline.commits.filter(c=>c.isMerge).length,
  maxTrackedPaths:Math.max(...baseline.commits.map(c=>c.trackedFiles)),
  historicalPathRows:baseline.commits.reduce((n,c)=>n+c.trackedFiles,0),
  baselineBytes:Buffer.byteLength(raw),baselineSha256:crypto.createHash('sha256').update(raw).digest('hex'),
  originalGitBaselinePassed:true,originalHistoryImported:false,museInvoked:false,published:false},null,2));

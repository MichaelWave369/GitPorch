#!/usr/bin/env node
// Public ANC Git-only qualification. Never invokes Muse or runs ANC code.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { ANC_PIN, ANC_TREE, createSnapshot } from './muse-anc-snapshot.mjs';
const MAX=16*1024*1024;
function git(root,args){
  const r=spawnSync('git',['-C',root,'-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null',...args],{
    env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0',GIT_NO_REPLACE_OBJECTS:'1'},
    timeout:60000,maxBuffer:MAX});
  if(r.error||r.status!==0)throw Error('Git '+args[0]+' failed: '+String(r.error?.message||r.stderr).slice(0,300));
  return r.stdout.toString('utf8').trim();
}
const sha=x=>createHash('sha256').update(x).digest('hex');
const [source,destination,extra]=process.argv.slice(2);
if(!source||!destination||extra||!path.isAbsolute(source)||!path.isAbsolute(destination))throw Error('absolute source and fresh destination required');
const headBefore=git(source,['rev-parse','refs/heads/main']);
const statusBefore=git(source,['status','--porcelain=v1','--untracked-files=all']);
if(git(source,['rev-parse','--is-shallow-repository'])!=='false')throw Error('complete original ancestry required');
const originalCount=Number(git(source,['rev-list','--count',ANC_PIN]));
const plan=createSnapshot(source,destination,ANC_PIN,ANC_TREE);
if(plan.originalReachableCommits!==originalCount||plan.trackedFiles!==254||
   plan.baseline.commits.length!==1||plan.baseline.commits[0].parents.length!==0)throw Error('snapshot evidence mismatch');
const snapshotTree=git(destination,['rev-parse','HEAD^{tree}']);
if(snapshotTree!==ANC_TREE||git(destination,['remote']))throw Error('snapshot isolation mismatch');
if(git(source,['rev-parse','refs/heads/main'])!==headBefore||
   git(source,['status','--porcelain=v1','--untracked-files=all'])!==statusBefore)throw Error('source modified');
// Count historical objects without retrieving or emitting their contents.
// The complete history is not imported or audited by this census.
const objectIds=git(source,['rev-list','--objects','--no-object-names',ANC_PIN]).split('\n').filter(Boolean);
if(objectIds.some(x=>!(/^[a-f0-9]{40}$/).test(x))||new Set(objectIds).size!==objectIds.length)throw Error('invalid object census');
const counts={commit:0,tree:0,blob:0,tag:0};
let uniqueBlobBytes=0,maxBlobBytes=0;
const result=spawnSync('git',['-C',source,'cat-file','--batch-check=%(objectname) %(objecttype) %(objectsize)'],{
  input:objectIds.join('\n')+'\n',timeout:60000,maxBuffer:MAX,
  env:{...process.env,GIT_NO_REPLACE_OBJECTS:'1',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'}});
if(result.error||result.status!==0)throw Error('object metadata census failed');
const lines=result.stdout.toString('ascii').trim().split('\n');
if(lines.length!==objectIds.length)throw Error('incomplete object census');
for(let i=0;i<lines.length;i++){
  const [oid,type,size,...rest]=lines[i].split(' ');const n=Number(size);
  if(oid!==objectIds[i]||!Object.hasOwn(counts,type)||rest.length||!Number.isSafeInteger(n)||n<0)throw Error('bad object metadata');
  counts[type]++;
  if(type==='blob'){uniqueBlobBytes+=n;maxBlobBytes=Math.max(maxBlobBytes,n);}
}
if(counts.commit!==originalCount||!Number.isSafeInteger(uniqueBlobBytes))throw Error('history count mismatch');
const limits=plan.baseline.limits;
const knownBlockers=[];
if(originalCount>limits.commits)knownBlockers.push('COMMIT_COUNT_CAP');
if(counts.blob>limits.uniqueBlobs)knownBlockers.push('UNIQUE_BLOB_COUNT_CAP');
if(uniqueBlobBytes>limits.totalBlobBytes)knownBlockers.push('TOTAL_UNIQUE_BLOB_BYTES_CAP');
if(maxBlobBytes>limits.blobBytes)knownBlockers.push('SINGLE_BLOB_BYTES_CAP');
console.log(JSON.stringify({
  schema:'gitporch.muse-anc-r010-git-preflight.v1',sourceCommit:ANC_PIN,sourceTree:ANC_TREE,
  snapshotCommit:plan.syntheticGitCommit,snapshotTree,trackedFiles:plan.trackedFiles,
  snapshotManifestSha256:sha(JSON.stringify(plan.baseline.commits[0].files)),
  originalHistory:{reachableCommits:originalCount,objects:counts,uniqueBlobBytes,maxBlobBytes,
    existingLimits:limits,knownBlockers,perCommitPathCapEvaluated:false,
    historyAuditPassed:false,historyImported:false},
  sourceUnchanged:true,gitSnapshotOnlyPassed:true,
  museInvoked:false,remotePublicationAuthorized:false,published:false
},null,2));

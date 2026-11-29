#!/usr/bin/env node
/** R0.10: exact Git tree, deliberately NEW parentless snapshot commit.
 * Not original ancestry, signatures or author identity. No network or Muse.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createGitHistoryBaseline } from './muse-bridge-history-baseline.mjs';

export const ANC_PIN='857d2000248b801a154a7ade44af4de70b38f173';
export const ANC_TREE='e14b0baaee979c3f48c3a560666720aeb140956a';
const HEX=/^[a-f0-9]{40}$/;
const MAX=64*1024*1024;
const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('GIT_'))),
  GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:os.devNull,GIT_NO_REPLACE_OBJECTS:'1',
  GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0',
  GIT_AUTHOR_NAME:'GitPorch snapshot pilot',GIT_AUTHOR_EMAIL:'snapshot@example.invalid',
  GIT_COMMITTER_NAME:'GitPorch snapshot pilot',GIT_COMMITTER_EMAIL:'snapshot@example.invalid',
  GIT_AUTHOR_DATE:'2000-01-01T00:00:00Z',GIT_COMMITTER_DATE:'2000-01-01T00:00:00Z'};
function git(dir,args,input){
  const r=spawnSync('git',['-C',dir,'-c','core.hooksPath='+os.devNull,
    '-c','core.fsmonitor=false','-c','core.autocrlf=false','-c','commit.gpgsign=false',...args],
    {env,input,maxBuffer:MAX+1024*1024,timeout:60000,windowsHide:true});
  if(r.error||r.status!==0)throw Error('Git '+args[0]+' failed: '+String(r.error?.message||r.stderr).slice(0,300));
  return r.stdout;
}
const txt=(dir,args)=>git(dir,args).toString('utf8').trim();
export function createSnapshot(source,destination,pin,expectedTree){
  if(!HEX.test(pin)||!HEX.test(expectedTree))throw Error('exact SHA and tree pins required');
  if(!path.isAbsolute(source)||!path.isAbsolute(destination))throw Error('absolute paths required');
  if(!fs.lstatSync(source).isDirectory()||fs.lstatSync(source).isSymbolicLink())throw Error('regular source directory required');
  const root=fs.realpathSync(source);
  const parent=fs.realpathSync(path.dirname(destination));
  const dest=path.join(parent,path.basename(destination));
  if(path.relative(root,dest)===''||!path.relative(root,dest).startsWith('..'+path.sep))throw Error('separate snapshot directory required');
  if(fs.existsSync(dest)||fs.lstatSync(path.dirname(dest)).isSymbolicLink())throw Error('fresh destination required');
  if(txt(root,['rev-parse','--is-shallow-repository'])!=='false')throw Error('shallow source unsupported');
  if(txt(root,['rev-parse',pin+'^{commit}'])!==pin||txt(root,['rev-parse',pin+'^{tree}'])!==expectedTree)throw Error('source pin mismatch');
  git(root,['merge-base','--is-ancestor',pin,'refs/heads/main']);
  const count=Number(txt(root,['rev-list','--count',pin]));
  const entries=git(root,['ls-tree','-r','-z','--full-tree',pin]).toString('utf8').split('\0').filter(Boolean);
  if(!entries.length||entries.length>512)throw Error('tracked file cap');
  let total=0;const unique=new Set();
  for(const entry of entries){
    const m=/^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$/.exec(entry);
    if(!m||m[2].split('/').some(p=>!p||p==='.'||p==='..'||p==='.git'||p==='.muse'))throw Error('unsupported snapshot path or mode');
    if(!unique.has(m[1])){
      const n=Number(txt(root,['cat-file','-s',m[1]]));
      if(!Number.isSafeInteger(n)||n<0||n>8*1024*1024||total+n>MAX)throw Error('snapshot blob budget');
      total+=n;unique.add(m[1]);
    }
  }
  // Pack only tree objects and blobs, not any original commit or parent.
  const pack=git(root,['pack-objects','--stdout','--revs'],Buffer.from(expectedTree+'\n'));
  if(pack.length>MAX)throw Error('pack budget');
  fs.mkdirSync(dest,{mode:0o700});
  git(dest,['init','--initial-branch=main']);
  git(dest,['unpack-objects'],pack);
  const synthetic=git(dest,['commit-tree',expectedTree,'-m','GitPorch HARBOR snapshot of '+pin]).toString('ascii').trim();
  git(dest,['update-ref','refs/heads/main',synthetic]);
  git(dest,['checkout','--force','main']);
  if(txt(dest,['rev-parse','HEAD^{tree}'])!==expectedTree||txt(dest,['rev-list','--count','main'])!=='1'||txt(dest,['remote']))throw Error('snapshot isolation mismatch');
  const baseline=createGitHistoryBaseline(dest,'main');
  if(baseline.source.head!==synthetic||baseline.commits.length!==1||baseline.commits[0].parents.length)throw Error('baseline mismatch');
  return {schema:'gitporch.muse-anc-r010-snapshot.v1',originalGitCommit:pin,originalGitTree:expectedTree,
    originalReachableCommits:count,syntheticGitCommit:synthetic,trackedFiles:entries.length,
    uniqueBlobBytes:total,historyScope:'EXACT_TREE_NEW_PARENTLESS_COMMIT_ONLY',
    originalHistoryImported:false,remotePublicationAuthorized:false,baseline};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [src,dest,...rest]=process.argv.slice(2);
    if(!src||!dest||rest.length)throw Error('Usage: muse-anc-snapshot.mjs <absolute-disposable-ANC-clone> <fresh-absolute-snapshot-dir>');
    console.log(JSON.stringify(createSnapshot(src,dest,ANC_PIN,ANC_TREE),null,2));
  }catch(e){console.error('[R0.10] '+e.message);process.exitCode=1;}
}

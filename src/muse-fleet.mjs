#!/usr/bin/env node
// R0.13: operator-controlled, exact-tree fleet release. Never runs repository code.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fleet = JSON.parse(fs.readFileSync(new URL('../config/muse-fleet-r013.json', import.meta.url)));
const SHA = /^[0-9a-f]{40}$/;
const ID = /^sha256:[0-9a-f]{64}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const LIMIT = {files: 20000, blob: 16*1024*1024, total: 128*1024*1024, manifest: 12*1024*1024};
const hash = b => createHash('sha256').update(b).digest('hex');
const jsonBytes = v => Buffer.from(JSON.stringify(v,null,2)+'\n');
const eq = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const gitEnv = {...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('GIT_'))),
  GIT_CONFIG_NOSYSTEM:'1', GIT_CONFIG_GLOBAL:os.devNull, GIT_TERMINAL_PROMPT:'0',
  GIT_OPTIONAL_LOCKS:'0', GIT_NO_REPLACE_OBJECTS:'1', GIT_NO_LAZY_FETCH:'1',
  GIT_AUTHOR_NAME:'GitPorch source snapshot', GIT_AUTHOR_EMAIL:'snapshot@example.invalid',
  GIT_COMMITTER_NAME:'GitPorch source snapshot', GIT_COMMITTER_EMAIL:'snapshot@example.invalid',
  GIT_AUTHOR_DATE:'2000-01-01T00:00:00Z', GIT_COMMITTER_DATE:'2000-01-01T00:00:00Z'};
function run(exe,args,cwd,{input,max=LIMIT.blob+1024*1024,timeout=60000,env=gitEnv}={}){
  const result=spawnSync(exe,args,{cwd,input,maxBuffer:max,timeout,env,windowsHide:true});
  // Never include arbitrary subprocess output in errors (push output can contain signed URLs).
  if(result.error||result.status!==0)throw Error(exe+' '+args[0]+' failed (exit '+(result.status??'unavailable')+'); inspect local CLI separately');
  return result.stdout;
}
function git(dir,args,options){
  return run('git',['--no-replace-objects','-c','core.fsmonitor=false',
    '-c','core.hooksPath='+os.devNull,'-c','core.autocrlf=false','-c','commit.gpgsign=false',...args],dir,options);
}
const txt=(dir,args,options)=>git(dir,args,options).toString('utf8').trim();
function muse(dir,args,options={}){
  return run('muse',args,dir,{max:LIMIT.manifest,timeout:180000,...options}).toString('utf8');
}
function objectJSON(text,label){
  const x=JSON.parse(text);
  if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid '+label+' object');
  return x;
}
function regularDir(p){
  const s=fs.lstatSync(p);
  if(!s.isDirectory()||s.isSymbolicLink())throw Error('Expected real directory: '+p);
  return fs.realpathSync(p);
}
function fresh(p){
  try{fs.lstatSync(p);throw Error('Destination already exists: '+p);}
  catch(e){if(e.code!=='ENOENT')throw e;}
}
function safePath(p){
  if(!p||p.normalize('NFC')!==p||p.split('/').some(s=>!s||s==='.'||s==='..'||
    /^(?:\.git|\.muse|\.museignore|\.museattributes)$/i.test(s)||
    /[\\:\x00-\x1f\x7f<>|?*"]/.test(s)||/[ .]$/.test(s)||
    /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s)))throw Error('Unsupported portable source path: '+JSON.stringify(p));
}
function repoEntry(name){
  const r=fleet.repositories.find(x=>x.source.toLowerCase()===name.toLowerCase()||x.slug===name.toLowerCase());
  if(!r||!SHA.test(r.pin)||!/^[a-z0-9][a-z0-9-]*$/.test(r.slug)||r.branch!=='main')throw Error('Unknown fleet repository');
  return r;
}
const sourceURL=r=>'https://github.com/MichaelWave369/'+r.source+'.git';
const targetURL=r=>'https://musehub.ai/michaelwave369/'+r.slug;
function load(file){
  const st=fs.lstatSync(file);
  if(!st.isFile()||st.isSymbolicLink()||st.size>LIMIT.manifest)throw Error('Invalid review or receipt file');
  return fs.readFileSync(file);
}
function save(file,v){
  const bytes=jsonBytes(v);
  if(bytes.length>LIMIT.manifest)throw Error('Receipt byte cap');
  fs.writeFileSync(file,bytes,{flag:'wx',mode:0o600});
  return hash(bytes);
}
export function inventory(source,pin){
  const root=regularDir(source);
  if(!SHA.test(pin)||txt(root,['rev-parse','--show-object-format'])!=='sha1'||
    txt(root,['rev-parse',pin+'^{commit}'])!==pin)throw Error('Exact SHA-1 source commit required');
  const tree=txt(root,['rev-parse',pin+'^{tree}']);
  if(!SHA.test(tree))throw Error('Invalid source tree');
  const bytes=git(root,['ls-tree','-r','-z','--full-tree',pin],{max:LIMIT.manifest});
  const decoded=bytes.toString('utf8');
  if(!Buffer.from(decoded).equals(bytes)||!decoded.endsWith('\0'))throw Error('Invalid Git tree encoding');
  const lines=decoded.slice(0,-1).split('\0');
  if(!lines.length||lines.length>LIMIT.files)throw Error('Tracked file cap');
  const entries=[],seen=new Map(),blobs=new Map(),flags=[];
  let total=0;
  for(const line of lines){
    const m=/^(100644|100755) blob ([a-f0-9]{40})\t(.+)$/.exec(line);
    if(!m)throw Error('Unsupported tree entry (submodule, symlink, or mode)');
    const [,mode,oid,p]=m;
    safePath(p);
    const parts=p.split('/');
    for(let i=1;i<=parts.length;i++){
      const key=parts.slice(0,i).join('/'),fold=key.toLowerCase();
      if(seen.has(fold)&&seen.get(fold)!==key)throw Error('Case-colliding source path');
      seen.set(fold,key);
    }
    let b=blobs.get(oid);
    if(!b){
      const size=Number(txt(root,['cat-file','-s',oid]));
      if(!Number.isSafeInteger(size)||size<0||size>LIMIT.blob)throw Error('Blob byte cap: '+p);
      const raw=git(root,['cat-file','blob',oid]);
      if(raw.length!==size||createHash('sha1').update('blob '+size+'\0').update(raw).digest('hex')!==oid)throw Error('Git blob identity mismatch');
      if(raw.subarray(0,128).toString().startsWith('version https://git-lfs.github.com/spec/v1'))throw Error('LFS pointer requires separate payload review: '+p);
      b={bytes:size,sha256:hash(raw),binary:raw.includes(0),keyPattern:/-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/.test(raw.toString('utf8'))};
      blobs.set(oid,b);
    }
    total+=b.bytes;
    if(total>LIMIT.total)throw Error('Aggregate source byte cap');
    entries.push({path:p,mode,oid,bytes:b.bytes,sha256:b.sha256});
    if(b.binary)flags.push({path:p,kind:'binary_asset_review'});
    if(b.keyPattern||/(^|\/)(?:\.env(?:\..*)?|id_rsa|id_ed25519|credentials(?:\.json)?|.*\.(?:pem|p12|pfx|key))$/i.test(p))
      flags.push({path:p,kind:'possible_sensitive_material_review'});
  }
  if(!entries.some(e=>/^licen[cs]e(?:\..*)?$/i.test(e.path)))flags.push({path:null,kind:'root_license_not_detected'});
  return {pin,tree,files:entries.length,bytes:total,entries,reviewFlags:flags,
    rightsIndependentlyVerified:false,secretScanComplete:false};
}
function exactWorktree(root,inv,{museTree=false}={}){
  const expected=new Map(inv.entries.map(e=>[e.path,e]));
  const visited=new Set();
  function walk(dir,prefix=''){
    for(const name of fs.readdirSync(dir)){
      if(!prefix&&(museTree?['.muse','.museignore','.museattributes']:['.git']).includes(name))continue;
      const rel=prefix+name,full=path.join(dir,name),s=fs.lstatSync(full);
      if(s.isSymbolicLink())throw Error('Unexpected link: '+rel);
      if(s.isDirectory()){walk(full,rel+'/');continue;}
      const e=expected.get(rel);
      if(!s.isFile()||!e||s.size!==e.bytes||hash(fs.readFileSync(full))!==e.sha256)throw Error('Working-tree mismatch: '+rel);
      visited.add(rel);
    }
  }
  walk(root);
  if(visited.size!==expected.size)throw Error('Missing working-tree paths');
}
export function prepareSnapshot(source,dest,inv){
  const expected=inventory(source,inv.pin);
  if(!eq(expected,inv))throw Error('Source inventory changed');
  fresh(dest);
  const parent=regularDir(path.dirname(dest));
  const root=regularDir(source);
  const target=path.join(parent,path.basename(dest));
  const relative=path.relative(root,target);
  if(!relative||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw Error('Snapshot must be outside source');
  // R0.10 tree-only pack strategy, with a separate bounded fleet release profile.
  const packed=git(root,['pack-objects','--stdout','--revs'],{input:Buffer.from(inv.tree+'\n'),max:LIMIT.total+1024*1024,timeout:180000});
  fs.mkdirSync(target,{mode:0o700});
  git(target,['init','--template=','--object-format=sha1','--initial-branch=main']);
  git(target,['unpack-objects'],{input:packed,timeout:180000});
  const commit=txt(target,['commit-tree',inv.tree,'-m','GitPorch research preview: exact active tree of '+inv.pin]);
  git(target,['update-ref','refs/heads/main',commit]);
  git(target,['read-tree',inv.tree]);
  for(const e of inv.entries){
    const file=path.join(target,...e.path.split('/'));
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,git(target,['cat-file','blob',e.oid]),{flag:'wx',mode:e.mode==='100755'?0o755:0o644});
  }
  verifySnapshot(target,inv,commit);
  return commit;
}
export function verifySnapshot(dir,inv,commit){
  if(!SHA.test(commit)||txt(dir,['rev-parse','refs/heads/main'])!==commit||
    txt(dir,['rev-parse','HEAD^{tree}'])!==inv.tree||
    txt(dir,['rev-list','--parents','--all'])!==commit||txt(dir,['remote']))
    throw Error('Isolated root commit/tree mismatch');
  exactWorktree(dir,inv);
}
function paths(workspace,r){
  const root=regularDir(workspace),base=path.join(root,r.slug);
  return {root,base,source:path.join(base,'source'),snapshot:path.join(base,'snapshot'),
    muse:path.join(base,'muse'),review:path.join(base,'review.json'),prepared:path.join(base,'prepared.json'),
    imported:path.join(base,'imported.json'),published:path.join(base,'published.json')};
}
function planned(r,p){
  regularDir(p.base);regularDir(p.source);
  if(txt(p.source,['remote','get-url','origin'])!==sourceURL(r))throw Error('Unexpected source origin');
  if(!SHA.test(r.pin))throw Error('Exact source pin required');
  git(p.source,['merge-base','--is-ancestor',r.pin,'refs/heads/main']);
  return {schema:'gitporch.muse-fleet-review.v1',source:sourceURL(r),destination:targetURL(r),
    scope:'EXACT_ACTIVE_TREE_NEW_PARENTLESS_COMMIT',inventory:inventory(p.source,r.pin),
    publicationAuthorized:false};
}
function reviewed(r,p,digest){
  if(!DIGEST.test(digest))throw Error('Exact reviewed manifest SHA-256 required');
  const raw=load(p.review),v=objectJSON(raw.toString(),'review');
  if(!SHA.test(v.inventory?.pin)||hash(raw)!==digest||!raw.equals(jsonBytes(planned({...r,pin:v.inventory.pin},p))))throw Error('Reviewed manifest or source changed');
  return v.inventory;
}
function prepReceipt(p,inv,digest){
  const v=objectJSON(load(p.prepared).toString(),'prepare receipt');
  if(v.reviewSha256!==digest||v.sourceTree!==inv.tree)throw Error('Prepare receipt mismatch');
  regularDir(p.snapshot);
  verifySnapshot(p.snapshot,inv,v.gitCommit);
  return v;
}
// Accept observed legacy snake_case and rc15 camelCase wire fields, but
// never prefer one over a contradictory alias. Required fields remain required.
function field(obj,snake,camel){
  if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('Invalid Muse receipt object');
  const a=Object.hasOwn(obj,snake),b=Object.hasOwn(obj,camel);
  if(a&&b&&!eq(obj[snake],obj[camel]))throw Error('Conflicting Muse receipt aliases: '+snake);
  if(!a&&!b)throw Error('Missing Muse receipt field: '+snake);
  return a?obj[snake]:obj[camel];
}
function canonicalId(value){
  if(typeof value!=='string'||! /^(?:sha256:)?[a-f0-9]{64}$/.test(value))throw Error('Invalid stored Muse identifier');
  return 'sha256:'+value.replace(/^sha256:/,'');
}
export function verifyImportStatus(status,gitCommit){
  const last=field(status,'last_import','lastImport');
  if(field(last,'git_sha','gitSha')!==gitCommit||
    field(last,'git_ref','gitRef')!=='main'||field(last,'muse_branch','museBranch')!=='main'||
    field(last,'commits_written','commitsWritten')!==1||
    field(status.drift,'git_commits_since_import','gitCommitsSinceImport')!==0)
    throw Error('Import receipt mismatch');
  const id=field(last,'muse_commit_id','museCommitId');
  if(typeof id!=='string'||!ID.test(id))throw Error('Invalid imported Muse head');
  return id;
}
export function verifyStoredRoot(record,id,gitCommit){
  if(canonicalId(field(record,'commit_id','commitId'))!==id||
    field(record.metadata,'git_sha','gitSha')!==gitCommit||
    field(record,'parent_commit_id','parentCommitId')!==null||
    field(record,'parent2_commit_id','parent2CommitId')!==null)
    throw Error('Stored Muse root mismatch');
  return canonicalId(field(record,'snapshot_id','snapshotId'));
}
export function verifyStoredManifest(snap,sid,inv){
  if(canonicalId(field(snap,'snapshot_id','snapshotId'))!==sid||!snap.manifest||
    typeof snap.manifest!=='object'||Array.isArray(snap.manifest)||
    Object.values(snap.manifest).some(id=>typeof id!=='string'||! /^(?:sha256:)?[a-f0-9]{64}$/.test(id))||
    !eq(Object.keys(snap.manifest).sort(),inv.entries.map(e=>e.path).sort()))
    throw Error('Stored Muse manifest paths mismatch');
  return new Set(Object.values(snap.manifest).map(id=>id.replace(/^sha256:/,''))).size;
}
export function verifyMuse(dir,snapshot,inv,gitCommit){
  regularDir(dir);
  const status=objectJSON(muse(dir,['bridge','git-status','--git-dir',snapshot,'--json']),'bridge status');
  const id=verifyImportStatus(status,gitCommit);
  const commits=muse(dir,['log']).split(/\r?\n/).filter(s=>s.startsWith('commit '));
  if(commits.length!==1||!commits[0].startsWith('commit '+id+' (HEAD -> main)'))throw Error('Unexpected Muse head or history');
  const record=objectJSON(muse(dir,['read-commit',id,'--json']),'commit');
  const sid=verifyStoredRoot(record,id,gitCommit);
  const snap=objectJSON(muse(dir,['read-snapshot',sid,'--json']),'snapshot');
  const storedManifestObjects=verifyStoredManifest(snap,sid,inv);
  exactWorktree(dir,inv,{museTree:true});
  return {museCommit:id,files:inv.files,workingTreeBytesVerified:true,storedManifestPathsVerified:true,
    storedManifestObjects,
    storedObjectBytesIndependentlyRead:false,executableModesInMuseVerified:false};
}
export function parsePushSummary(output,expectedHead,files){
  if(!ID.test(expectedHead)||!Number.isSafeInteger(files)||files<1)throw Error('Invalid push expectation');
  const match=new RegExp('Pushed 1 commit\\(s\\), (\\d+) object\\(s\\) to origin/main \\('+expectedHead+'\\)').exec(output);
  const count=match?Number(match[1]):-1;
  // Identical blobs can deduplicate, so never equate transmitted objects with paths.
  if(!Number.isSafeInteger(count)||count<0||count>files)throw Error('Push receipt unexpected; inspect remote, do not retry blindly');
  return count;
}
function main(args){
  if(args.length===1&&args[0]==='list'){
    console.log(JSON.stringify(fleet,null,2));return;
  }
  const [action,name,workspace,digest,approval,expectedHead,...extra]=args;
  if(!['plan','prepare','import','resume','publish'].includes(action)||!name||!workspace||extra.length)throw Error('Usage: muse-fleet list | plan REPO WORKSPACE [--pin EXACT_SHA] | prepare REPO WORKSPACE DIGEST --rights-reviewed | import REPO WORKSPACE DIGEST | resume REPO WORKSPACE DIGEST MUSE_HEAD | publish REPO WORKSPACE DIGEST --publish-public MUSE_HEAD');
  const r=repoEntry(name),p=paths(workspace,r);
  if(action==='plan'){
    if(digest!==undefined&&(digest!=='--pin'||!SHA.test(approval)||expectedHead!==undefined))throw Error('Expected optional --pin EXACT_SHA');
    fresh(p.base);fs.mkdirSync(p.base,{mode:0o700});
    git(p.base,['-c','http.followRedirects=false','-c','credential.helper=','clone','--no-checkout','--no-tags',
      '--single-branch','--branch','main','--no-recurse-submodules',sourceURL(r),p.source],{timeout:600000,max:LIMIT.manifest});
    const v=planned({...r,pin:digest==='--pin'?approval:r.pin},p),reviewSha256=save(p.review,v);
    console.log(JSON.stringify({repository:r.source,review:p.review,reviewSha256,files:v.inventory.files,
      bytes:v.inventory.bytes,reviewFlags:v.inventory.reviewFlags,destination:v.destination},null,2));
    return;
  }
  const inv=reviewed(r,p,digest);
  if(action==='prepare'){
    if(approval!=='--rights-reviewed'||expectedHead!==undefined)throw Error('Explicit retained-source rights and sensitive-material review required');
    fresh(p.prepared);
    const gitCommit=prepareSnapshot(p.source,p.snapshot,inv);
    const v={reviewSha256:digest,sourceTree:inv.tree,gitCommit,operatorReviewDeclared:true,independentRightsVerification:false};
    save(p.prepared,v);console.log(JSON.stringify(v,null,2));return;
  }
  const prepared=prepReceipt(p,inv,digest);
  if(prepared.operatorReviewDeclared!==true)throw Error('Operator review not declared');
  if(action==='import'||action==='resume'){
    if(action==='import'&&approval!==undefined)throw Error('Unexpected import arguments');
    if(action==='resume'&&(typeof approval!=='string'||!ID.test(approval)||expectedHead!==undefined))
      throw Error('Resume requires explicit existing Muse head');
    fresh(p.imported);fresh(p.published);
    if(action==='import'){
      fresh(p.muse);fs.mkdirSync(p.muse,{mode:0o700});
      muse(p.muse,['init','--domain','code']);
      muse(p.muse,['bridge','git-import',p.snapshot,'--branch','main']);
      muse(p.muse,['checkout','--force','main']);
    }else{
      regularDir(p.muse);
      regularDir(path.join(p.muse,'.muse'));
      if(/^origin\s/m.test(muse(p.muse,['remote','-v'])))throw Error('Existing origin; inspect remote manually');
    }
    const version=muse(p.muse,['--version']).trim();
    const result=verifyMuse(p.muse,p.snapshot,inv,prepared.gitCommit);
    if(action==='resume'&&result.museCommit!==approval)throw Error('Resume head differs from explicit expected head');
    const analysis=muse(p.muse,['bridge','analyze']);
    if(!/\b0 failed\b/.test(analysis))throw Error('Semantic analysis success not established');
    const checked=verifyMuse(p.muse,p.snapshot,inv,prepared.gitCommit);
    if(!eq(checked,result))throw Error('Import changed during semantic analysis');
    const v={...checked,reviewSha256:digest,gitCommit:prepared.gitCommit,version,semanticAnalysisPassed:true,publicationPerformed:false,resumedExistingImport:action==='resume'};
    save(p.imported,v);console.log(JSON.stringify(v,null,2));return;
  }
  if(approval!=='--publish-public'||!ID.test(expectedHead))throw Error('Explicit public publication flag and reviewed Muse head required');
  fresh(p.published);
  const prior=objectJSON(load(p.imported).toString(),'import receipt');
  const current=verifyMuse(p.muse,p.snapshot,inv,prepared.gitCommit);
  if(prior.reviewSha256!==digest||prior.gitCommit!==prepared.gitCommit||prior.semanticAnalysisPassed!==true||
    prior.museCommit!==expectedHead||current.museCommit!==expectedHead)throw Error('Approved Muse head mismatch');
  if(['MUSE_AGENT_KEY','MUSE_AGENT_KEY_FD','MUSE_AGENT_HANDLE'].some(k=>process.env[k]))throw Error('Use the human operator keychain, not CI agent environment credentials');
  const auth=muse(p.muse,['auth','whoami','--hub','https://musehub.ai']);
  if(!/^\s*Handle:\s*michaelwave369\s*$/m.test(auth)||!/^\s*Hub:\s*musehub\.ai\s*$/m.test(auth))throw Error('Unexpected MuseHub identity');
  if(/^origin\s/m.test(muse(p.muse,['remote','-v'])))throw Error('Origin already exists; inspect manually, no automatic retry');
  muse(p.muse,['config','set','signing.hub','https://musehub.ai']);
  muse(p.muse,['hub','connect','https://musehub.ai']);
  const created=muse(p.muse,['hub','repo','create','--name',r.slug]);
  if(!created.includes('Repository created: michaelwave369/'+r.slug)||
    !created.includes('URL:  '+targetURL(r))||!created.includes('Visibility: public')||!created.includes('Init: no'))
    throw Error('Repository creation receipt unexpected; inspect remote before retry');
  muse(p.muse,['remote','add','origin',targetURL(r)]);
  const push=muse(p.muse,['push','origin','main'],{timeout:300000});
  const objectsReportedByPush=parsePushSummary(push,expectedHead,inv.files);
  const remotes=muse(p.muse,['remote','-v']).split(/\r?\n/).filter(s=>/^origin\s/.test(s));
  if(remotes.length!==2||!remotes.every(s=>s.includes(targetURL(r)+' @ '+expectedHead)))throw Error('Remote tracking head not confirmed');
  const v={sourceCommit:inv.pin,sourceTree:inv.tree,gitCommit:prepared.gitCommit,museCommit:expectedHead,
    reviewSha256:digest,files:inv.files,objectsReportedByPush,destination:targetURL(r),publicationAcknowledged:true,
    trackingHeadMatched:true,independentRemoteReadback:false,rightsIndependentlyVerified:false};
  save(p.published,v);console.log(JSON.stringify(v,null,2));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{main(process.argv.slice(2));}catch(e){console.error('[Muse fleet] '+e.message);process.exitCode=1;}
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inventory, prepareSnapshot, verifySnapshot, parsePushSummary, verifyImportStatus, verifyStoredRoot, verifyStoredManifest } from '../src/muse-fleet.mjs';

const git=(dir,...args)=>execFileSync('git',['-C',dir,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid',
  '-c','commit.gpgsign=false','-c','core.autocrlf=false',...args],{encoding:'utf8'}).trim();
const cli=fileURLToPath(new URL('../src/muse-fleet.mjs',import.meta.url));
function fixture(fn){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'porch-fleet-'));
  try{
    const source=path.join(root,'source');
    fs.mkdirSync(source);git(source,'init','--initial-branch=main');
    fs.writeFileSync(path.join(source,'LICENSE'),'fixture license\n');
    fs.writeFileSync(path.join(source,'old.txt'),'historical content\n');
    git(source,'add','.');git(source,'commit','-m','old');
    const old=git(source,'rev-parse','HEAD');
    fs.unlinkSync(path.join(source,'old.txt'));
    fs.mkdirSync(path.join(source,'src'));
    fs.writeFileSync(path.join(source,'src','main.js'),'export const ok = true;\n');
    fs.writeFileSync(path.join(source,'asset.bin'),Buffer.from([0,255,1,2]));
    git(source,'add','-A');git(source,'commit','-m','current');
    const pin=git(source,'rev-parse','HEAD');
    fn({root,source,pin,old,dest:path.join(root,'release')});
  }finally{fs.rmSync(root,{recursive:true,force:true});}
}
test('fleet list identifies fourteen unique exact pins, including Agentora and GitPorch',()=>{
  const value=JSON.parse(execFileSync(process.execPath,[cli,'list'],{encoding:'utf8'}));
  assert.equal(value.repositories.length,14);
  assert.equal(new Set(value.repositories.map(x=>x.slug)).size,14);
  assert.equal(value.repositories[0].source,'GitPorch');
  assert.equal(value.repositories[1].source,'Agentora');
  assert.equal(value.repositories[2].source,'PhiMadaPrime');
  assert.ok(value.repositories.every(x=>/^[a-f0-9]{40}$/.test(x.pin)&&x.branch==='main'));
});
test('exact active source tree, binary bytes, isolated commit, historical objects excluded',()=>fixture(({source,pin,old,dest})=>{
  const inv=inventory(source,pin);
  assert.equal(inv.files,3);
  assert.equal(inv.rightsIndependentlyVerified,false);
  assert.ok(inv.reviewFlags.some(f=>f.kind==='binary_asset_review'&&f.path==='asset.bin'));
  const before=git(source,'rev-parse','HEAD');
  const commit=prepareSnapshot(source,dest,inv);
  assert.equal(git(dest,'rev-parse','HEAD^{tree}'),inv.tree);
  assert.equal(git(dest,'rev-list','--parents','--all'),commit);
  assert.equal(git(dest,'remote'),'');
  const oldObject=spawnSync('git',['-C',dest,'cat-file','-e',old]);
  assert.notEqual(oldObject.status,0);
  assert.equal(fs.existsSync(path.join(dest,'old.txt')),false);
  assert.deepEqual(fs.readFileSync(path.join(dest,'asset.bin')),Buffer.from([0,255,1,2]));
  assert.equal(git(source,'rev-parse','HEAD'),before);
  assert.equal(git(source,'status','--porcelain'),'');
  verifySnapshot(dest,inv,commit);
  fs.writeFileSync(path.join(dest,'src','main.js'),'changed');
  assert.throws(()=>verifySnapshot(dest,inv,commit),/Working-tree mismatch/);
  assert.throws(()=>prepareSnapshot(source,dest,inv),/Destination already exists/);
}));
test('refuse mismatched inventory, extra files, and source-nested destinations',()=>fixture(({source,pin,dest})=>{
  const inv=inventory(source,pin);
  assert.throws(()=>prepareSnapshot(source,dest,{...inv,files:99}),/inventory changed/);
  assert.equal(fs.existsSync(dest),false);
  assert.throws(()=>prepareSnapshot(source,path.join(source,'unsafe'),inv),/outside source/);
  const commit=prepareSnapshot(source,dest,inv);
  fs.writeFileSync(path.join(dest,'extra.txt'),'unexpected');
  assert.throws(()=>verifySnapshot(dest,inv,commit),/Working-tree mismatch/);
}));
test('LFS pointers fail closed rather than publish incomplete assets',()=>fixture(({source})=>{
  fs.writeFileSync(path.join(source,'large.bin'),'version https://git-lfs.github.com/spec/v1\noid sha256:'+'a'.repeat(64)+'\nsize 10\n');
  git(source,'add','.');git(source,'commit','-m','pointer');
  assert.throws(()=>inventory(source,git(source,'rev-parse','HEAD')),/LFS pointer/);
}));
test('sensitive-pattern hints are not secret or license clearance',()=>fixture(({source})=>{
  fs.writeFileSync(path.join(source,'.env.example'),'PLACEHOLDER=not_a_secret\n');
  git(source,'add','.');git(source,'commit','-m','example');
  const inv=inventory(source,git(source,'rev-parse','HEAD'));
  assert.ok(inv.reviewFlags.some(f=>f.path==='.env.example'&&f.kind==='possible_sensitive_material_review'));
  assert.equal(inv.secretScanComplete,false);
  assert.equal(inv.rightsIndependentlyVerified,false);
}));
test('no unselected repository or accidental public action without a pinned review',()=>fixture(({root})=>{
  for(const args of [['plan','not-on-fleet',root],['publish','Agentora',root,'0'.repeat(64),'--publish-public','sha256:'+'a'.repeat(64)]]){
    const result=spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
    assert.notEqual(result.status,0);
  }
  assert.equal(fs.existsSync(path.join(root,'agentora')),false);
}));

test('push acknowledgements bind exact head without treating deduplicated blobs as paths',()=>{
  const head='sha256:'+'a'.repeat(64);
  const ack='✅ Pushed 1 commit(s), 2 object(s) to origin/main ('+head+')';
  assert.equal(parsePushSummary(ack,head,3),2);
  assert.throws(()=>parsePushSummary(ack,'sha256:'+'b'.repeat(64),3),/Push receipt unexpected/);
  assert.throws(()=>parsePushSummary(ack,head,1),/Push receipt unexpected/);
  assert.throws(()=>parsePushSummary('nothing pushed',head,3),/Push receipt unexpected/);
});
test('invalid explicit pin refuses before allocating workspace or cloning',()=>fixture(({root})=>{
  const result=spawnSync(process.execPath,[cli,'plan','GitPorch',root,'--pin','main'],{encoding:'utf8'});
  assert.notEqual(result.status,0);
  assert.equal(fs.existsSync(path.join(root,'gitporch')),false);
}));

const observedGit='70064ee1ea96645b3bf88003f16d747e6a23c2a3';
const observedMuse='sha256:2212a3e8228100a96d2050be5a7bd9fc96684aa4b7887a58053a2d2e563d82e5';
const legacy=()=>({last_import:{git_sha:observedGit,git_ref:'main',git_remote:'',muse_branch:'main',muse_commit_id:observedMuse,commits_written:1},last_export:{},drift:{git_commits_since_import:0,muse_commits_since_export:null}});
const rc15=()=>({lastImport:{gitSha:observedGit,gitRef:'main',gitRemote:'',museBranch:'main',museCommitId:observedMuse,importedAt:'2026-12-01T20:04:09.632284+00:00',commitsWritten:1},lastExport:{},drift:{gitCommitsSinceImport:0,museCommitsSinceExport:null}});
test('actual rc15 import receipt and legacy field names both retain exact identity and drift checks',()=>{
  assert.equal(verifyImportStatus(rc15(),observedGit),observedMuse);
  assert.equal(verifyImportStatus(legacy(),observedGit),observedMuse);
  const wrong=rc15();wrong.lastImport.gitSha='0'.repeat(40);
  assert.throws(()=>verifyImportStatus(wrong,observedGit),/Import receipt mismatch/);
  const drift=rc15();drift.drift.gitCommitsSinceImport=1;
  assert.throws(()=>verifyImportStatus(drift,observedGit),/Import receipt mismatch/);
  const count=rc15();count.lastImport.commitsWritten='1';
  assert.throws(()=>verifyImportStatus(count,observedGit),/Import receipt mismatch/);
});
test('missing or contradictory compatibility aliases fail closed',()=>{
  const bad=rc15();bad.lastImport.git_sha='0'.repeat(40);
  assert.throws(()=>verifyImportStatus(bad,observedGit),/Conflicting Muse receipt aliases/);
  const missing=rc15();delete missing.drift.gitCommitsSinceImport;
  assert.throws(()=>verifyImportStatus(missing,observedGit),/Missing Muse receipt field/);
});
test('stored root and snapshot aliases preserve explicit parentlessness and exact path set',()=>{
  // Synthetic readback examples; actual rc15 read-commit/read-snapshot not yet observed.
  const sid='sha256:'+'b'.repeat(64);
  const root={commitId:observedMuse,metadata:{gitSha:observedGit},parentCommitId:null,parent2CommitId:null,snapshotId:sid};
  assert.equal(verifyStoredRoot(root,observedMuse,observedGit),sid);
  assert.equal(verifyStoredRoot({commit_id:observedMuse,metadata:{git_sha:observedGit},parent_commit_id:null,parent2_commit_id:null,snapshot_id:sid},observedMuse,observedGit),sid);
  assert.throws(()=>verifyStoredRoot({...root,parentCommitId:observedMuse},observedMuse,observedGit),/Stored Muse root mismatch/);
  const missing={...root};delete missing.parent2CommitId;
  assert.throws(()=>verifyStoredRoot(missing,observedMuse,observedGit),/Missing Muse receipt field/);
  const inv={entries:[{path:'a'},{path:'b'}]};
  const manifest={a:'sha256:'+'c'.repeat(64),b:'c'.repeat(64)};
  assert.equal(verifyStoredManifest({snapshotId:sid,manifest},sid,inv),1);
  assert.equal(verifyStoredManifest({snapshot_id:sid,manifest},sid,inv),1);
  assert.throws(()=>verifyStoredManifest({snapshotId:sid,manifest:{...manifest,c:manifest.a}},sid,inv),/Stored Muse manifest paths mismatch/);
  assert.throws(()=>verifyStoredManifest({snapshotId:sid,manifest:{a:manifest.a}},sid,inv),/Stored Muse manifest paths mismatch/);
});

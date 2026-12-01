import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createSnapshot} from '../src/muse-anc-snapshot.mjs';
import {inspectTree,scopeFlags,assertIsolation} from '../src/muse-anc-clean-snapshot.mjs';
const git=(dir,...args)=>execFileSync('git',['-C',dir,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false',...args],{encoding:'utf8'}).trim();
test('scope exception binds exact notice blob and not arbitrary content',()=>{
  assert.deepEqual(scopeFlags({path:'README.md',text:'local evidence',oid:'0'.repeat(40)}),[]);
  assert.ok(scopeFlags({path:'README.md',text:'TIEKAT',oid:'0'.repeat(40)}).includes('RETIRED_NAME'));
  assert.ok(scopeFlags({path:'LICENSE_HISTORY.md',text:'Hemavit',oid:'0'.repeat(40)}).includes('RETIRED_NAME'));
  assert.deepEqual(scopeFlags({path:'LICENSE_HISTORY.md',text:'Hemavit',oid:'5840b4b7cbd1145b6f0acff73e90cfcfd62d5e92'}),[]);
  assert.ok(scopeFlags({path:'test.py',text:'from anc.continuity import x',oid:'0'.repeat(40)}).includes('RETIRED_REFERENCE'));
});
test('exact parentless snapshot rejects even unreachable injected Git objects',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'anc-clean-r013-'));
  try{
    const src=path.join(tmp,'source'),dest=path.join(tmp,'snapshot');
    fs.mkdirSync(src);git(src,'init','-b','main');
    fs.writeFileSync(path.join(src,'a.py'),'old=1\n');git(src,'add','.');git(src,'commit','-m','old');
    fs.writeFileSync(path.join(src,'a.py'),'new=1\n');git(src,'add','.');git(src,'commit','-m','new');
    const pin=git(src,'rev-parse','HEAD'),tree=git(src,'rev-parse','HEAD^{tree}');
    const p=createSnapshot(src,dest,pin,tree);
    assert.deepEqual(inspectTree(dest,p.syntheticGitCommit,tree),inspectTree(src,pin,tree));
    assert.equal(assertIsolation(dest,p.syntheticGitCommit,pin,tree).originalCommitPresent,false);
    fs.writeFileSync(path.join(tmp,'extra'),'unreachable');
    git(dest,'hash-object','-w',path.join(tmp,'extra'));
    assert.throws(()=>assertIsolation(dest,p.syntheticGitCommit,pin,tree),/object isolation mismatch/);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createSnapshot } from '../src/muse-anc-snapshot.mjs';
const git=(dir,...args)=>execFileSync('git',['-C',dir,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false',...args],{encoding:'utf8'}).trim();
test('exact pinned tree becomes a new isolated one-commit repository, source unchanged',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'muse-anc-r010-'));
  try{
    const source=path.join(tmp,'source'),dest=path.join(tmp,'snapshot');
    fs.mkdirSync(source);git(source,'init','-b','main');
    fs.writeFileSync(path.join(source,'a.txt'),'first\n');git(source,'add','.');git(source,'commit','-m','first');
    const pin=git(source,'rev-parse','HEAD'),tree=git(source,'rev-parse','HEAD^{tree}');
    fs.writeFileSync(path.join(source,'a.txt'),'second\n');git(source,'add','.');git(source,'commit','-m','second');
    const head=git(source,'rev-parse','HEAD');
    assert.throws(()=>createSnapshot(source,dest,pin,'0'.repeat(40)),/pin mismatch/);
    assert.equal(fs.existsSync(dest),false);
    const result=createSnapshot(source,dest,pin,tree);
    assert.equal(result.originalGitCommit,pin);
    assert.equal(result.originalHistoryImported,false);
    assert.equal(result.baseline.commits.length,1);
    assert.equal(result.baseline.commits[0].parents.length,0);
    assert.equal(git(dest,'rev-parse','HEAD^{tree}'),tree);
    assert.equal(git(dest,'remote'),'');
    assert.notEqual(result.syntheticGitCommit,pin);
    assert.equal(fs.readFileSync(path.join(dest,'a.txt'),'utf8'),'first\n');
    assert.equal(git(source,'rev-parse','HEAD'),head);
    assert.equal(git(source,'status','--porcelain'),'');
    assert.throws(()=>createSnapshot(source,dest,pin,tree),/fresh destination/);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

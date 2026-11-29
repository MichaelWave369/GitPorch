import test from 'node:test';
import assert from 'node:assert/strict';
import {ANC_HISTORY_PIN,ANC_HISTORY_PROFILE,requireAncProfile} from '../src/muse-anc-history-profile.mjs';
import {verifyReadbacks} from '../src/muse-history-verify.mjs';
test('expanded ANC history is explicitly pinned; default limits preserved',()=>{
  assert.equal(ANC_HISTORY_PROFILE.commits,192);
  const commits=Array.from({length:141},(_,i)=>({gitSha:i===140?ANC_HISTORY_PIN:String(i).padStart(40,'0'),parents:[],files:[]}));
  const baseline={schema:'gitporch.muse-git-history-baseline.v1',source:{head:ANC_HISTORY_PIN,commitCount:141},commits};
  requireAncProfile(baseline);
  assert.throws(()=>requireAncProfile({...baseline,source:{...baseline.source,head:'0'.repeat(40)}}),/exact pinned/);
  assert.throws(()=>verifyReadbacks(baseline,[],{records:[],blobs:{}}),/Invalid baseline/);
  const report=verifyReadbacks(baseline,[],{records:[],blobs:{}},'anc-r011');
  assert.equal(report.status,'FAIL_OR_INCOMPLETE_HISTORY');
  assert.equal(report.gitCommitCount,141);
});

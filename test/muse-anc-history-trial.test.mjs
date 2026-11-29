import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBaseline,BASELINE_SHA256} from '../src/muse-anc-history-trial.mjs';
import {readFileSync} from 'node:fs';
test('R0.12 rejects forged baseline before parsing or invoking Muse',()=>{
  assert.match(BASELINE_SHA256,/^[a-f0-9]{64}$/);
  assert.throws(()=>validateBaseline(Buffer.from('{}')),/digest mismatch/);
  assert.throws(()=>validateBaseline(Buffer.alloc(32*1024*1024+1)),/digest mismatch/);
  assert.throws(()=>validateBaseline('{}'),/digest mismatch/);
});
test('R0.12 manual trial retains explicit code-domain, merge and no-push gates',()=>{
  const script=readFileSync(new URL('../scripts/muse-live-anc-history.sh',import.meta.url),'utf8');
  const workflow=readFileSync(new URL('../.github/workflows/muse-anc-history-pilot.yml',import.meta.url),'utf8');
  assert.match(script,/RUN_DISPOSABLE_ANC_FULL_HISTORY_TEST/);
  assert.match(script,/muse init --domain code/);
  assert.match(script,/git-import[^\n]+--preserve-merge-commits --json/);
  assert.match(script,/git-export[^\n]+--no-push --json/);
  assert.doesNotMatch(script,/\bmuse (?:push|hub connect|remote add)\b/);
  assert.match(script,/cmp "\$ROOT\/git-history-baseline.json" "\$ROOT\/git-history-after.json"/);
  assert.match(workflow,/workflow_dispatch:/);
  assert.doesNotMatch(workflow,/^  (?:pull_request|push):/m);
  assert.match(workflow,/sha256sum --check --status/);
});

#!/usr/bin/env node
// R0.12 pinned original-history readback and packet wrapper.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {requireAncProfile} from './muse-anc-history-profile.mjs';
import {captureReadbacks,eventsFromNDJSON,verifyReadbacks} from './muse-history-verify.mjs';
import {assembleMuseEvidencePacket} from './muse-bridge-evidence-packet.mjs';

export const BASELINE_SHA256='90cfb89ded0de876d7de1b45a6b234733ab9d4c5bea807c7d204e1f65721de91';
const MAX_BASELINE=32*1024*1024;
const MAX_LOG=1024*1024;
function read(file,limit){
  if(!path.isAbsolute(file))throw Error('absolute evidence path required');
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size<1||stat.size>limit)throw Error('invalid or oversized evidence file');
  const data=fs.readFileSync(file);
  if(data.length!==stat.size)throw Error('evidence size changed');
  return data;
}
export function validateBaseline(raw){
  if(!Buffer.isBuffer(raw)||raw.length>MAX_BASELINE||
      createHash('sha256').update(raw).digest('hex')!==BASELINE_SHA256)
    throw Error('original ANC baseline digest mismatch');
  const b=JSON.parse(raw.toString('utf8'));
  requireAncProfile(b);
  return b;
}
function emit(result){
  const raw=JSON.stringify(result,null,2)+'\n';
  if(Buffer.byteLength(raw)>MAX_BASELINE)throw Error('readback report exceeds evidence budget');
  process.stdout.write(raw);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [action,...args]=process.argv.slice(2);
    if(action==='check'&&args.length===1){
      const b=validateBaseline(read(args[0],MAX_BASELINE));
      emit({baselineSha256:BASELINE_SHA256,commits:b.commits.length});
    }else if(action==='capture'&&args.length===3){
      const [baseline,events,museDir]=args;
      const b=validateBaseline(read(baseline,MAX_BASELINE));
      const e=eventsFromNDJSON(read(events,MAX_LOG).toString('utf8'));
      // Capture only structured records and raw blob digests. No raw source dump
      // or per-object stdout logs; failure stderr is retained by the runner.
      const captured=captureReadbacks(museDir,e,undefined,b);
      const result=verifyReadbacks(b,e,captured,'anc-r011');
      emit({...result,baselineSha256:BASELINE_SHA256,capture:captured});
      if(result.status!=='PASS_DAG_AND_HISTORICAL_BLOBS_ONLY')process.exitCode=2;
    }else if(action==='packet'&&args.length===6){
      const [source,mirror,statusReceipt,versionLog,importLog,exportLog]=args;
      const result=assembleMuseEvidencePacket({source,mirror,statusReceipt,versionLog,importLog,exportLog,historyProfile:'anc-r011'});
      emit(result);
      if(result.status!=='GIT_CHECKS_PASS_LOGS_PRESENT_HUMAN_REVIEW_REQUIRED')process.exitCode=2;
    }else throw Error('Usage: check BASELINE | capture BASELINE EVENTS MUSE_DIR | packet SOURCE MIRROR STATUS VERSION IMPORT EXPORT');
  }catch(e){console.error('[Muse ANC R0.12] '+e.message);process.exitCode=1;}
}

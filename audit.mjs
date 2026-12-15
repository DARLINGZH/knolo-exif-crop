// Recheck a saved viewer report without reading a photograph. A successful
// audit validates consistency with local evidence, never the pixels themselves.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual as same } from 'node:util';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { locate } from './crop.mjs';
import { required, relevance } from './rules.mjs';
import { readRequest } from './request-json.mjs';

const root=import.meta.dirname;
const path=name=>resolve(root,'evidence',name);
const read=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const references=read(path('verification.json'));
const scope='report-consistency-only';
const result=(status,extra={})=>({status,scope,pixelsVerified:false,...extra});

// Only locally selected IDs reach the filesystem. Report fields are never
// passed to a command or used as file paths.
function checkRule(expected,id) {
  const row=references.find(r=>r.id===id);
  const ref=references.find(r=>r.id===expected);
  const file=path(id+'.json');
  const bytes=readFileSync(file);
  const digest='sha256-'+createHash('sha256').update(bytes).digest('hex');
  const verify=JSON.parse(execFileSync(process.execPath,[
    resolve(root,'node_modules/@knolo/cli/bin/knolo.mjs'),'receipt','verify',file,'--pack',path('files.v5')
  ],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:30000,windowsHide:true}));
  if(!verify.ok || !verify.redactedCaller || verify.decision!=='allow' ||
     !same(verify,row.verify) || digest!==row.cite.bundleSha256)throw Error('Evidence mismatch');
  const {query,terms,note:source,range,cite}=row;
  const decision=relevance(ref,JSON.parse(bytes).receipt);
  return {expected,id,query,terms,source,bytes:row.bytes,range,decision,verify,cite};
}

function audit(r) {
  if(r?.format!=='cropproof-report-v1')return result('INVALID_REPORT');
  const fields=['format','status','source','fileTag','override','injectedFault','input','plan',
    'comparedPixels','differentPixels','recordedRules'];
  if(!same(Object.keys(r).sort(),fields.sort()))return result('INVALID_REPORT');
  const {input,source,fileTag,override,injectedFault,comparedPixels,differentPixels}=r;
  const plan=locate(input);
  const {width,height,crop,orientation,mirrored,pixels}=input;
  const [l,t,right,bottom]=crop;
  const rows=bottom-t;
  if(!same(input,{width,height,crop,orientation,mirrored,pixels}) ||
     !['illustration','jpeg'].includes(source) ||
     (source==='illustration' && (width!==800 || height!==480 || fileTag!==7)) ||
     (fileTag!==null && (!Number.isInteger(fileTag) || fileTag<1 || fileTag>8)) ||
     override!==(orientation!==fileTag) || Math.max(width,height)>8192 || width*height>16000000 ||
     !['none','raw query','limited excerpt','reverse rows'].includes(injectedFault) ||
     (injectedFault!=='none' && (orientation!==7 || mirrored || pixels!=='stored')))
    return result('INVALID_REPORT');
  if(!same(plan,r.plan))return result('PLAN_MISMATCH');
  if(comparedPixels!==(right-l)*rows || !Number.isSafeInteger(differentPixels) || differentPixels<0 ||
     differentPixels>comparedPixels || (injectedFault==='reverse rows' &&
       (differentPixels%2!==0 || differentPixels>(right-l)*(rows-rows%2))))
    return result('COUNT_MISMATCH');
  const ids=required(input);
  let rules;
  try {
    rules=ids.map((id,i)=>checkRule(id,i===0 && injectedFault==='raw query'?'raw7':
      i===0 && injectedFault==='limited excerpt'?'short7':id));
  } catch {return result('UNVERIFIED')}
  if(!same(rules,r.recordedRules))return result('EVIDENCE_MISMATCH');
  const status=rules.find(x=>x.decision!=='PASS')?.decision ??
    (differentPixels?'WRONG_ORDER':injectedFault==='reverse rows'?'AMBIGUOUS':'PASS');
  if(status!==r.status)return result('DECISION_MISMATCH');
  return result(status==='PASS'?'CONSISTENT':'BLOCKED',{viewerStatus:status,checked:ids});
}

// A computed edge can be -0. The viewer exports that coordinate as 0.
// Only normalize coordinates after the exact JSON number checks.
function readAuditFile(args) {
  const value=readRequest(args);
  const crop=value?.input?.crop;
  if(Array.isArray(crop))value.input.crop=crop.map(x=>x===0?0:x);
  return value;
}

// A perfectly consistent report can still belong to the previous crop.
// The job comes from the caller, never from a path in the report.
function run(args) {
  if(args[0]!=='--expect-input')return audit(readAuditFile(args));
  if(args.length!==3)return result('INVALID_INPUT');
  let job;
  try {
    job=readAuditFile([args[1]]);
    if(!same(Object.keys(job),['input']) ||
       !same(Object.keys(job.input).sort(),['crop','height','mirrored','orientation','pixels','width']))
      return result('INVALID_INPUT');
    locate(job.input);
  } catch {return result('INVALID_INPUT')}
  const report=readAuditFile([args[2]]);
  if(report?.format!=='cropproof-report-v1')return result('INVALID_REPORT');
  if(!same(report.input,job.input))return result('INPUT_MISMATCH');
  return {...audit(report),inputMatched:true};
}

let answer;
try {answer=run(process.argv.slice(2))}
catch {answer=result('INVALID_REPORT')}
console.log(JSON.stringify(answer,null,2));
if(answer.status!=='CONSISTENT')process.exitCode=1;

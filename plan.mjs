import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {verifyKnoloReceiptBundleV1} from '@knolo/core';
import {locate} from './crop.mjs';
import {required,relevance} from './rules.mjs';
import {parseRequest,readRequest} from './request-json.mjs';

const root=import.meta.dirname;
const file=name=>resolve(root,'evidence',name);
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const references=json(file('verification.json'));
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const only=(x,fields)=>object(x) && Object.keys(x).every(k=>fields.includes(k));
function check(request) {
  // A report includes input too. Never reinterpret it as a fresh request.
  if(!only(request,['input','receipts','proposed']))return {status:'INVALID_INPUT'};
  const {input,receipts={},proposed}=request;
  if(!only(input,['orientation','pixels','mirrored','width','height','crop']) ||
     !object(receipts) || !Object.values(receipts).every(v=>typeof v==='string' && v.trim()) ||
     (proposed!==undefined && !only(proposed,['bounds','orientAfterCrop','mirrorAfterOrientation','display'])))
    return {status:'INVALID_INPUT'};
  if(input?.orientation==null || input.pixels==null || input.mirrored==null)
    return {status:'NEED_CONTEXT'};
  const plan=locate(input);
  const keys=required(input);
  if(Object.keys(receipts).some(k=>!keys.includes(k)))return {status:'UNEXPECTED_RULE'};
  const used=[];
  let image;
  for(const id of keys) {
    const ref=references.find(r=>r.id===id);
    const bundle=Object.hasOwn(receipts,id)?resolve(receipts[id]):file(id+'.json');
    try {
      // Check the original spelling before rounding can turn a partial span
      // into a complete one. Verification and relevance share one snapshot.
      const parsed=parseRequest(new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(bundle)));
      image??=readFileSync(file('files.v5'));
      const proof=verifyKnoloReceiptBundleV1(parsed,image);
      if(!proof.ok || !proof.redactedCaller || proof.decision!=='allow' ||
         proof.integrity!=='record-and-replay')throw Error();
      const status=relevance(ref,parsed.receipt);
      if(status!=='PASS')return {status,id};
      used.push({id,query:ref.query,receiptId:proof.receiptId});
    } catch {return {status:'UNVERIFIED',id}}
  }
  if(proposed!==undefined){
    if(proposed.display!==undefined && JSON.stringify(plan.display)!==JSON.stringify(proposed.display))
      return {status:'WRONG_DISPLAY'};
    if(JSON.stringify(plan.bounds)!==JSON.stringify(proposed?.bounds))return {status:'WRONG_BOUNDS'};
    if(plan.orientAfterCrop!==proposed.orientAfterCrop ||
      plan.mirrorAfterOrientation!==proposed.mirrorAfterOrientation)return {status:'WRONG_TRANSFORM'};
  }
  return {status:'PASS',scope:'plan-only',plan,used};
}
let result;
try { result=check(readRequest(process.argv.slice(2))) }
catch {result={status:'INVALID_INPUT'}}
console.log(JSON.stringify(result,null,2));
if(result.status!=='PASS')process.exitCode=1;

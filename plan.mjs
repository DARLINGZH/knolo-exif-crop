import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {locate} from './crop.mjs';
import {required,relevance} from './rules.mjs';
import {readRequest} from './request-json.mjs';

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
  for(const id of keys) {
    const ref=references.find(r=>r.id===id);
    const bundle=Object.hasOwn(receipts,id)?resolve(receipts[id]):file(id+'.json');
    try {
      const raw=execFileSync(process.execPath,[resolve(root,'node_modules/@knolo/cli/bin/knolo.mjs'),
        'receipt','verify',bundle,'--pack',file('files.v5')],
        {cwd:root,encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
      const proof=JSON.parse(raw);
      if(!proof.ok || !proof.redactedCaller || proof.integrity!=='record-and-replay')throw Error();
      const status=relevance(ref,json(bundle).receipt);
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

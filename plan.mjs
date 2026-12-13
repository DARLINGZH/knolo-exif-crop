import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {locate} from './crop.mjs';
import {required,relevance} from './rules.mjs';

const root=import.meta.dirname;
const file=name=>resolve(root,'evidence',name);
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const references=json(file('verification.json'));
function check({input,receipts={},proposed}) {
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
    if(JSON.stringify(plan.bounds)!==JSON.stringify(proposed?.bounds))return {status:'WRONG_BOUNDS'};
    if(plan.orientAfterCrop!==proposed.orientAfterCrop ||
      plan.mirrorAfterOrientation!==proposed.mirrorAfterOrientation)return {status:'WRONG_TRANSFORM'};
  }
  return {status:'PASS',plan,used};
}
let result;
try { result=check(JSON.parse(readFileSync(process.argv[2]||0,'utf8').replace(/^\uFEFF/,''))) }
catch {result={status:'INVALID_INPUT'}}
console.log(JSON.stringify(result,null,2));
if(result.status!=='PASS')process.exitCode=1;

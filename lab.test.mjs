import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {locate,cases} from './crop.mjs';
import {inspectJPEG} from './jpeg.mjs';
import {parseRequest} from './request-json.mjs';
import {requests,required,relevance,replayGrid} from './rules.mjs';

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const rows=json('evidence/verification.json');
const proof=id=>rows.find(row=>row.id===id);
const read=id=>json('evidence/'+id+'.json').receipt;
const seven=json('examples/seven.json');
test('a consistent report for the adjacent crop is stale for this job',()=>{
  const dir=mkdtempSync(join(tmpdir(),'crop-job-'));
  const job=join(dir,'job.json'), file=join(dir,'report.json');
  function check(args,status) {
    const p=spawnSync(process.execPath,['audit.mjs',...args],{
      cwd:import.meta.dirname,encoding:'utf8',timeout:60000,windowsHide:true
    });
    assert.equal(p.status,status==='CONSISTENT'?0:1,p.stderr);
    const record=JSON.parse(p.stdout);
    assert.equal(record.status,status);
    assert.equal(record.pixelsVerified,false);
    return record;
  }
  try {
    const request=json('examples/job.json'), report=json('examples/report-ok.json');
    const args=['--expect-input',job,file];
    const text=JSON.stringify(request);
    writeFileSync(job,text);
    writeFileSync(file,JSON.stringify(report));
    assert.equal(check(args,'CONSISTENT').inputMatched,true);
    // Use raw JSON on each side. A stringify round trip erases signed zero.
    const edge='"crop":[0,';
    assert.ok(text.includes(edge) && JSON.stringify(report).includes(edge));
    writeFileSync(job,text.replace(edge,'"crop":[-0.0,'));
    assert.equal(check(args,'CONSISTENT').inputMatched,true);
    writeFileSync(job,text);
    writeFileSync(file,JSON.stringify(report).replace(edge,'"crop":[-0,'));
    assert.equal(check(args,'CONSISTENT').inputMatched,true);
    writeFileSync(file,JSON.stringify(report).replace(edge,'"crop":[-1e-400,'));
    check(args,'INVALID_REPORT');
    report.input.crop=[1,160,321,640];
    report.plan=locate(report.input);
    writeFileSync(file,JSON.stringify(report));
    check([file],'CONSISTENT');
    check(args,'INPUT_MISMATCH');
    check([...args,file],'INVALID_INPUT');
    check(args.slice(0,2),'INVALID_INPUT');
    check(['--expect-input',job,'examples/report-reversed.json'],'BLOCKED');
    for(const invalid of [text.replace(edge,'"crop":[-1e-400,'),
      text.replace('800','800.0000000000000001'),
      text.replace('"width":','"width":7,"width":'),
      JSON.stringify({...request,receipts:{}}),JSON.stringify(report)]){
      writeFileSync(job,invalid);
      check(args,'INVALID_INPUT');
    }
  } finally {rmSync(dir,{recursive:true,force:true})}
});

test('each CLI checks exactly one input and never drops a second file',()=>{
  const blocked='examples/report-reversed.json';
  for(const [file,path,ok,invalid] of [
    ['plan.mjs','examples/seven.json','PASS','INVALID_INPUT'],
    ['audit.mjs','examples/report-ok.json','CONSISTENT','INVALID_REPORT']
  ]){
    function run(args,input,code,status){
      const proc=spawnSync(process.execPath,[file,...args],{
        cwd:import.meta.dirname,encoding:'utf8',input:JSON.stringify(input),
        timeout:60000,windowsHide:true
      });
      assert.equal(proc.status,code,proc.stderr);
      assert.equal(JSON.parse(proc.stdout).status,status);
    }
    run([],json(path),0,ok);
    run([path],json(blocked),0,ok);
    for(const args of [[path,blocked],[path,path],[''],['   ']])
      run(args,json(path),1,invalid);
  }
});
test('raw JSON preserves exact integer intent and unique object members',()=>{
  for(const s of ['1.00000000000000001','6.99999999999999999','1e-400','-1e-400',
    '9007199254740991.1','9007199254740992','1e9999','0.001','3.5'])
    assert.throws(()=>parseRequest('['+s+']'),/exact safe integer/);
  for(const s of ['7.00','70e-1','0.07E+2','0e-400','9007199254740991','-90071992547409910e-1'])
    assert.deepEqual(parseRequest('['+s+']'),[Number(s)]);
  for(const s of ['{"a":0,"a":1}','[{"a":0,"\\u0061":0}]','{"b":{"x":0},"b":{}}'])
    assert.throws(()=>parseRequest(s),/Repeated/);
  const literals=[{x:'"count":1e-400',path:'C:\\sample:dir\\input'}, {x:'0.1'}, {'a:b':'\\":'}];
  assert.deepEqual(parseRequest(JSON.stringify(literals)),literals);
  // Send raw bytes to both entry points. JSON.stringify would erase the bug.
  const req=JSON.stringify(seven);
  const report=JSON.stringify(json('examples/report-ok.json'));
  for(const [file,body,from,to] of [
    ['plan',req,'"orientation":7','"orientation":6.99999999999999999'],
    ['plan',req,'"orientation":7','"orientation":6,"orientati\\u006fn":7'],
    ['plan',req,'[0,1,2,4]','[0,1.0000000000000000001,2,4]'],
    ['audit',report,'"differentPixels":0','"differentPixels":1e-400'],
    ['audit',report,'"status":','"status":"WRONG_ORDER","status":']
  ]){
    const input=body.replace(from,to);
    assert.notEqual(input,body);
    const proc=spawnSync(process.execPath,[file+'.mjs'],{input,encoding:'utf8',
      cwd:import.meta.dirname,timeout:15000,windowsHide:true});
    assert.equal(proc.status,1,proc.stderr);
    assert.equal(JSON.parse(proc.stdout).status,file==='plan'?'INVALID_INPUT':'INVALID_REPORT');
  }
});
const raw=['ABCDE','FGHIJ','KLMNO'].map(s=>[...s]);
test('a viewer report cannot become a fresh plan or erase a failure',()=>{
  const good=json('examples/report-ok.json'), bad=json('examples/report-reversed.json');
  function check(report,status,file='audit.mjs') {
    const child=spawnSync(process.execPath,[file],{input:JSON.stringify(report),encoding:'utf8',
      cwd:import.meta.dirname,timeout:60000,windowsHide:true});
    assert.equal(child.status,status==='CONSISTENT'?0:1,child.stderr);
    const result=JSON.parse(child.stdout);
    assert.equal(result.status,status);
    if(file==='audit.mjs')assert.equal(result.pixelsVerified,false);
    return result;
  }
  for(const report of [good,bad])check(report,'INVALID_INPUT','plan.mjs');
  assert.equal(check(good,'CONSISTENT').viewerStatus,'PASS');
  assert.equal(check(bad,'BLOCKED').viewerStatus,'WRONG_ORDER');
  check({...bad,status:'PASS'},'DECISION_MISMATCH');
  check({...bad,differentPixels:1},'COUNT_MISMATCH');
  check({...bad,differentPixels:0,status:'PASS'},'DECISION_MISMATCH');
  check({...good,comparedPixels:1},'COUNT_MISMATCH');
  check({...good,plan:{...good.plan,orientAfterCrop:6}},'PLAN_MISMATCH');
  check({...good,recordedRules:good.recordedRules.toReversed()},'EVIDENCE_MISMATCH');
  check({...good,recordedRules:good.recordedRules.slice(0,1)},'EVIDENCE_MISMATCH');
  const altered=structuredClone(good);
  altered.recordedRules[0].cite.bundleSha256='sha256-'+'0'.repeat(64);
  check(altered,'EVIDENCE_MISMATCH');
  check({...good,receipts:{}},'INVALID_REPORT');
  check(seven,'INVALID_REPORT');
});
test('15 receipt plans and eight directions, including shared documents',()=>{
  assert.equal(rows.length,15);
  for(const r of requests){
    assert.equal(proof(r.id).query,r.query);
    assert.equal(relevance(proof(r.id),read(r.id)),r.id==='short7'?'INCOMPLETE':'PASS');
  }
  for(let tag=1;tag<=8;tag++)for(const mirrored of [false,true])for(const pixels of ['stored','upright']){
    const input={...seven.input,orientation:tag,mirrored,pixels,crop:[0,1,2,3]};
    assert.deepEqual(required(input),['tag'+tag,'edges',...(mirrored?['mirror']:[]),...(pixels==='upright'?['decoder']:[])]);
    assert(replayGrid(raw,input).ok);
  }
  assert.equal(proof('tag6').objectId,proof('tag8').objectId);
});
test('each of 11 rule requests distinguishes all 15 stored receipts',()=>{
  const roles=['tag1','tag2','tag3','tag4','tag5','tag6','tag7','tag8','edges','mirror','decoder'];
  const totals={PASS:0,INCOMPLETE:0,WRONG_RULE:0};
  assert.equal(new Set(rows.map(row=>row.id)).size,15);
  for(const {id} of rows){
    const offered=read(id);
    for(const role of roles){
      const expected=id===role?'PASS':
        id==='short7' && role==='tag7'?'INCOMPLETE':'WRONG_RULE';
      const actual=relevance(proof(role),offered);
      assert.equal(actual,expected,role+' received '+id);
      totals[actual]++;
    }
  }
  assert.deepEqual(totals,{PASS:11,INCOMPLETE:1,WRONG_RULE:153});
});
test('raw query collision, incomplete passage and wrong answer are distinct',()=>{
  for(const n of [6,7,8]){
    assert.deepEqual(proof('raw'+n).terms,['exif']);
    assert.equal(proof('raw'+n).objectId,proof('tag6').objectId);
  }
  assert.equal(relevance(proof('tag7'),read('raw7')),'WRONG_RULE');
  assert.equal(relevance(proof('tag7'),read('short7')),'INCOMPLETE');
  const trial=read('tag7');trial.returned[0].end--;
  assert.equal(relevance(proof('tag7'),trial),'INCOMPLETE');
  const plan=locate(cases[0].input);
  assert.deepEqual(plan.bounds,locate(seven.input).bounds);
  const bad=replayGrid(raw,seven.input,plan);
  assert(!bad.ok);
  assert.deepEqual(bad.actual[0],['L','G']);
  assert.deepEqual(bad.expected[0],['N','I']);
  for(const c of cases)assert.deepEqual(required(c.input),c.proofs);
  assert.notDeepEqual(required({...cases[0].input,orientation:7}),cases[0].proofs);
});
test('large dimensions and missing context',()=>{
  for(const n of [4000,65535,4294967311,Number.MAX_SAFE_INTEGER]){
    const p=locate({...seven.input,width:n,height:n,crop:[0,0,1,1]});
    assert.deepEqual(p.bounds,[n-1,n-1,n,n]);
  }
  for(const k of ['mirrored','orientation','pixels'])assert.throws(()=>locate({...seven.input,[k]:undefined}));
  assert.throws(()=>locate({...seven.input,width:2**53}));
});
test('JPEG headers, endian order, missing, conflicting, oversize, truncated and invalid tags',()=>{
  const head=Buffer.from('ffd8','hex');
  const end=Buffer.from('ffc0000b080003000501011100ffda0008010100003f0000ffd9','hex');
  const app=(n,little)=>{const b=Buffer.from(little?
    'ffe1002245786966000049492a0008000000010012010300010000000000000000000000':
    'ffe100224578696600004d4d002a00000008000101120003000000010000000000000000','hex');
    b[little?28:29]=n;return b};
  function parse(...a){return inspectJPEG(Buffer.concat([head,...a,end]))}
  for(let n=1;n<=8;n++)for(const le of [true,false]){
    const m=parse(app(n,le));
    assert.deepEqual([m.width,m.height,m.orientation],[5,3,n]);
    assert.deepEqual(Buffer.concat(m.parts),Buffer.concat([head,end]));
  }
  assert.equal(parse().orientation,null);
  assert.throws(()=>parse(app(7,true),app(6,false)));
  for(const n of [0,9])assert.throws(()=>parse(app(n,true)));
  const shifted=app(6,true);shifted.writeUInt32LE(0x7fffffff,14);
  assert.throws(()=>parse(shifted));
  const big=Buffer.from(end);big.writeUInt16BE(6000,5);big.writeUInt16BE(6000,7);
  assert.throws(()=>inspectJPEG(Buffer.concat([head,big])),/SIZE_LIMIT/);
  const jpeg=Buffer.concat([head,app(7,true),end]);
  assert.equal(inspectJPEG(jpeg).orientation,7);
  for(let i=0;i<jpeg.length;i++)assert.throws(()=>inspectJPEG(jpeg.subarray(0,i)),/INVALID_JPEG/);
  const beforeEnd=jpeg.subarray(0,-2), eoi=jpeg.subarray(-2);
  assert.throws(()=>inspectJPEG(Buffer.concat([beforeEnd,app(6,false),eoi])),/AMBIGUOUS_TAG/);
  const agree=inspectJPEG(Buffer.concat([beforeEnd,app(7,false),eoi,app(6,true)]));
  assert.equal(agree.orientation,7);
  assert.deepEqual(Buffer.concat(agree.parts),Buffer.concat([head,end]));
  assert.throws(()=>inspectJPEG(Buffer.concat([beforeEnd,app(7,true).subarray(0,15),eoi])));
});
test('multi-scan framing distinguishes APP1 from stuffed bytes and restart markers',()=>{
  // Synthetic marker stream, not a decodable photo. Browser tests cover actual pixels.
  const hex=s=>Buffer.from(s,'hex');
  const frame=hex('ffd8ffc2000b080003000501011100');
  const dc=hex('ffda0008010100000000');
  const ac=hex('ffda0008010100013f00');
  const data=hex('11ff00e122ffd033ffffd744ff00d9');
  const app=hex('ffe1002245786966000049492a0008000000010012010300010000000700000000000000');
  const other=Buffer.from(app);other[28]=6;
  const eoi=hex('ffd9');
  const stream=(...markers)=>Buffer.concat([frame,dc,data,...markers,ac,data,eoi]);
  const inspected=inspectJPEG(stream(app,hex('ffe1000601020304')));
  assert.equal(inspected.orientation,7);
  assert.deepEqual(Buffer.concat(inspected.parts),stream());
  assert.throws(()=>inspectJPEG(stream(app,other)),/AMBIGUOUS_TAG/);
  assert.throws(()=>inspectJPEG(Buffer.concat([frame,dc,eoi])));
  assert.throws(()=>inspectJPEG(Buffer.concat([frame,dc,data,hex('ff')])));
  assert.throws(()=>inspectJPEG(Buffer.concat([frame,dc,data,hex('ffd8'),eoi])));
  assert.throws(()=>inspectJPEG(Buffer.concat([frame,hex('ffda00080101000000')])));
  const photo=readFileSync(new URL('examples/gradient-progressive.jpg',import.meta.url));
  const marker=hex('ffda');
  const second=photo.indexOf(marker,photo.indexOf(marker)+2);
  assert(second>0);
  const afterFirst=tag=>Buffer.concat([photo.subarray(0,2),app,photo.subarray(2,second),tag,photo.subarray(second)]);
  const result=inspectJPEG(afterFirst(app));
  assert.deepEqual([result.width,result.height,result.orientation],[47,31,7]);
  assert.deepEqual(Buffer.concat(result.parts),photo);
  assert.throws(()=>inspectJPEG(afterFirst(other)),/AMBIGUOUS_TAG/);
});
test('a supplied receipt must identify one unambiguous integer byte range',()=>{
  const dir=mkdtempSync(join(tmpdir(),'cropproof bundle '));
  const path=join(dir,'rule.json');
  const text=readFileSync(new URL('evidence/tag7.json',import.meta.url),'utf8');
  function run(bytes,ok=false){
    assert.notEqual(bytes,text);
    writeFileSync(path,bytes);
    const result=spawnSync(process.execPath,['plan.mjs'],{
      cwd:import.meta.dirname,encoding:'utf8',timeout:30000,windowsHide:true,
      input:JSON.stringify({...seven,receipts:{tag7:path}})});
    assert.equal(result.status,ok?0:1,result.stderr);
    const reply=JSON.parse(result.stdout);
    if(ok){
      assert.equal(reply.status,'PASS');
      assert.equal(reply.used[0].receiptId,read('tag7').receiptId);
    }else assert.deepEqual(reply,{status:'UNVERIFIED',id:'tag7'});
  }
  try{
    run(text.replace('"end": 596','"end": 5.96e2'),true);
    run(text.replace('"end": 596','"end": 595.999999999999999999'));
    run(text.replace('"start": 0','"start": 1e-400'));
    run(text.replace('"end": 596','"end": 96, "end": 596'));
    run(text.replace('"query":',String.raw`"qu\u0065ry": "cropsix", "query":`));
    const malformed=Buffer.from(text);
    const offset=malformed.indexOf('"files"');
    assert.ok(offset>=0);
    malformed[offset+1]=0xff;
    run(malformed);
  }finally{rmSync(dir,{recursive:true,force:true})}
});
test('JSON process verifies authentic receipts before returning a crop plan',()=>{
  const run=(body,status)=>{
    const proc=spawnSync(process.execPath,['plan.mjs'],{
      input:JSON.stringify(body),cwd:import.meta.dirname,encoding:'utf8',windowsHide:true,timeout:60000});
    assert.equal(proc.status,status==='PASS'?0:1,proc.stderr);
    const answer=JSON.parse(proc.stdout);
    assert.equal(answer.status,status);
    return answer;
  };
  const pass=run(seven,'PASS');
  assert.deepEqual(pass.plan.bounds,[1,1,4,3]);
  run({...seven,proposed:{...seven.proposed,orientAfterCrop:6}},'WRONG_TRANSFORM');
  run({...seven,proposed:{...seven.proposed,bounds:[1,1,4,2]}},'WRONG_BOUNDS');
  for(const [id,status] of [['raw7','WRONG_RULE'],['tag6','WRONG_RULE'],['short7','INCOMPLETE'],['missing','UNVERIFIED']])
    run({...seven,receipts:{tag7:'evidence/'+id+'.json'}},status);
  run({input:{...seven.input,mirrored:undefined}},'NEED_CONTEXT');
  run({input:{...seven.input,orientation:9}},'INVALID_INPUT');
  for(const extra of [{status:'WRONG_ORDER'},{plan:seven.proposed},{recordedRules:[]},
    {proposd:seven.proposed},{receipts:[]},{receipts:false},{receipts:{tag7:1}},
    {proposed:{...seven.proposed,reverseRows:true}},{input:{...seven.input,mirror:true}}])
    run({...seven,...extra},'INVALID_INPUT');
  run({...seven,proposed:{...seven.proposed,display:[5,3]}},'WRONG_DISPLAY');
});

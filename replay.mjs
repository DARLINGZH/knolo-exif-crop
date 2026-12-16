import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cases, locate } from './crop.mjs';

import {requests, required, relevance, replayGrid} from './rules.mjs';

process.chdir(import.meta.dirname);
const mode = process.argv[2] ?? '--demo';
assert(['--demo','--verify','--record'].includes(mode));
mkdirSync('.work', {recursive:true});
const tmp = mkdtempSync(resolve('.work/run-'));
const home = join(tmp, 'input');
const config = join(tmp, 'box.json');
const mounts = join(tmp, 'knolo-mcp.json');
const fresh = join(tmp, 'output');
const shipped = resolve('evidence');
const out = mode === '--verify' ? shipped : fresh;
const image = join(out, 'files.v5');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const put = (path, value) => writeFileSync(path, JSON.stringify(value,null,2)+'\n');
const box = 'node_modules/@knolo/box/bin/knolo-box.mjs';
const cli = 'node_modules/@knolo/cli/bin/knolo.mjs';
const mcp = 'node_modules/@knolo/mcp/bin/knolo-mcp.mjs';
const env = {HOME:tmp, USERPROFILE:tmp, GROK_HOME:home, TEMP:tmp, TMP:tmp,
  ...(process.env.SystemRoot ? {SystemRoot:process.env.SystemRoot} : {})};
const run = (...args) => JSON.parse(execFileSync(process.execPath,args,
  {env, encoding:'utf8', windowsHide:true, timeout:30000}));

// Stage only the five named notes. Nothing else is discoverable by the builder.
mkdirSync(join(home, 'notes'), {recursive:true});
const source = {};
for (const {note} of cases) {
  source[note] = readFileSync('notes/'+note+'.md','utf8').replaceAll('\r\n','\n').trimEnd()+'\n';
  writeFileSync(join(home,'notes',note+'.md'), source[note]);
}
put(config,{output:join(tmp,'build'), grokHome:home, agentId:'box', sessionId:'crop',
  autoRebuild:false, scopes:{files:{roots:[join(home,'notes')]},
    skills:{roots:[]}, memory:{roots:[]}, transcripts:{roots:[]}}});
const status = run(box,'build','--config',config);
assert.equal(status.length,1);
assert(status[0].pinMatches && !status[0].stale);
const exported = run(box,'export','--config',config,'--out',fresh,
  '--license','Apache-2.0','--scope','files');
assert(exported.ok && !exported.findings.length && !exported.overrides.length);
const {sha256,stateRoot,chunks} = exported.images[0];
assert.equal(chunks,cases.length);
assert.equal(sha(readFileSync(image)),sha256);
const pin = {sha256,stateRoot,license:'Apache-2.0',chunks};
put(join(fresh,'pin.json'),pin);
if (mode !== '--record') assert.deepEqual(json(join(shipped,'pin.json')),pin);
console.log('Pinned V5',sha256,stateRoot);

const hits={};
// A top result alone cannot tell us whether the query also matches another note.
// Search the entire five-object fixture without changing the published receipts.
async function checkAlternatives(call) {
  for (const {id:key,query} of requests) {
    if (key==='short7') continue;
    const {hits:all}=await call('knolo_search',{query,limit:chunks});
    const expected=key.startsWith('raw') ? [hits.tag6.objectId,hits.mirror.objectId] : [hits[key].objectId];
    assert.deepEqual(all.map(h=>h.objectId).sort(),expected.sort(),key+' search alternatives');
    assert(all.every(h=>h.match==='all'),key);
    if (key!=='raw7') continue;

    // Keep the query, leading object, range and pin identical. Only the
    // extra result should prevent use as a single-rule receipt.
    const file=join(tmp,'two-hits.json');
    run(cli,'receipt','export',all[0].receiptId,'--config',mounts,'--redact','--out',file);
    const verify=run(cli,'receipt','verify',file,'--pack',image);
    const cite=run(cli,'receipt','cite',file,'--pack',image);
    assert(verify.ok && verify.redactedCaller && verify.integrity==='record-and-replay');
    assert.equal(cite.bundleSha256,'sha256-'+sha(readFileSync(file)));
    const one=json(join(out,'raw7.json')).receipt, two=json(file).receipt;
    for(const field of ['query','match','byteSha256','stateRoot'])
      assert.equal(two[field],one[field],field);
    assert.equal(two.hitCount,2);
    assert.equal(two.returned.length,2);
    assert.deepEqual(two.returned[0],one.returned[0]);
    assert.equal(two.returned[1].objectId,hits.mirror.objectId);
    const ref={query,objectId:hits.raw7.objectId,bytes:hits.raw7.bytes,verify};
    assert.equal(relevance(ref,one),'PASS');
    assert.equal(relevance(ref,two),'WRONG_RULE');
  }
  console.log('Five-note search: 11 unique rule queries. EXIF 6, 7 and 8 each hit rotation and mirror.');
}
async function readNotes(clipped) {
  put(mounts, {...(clipped?{maxExcerptBytes:96}:{}),agentId:'box',sessionId:'crop',auditDir:join(tmp,'audit'),
    mounts:[{id:'files',path:image,sha256,stateRoot,agents:['box'],principal:'box:reader',
      policyPath:join(tmp,'build','policy.json')}]});
  const server = spawn(process.execPath,[mcp,'--config',mounts],
    {env, windowsHide:true, stdio:['pipe','pipe','inherit'],timeout:90000});
  const lines = createInterface({input:server.stdout})[Symbol.asyncIterator]();
  let id=0;
  function send(message) {
    server.stdin.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n');
  }
  async function request(method,params) {
    send({id:++id, method, params});
    for (;;) {
      const line = await lines.next();
      assert(!line.done,'MCP server exited before replying');
      const response = JSON.parse(line.value);
      if (response.id === undefined) continue;
      assert.equal(response.id,id);
      assert(!response.error,JSON.stringify(response.error));
      return response.result;
    }
  }
  async function call(name,args={}) {
    const r = await request('tools/call',{name,arguments:args});
    assert(!r.isError,JSON.stringify(r.content));
    return r.structuredContent;
  }


  try {
    await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},
      clientInfo:{name:'crop-lab',version:'1.0.0'}});
    send({method:'notifications/initialized',params:{}});
    const {results:[check]} = await call('knolo_verify');
    assert(check.valid && check.byteSha256===sha256 && check.stateRoot===stateRoot);
    for (const {id:key,note,query} of requests.filter(r=>(r.id==='short7')===clipped)) {
      const {hits:[hit]}=await call('knolo_search',{query,limit:1});
      assert.equal(hit?.match,'all',query);
      const {imageId,objectId}=hit;
      const {content}=await call('knolo_get',{imageId,objectId,stateRoot});
      assert(content.startsWith('source: notes/'+note+'.md\n'),key+': '+content.slice(0,60));
      if (clipped) {
        assert.equal(objectId,hits.tag7.objectId);
        assert.equal(Buffer.byteLength(content),96);
        assert(hits.tag7.content.startsWith(content));
      } else assert(content.endsWith(source[note].trimEnd()));
      const bytes=clipped ? hits.tag7.bytes : Buffer.byteLength(content);
      hits[key]={...hit,bytes,content};
      if(mode!=='--verify') run(cli,'receipt','export',hit.receiptId,'--config',mounts,
        '--redact','--out',join(out,key+'.json'));
    }
    if(!clipped) await checkAlternatives(call);
  } finally {
    server.stdin.end();
    server.kill();
  }
}
await readNotes(false);
await readNotes(true);

const bundleFile=key=>join(out,key+'.json');
const report=[];
for (const {id:key,note,query} of requests) {
  const file=bundleFile(key);
  const verify=run(cli,'receipt','verify',file,'--pack',image);
  const cite=run(cli,'receipt','cite',file,'--pack',image);
  assert(verify.ok && verify.integrity==='record-and-replay' && verify.redactedCaller);
  assert.equal(cite.bundleSha256,'sha256-'+sha(readFileSync(file)));
  const r=json(file).receipt;
  const {bytes,objectId}=hits[key];
  assert.equal(r.caller,undefined);
  assert.equal(r.stateRoot,stateRoot);
  assert.equal(r.byteSha256,sha256);
  const row={id:key,note,query,objectId,bytes,range:r.returned[0],terms:r.queryResult.plan.textQuery.terms.map(t=>t.text),verify,cite};
  const status=relevance(row,r);
  assert.equal(status,key==='short7'?'INCOMPLETE':'PASS',key);
  if(key==='short7') assert.equal(row.range.end,96);
  if(key.startsWith('raw')) assert.deepEqual(row.terms,['exif']);
  report.push(row);
  console.log(key,query,note,row.range.end+'/'+bytes);
}
const byKey=Object.fromEntries(report.map(v=>[v.id,v]));
const check=(key,offered)=>relevance(byKey[key],json(bundleFile(offered)).receipt);
const grid=['ABCDE','FGHIJ','KLMNO'].map(r=>Array.from(r));
for(const {input,expected,proofs} of cases) {
  assert.deepEqual(required(input),proofs);
  assert.deepEqual(locate(input).bounds,expected);
  for(const key of required(input)) assert.equal(check(key,key),'PASS');
  assert(replayGrid(grid,input).ok);
}
for (let tag=1; tag<=8; tag++) assert.equal(check('tag'+tag,'tag'+tag),'PASS');
assert.equal(check('tag7','tag6'),'WRONG_RULE');
assert.equal(check('tag7','raw7'),'WRONG_RULE');
assert.equal(check('tag7','short7'),'INCOMPLETE');
assert.equal(check('tag6','tag8'),'WRONG_RULE');
assert.equal(replayGrid(grid,cases[1].input,locate(cases[0].input)).ok,false);
put(join(fresh,'verification.json'),report);
if(mode==='--verify')assert.deepEqual(report,json(join(shipped,'verification.json')));
const changed = readFileSync(image);
changed[changed.length-1]^=1;
const bad = join(tmp,'changed.v5');
writeFileSync(bad,changed);
const rejected = spawnSync(process.execPath,[cli,'receipt','verify',bundleFile('tag7'),'--pack',bad],
  {env,encoding:'utf8',timeout:30000,windowsHide:true});
assert.equal(rejected.status,1);
assert.match(rejected.stderr,/mismatch|does not match|digest|invalid|sha256|verif/i);
console.log('Rejected wrong rule, truncated evidence, reordered pixels and a changed image.');
if (mode==='--record') {
  mkdirSync(shipped);
  for (const f of ['files.v5','pin.json','verification.json',...requests.map(c=>c.id+'.json')])
    copyFileSync(join(fresh,f),join(shipped,f));
}
console.log('Evidence:',mode==='--demo'?fresh:shipped);

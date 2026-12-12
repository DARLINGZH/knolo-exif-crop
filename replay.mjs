import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cases, locate } from './crop.mjs';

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

put(mounts, {agentId:'box',sessionId:'crop',auditDir:join(tmp,'audit'),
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

const hits = {};
try {
  await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},
    clientInfo:{name:'crop-lab',version:'1.0.0'}});
  send({method:'notifications/initialized',params:{}});
  const {results:[check]} = await call('knolo_verify');
  assert(check.valid && check.byteSha256===sha256 && check.stateRoot===stateRoot);
  for (const {note,query} of cases) {
    const {hits:[hit]} = await call('knolo_search',{query,limit:1});
    assert.equal(hit.match,'all');
    const {imageId,objectId} = hit;
    const {content} = await call('knolo_get',{imageId,objectId,stateRoot});
    assert(content.startsWith('source: notes/'+note+'.md\n'));
    assert(content.endsWith(source[note].trimEnd()), 'Unexpected note content: '+content);
    hits[note] = hit;
  }
} finally {
  server.stdin.end();
  server.kill();
}

const report = [];
const bundleFile = note => join(out,note+'.json');
function verifyBinding(item,bundle) {
  const r = bundle.receipt;
  assert.equal(r.query,item.query);
  assert.equal(r.match,'all');
  assert.equal(r.hitCount,1);
  assert.equal(r.returned[0].objectId,hits[item.note].objectId);
  assert.equal(r.stateRoot,stateRoot);
  assert.equal(r.byteSha256,sha256);
  assert.equal(r.caller,undefined);
}
for (const item of cases) {
  const {note,query,input,expected} = item;
  const file = bundleFile(note);
  if (mode !== '--verify') run(cli,'receipt','export',hits[note].receiptId,
    '--config',mounts,'--redact','--out',file);
  verifyBinding(item,json(file));
  const verify=run(cli,'receipt','verify',file,'--pack',image);
  const cite=run(cli,'receipt','cite',file,'--pack',image);
  assert(verify.ok && verify.integrity==='record-and-replay' && verify.redactedCaller);
  assert.equal(cite.bundleSha256,'sha256-'+sha(readFileSync(file)));
  const result=locate(input);
  assert.deepEqual(result.bounds,expected);
  report.push({note,query,input,result,verify,cite});
  console.log(query,'=>',result.bounds,'=>',verify.integrity);
}
put(join(fresh,'verification.json'),report);
if (mode==='--verify') assert.deepEqual(report,json(join(shipped,'verification.json')));

// The first two cases give the very same bounds but require different evidence.
assert.throws(()=>verifyBinding(cases[0],json(bundleFile(cases[1].note))),assert.AssertionError);
const changed = readFileSync(image);
changed[changed.length-1]^=1;
const bad = join(tmp,'changed.v5');
writeFileSync(bad,changed);
const rejected = spawnSync(process.execPath,[cli,'receipt','verify',bundleFile('diagonal'),'--pack',bad],
  {env,encoding:'utf8',timeout:30000,windowsHide:true});
assert.equal(rejected.status,1);
assert.match(rejected.stderr,/mismatch|does not match|digest|invalid|sha256|verif/i);
console.log('Rejected a valid receipt for the wrong case and a one-byte image change.');
if (mode==='--record') {
  mkdirSync(shipped);
  for (const f of ['files.v5','pin.json','verification.json',...cases.map(c=>c.note+'.json')])
    copyFileSync(join(fresh,f),join(shipped,f));
}
console.log('Evidence:',mode==='--demo'?fresh:shipped);

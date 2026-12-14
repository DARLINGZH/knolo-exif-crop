import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);
const read=f=>readFileSync(f,'utf8').replaceAll('\r\n','\n');
const records=JSON.parse(read('evidence/verification.json')).map(row=>{
  const {receipt:r}=JSON.parse(read('evidence/'+row.id+'.json'));
  const {returned,hitCount,match,query,stateRoot,byteSha256}=r;
  return {...row,receipt:{returned,hitCount,match,query,stateRoot,byteSha256}};
});
const code=['crop.mjs','rules.mjs','jpeg.mjs','exact.mjs'].map(f=>read(f)
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const html=read('viewer.template.html').replace('/*CODE*/',()=>code)
  .replace('/*RECORDS*/',()=>JSON.stringify(records).replaceAll('<','\\u003c'))
  .replace('/*UI*/',()=>read('viewer.js'));
if(process.argv.includes('--check')) assert.equal(read('index.html')===html,true,'Rebuild index.html');
else writeFileSync('index.html',html);

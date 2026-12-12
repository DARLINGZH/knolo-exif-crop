import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);

const read = file => readFileSync(file,'utf8').replaceAll('\r\n','\n');
const rows = JSON.parse(read('evidence/verification.json'));
const payload = rows.map(({note,query,result,input,verify,cite}) => ({
  note, query, result, input, verify, cite,
  rule:read('notes/'+note+'.md').trim().split('\n\n')
}));
const core = read('crop.mjs').split('export const cases')[0].replaceAll('export function','function');
const html = read('viewer.template.html')
  .replace('/*CROP*/',()=>core)
  .replace('/*DATA*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c'));
if(process.argv.includes('--check')) assert(read('index.html')===html,'Regenerate index.html');
else writeFileSync('index.html',html);

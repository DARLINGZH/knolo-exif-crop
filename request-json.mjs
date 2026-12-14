import {readFileSync} from 'node:fs';
import {exactInteger} from './exact.mjs';

export function parseRequest(text) {
  // Native JSON parsing checks syntax and decodes escaped member names.
  // Each object member has one colon outside strings. Any duplicate key
  // reduces the number of surviving members, even inside a nested array.
  let members=0;
  const value=JSON.parse(text,(_,v)=>{
    if(v && typeof v==='object' && !Array.isArray(v))members+=Object.keys(v).length;
    return v;
  });
  for(const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"|:|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)){
    if(token===':')members--;
    else if(token[0]!=='"' && !exactInteger(token))throw Error('Expected an exact safe integer');
  }
  if(members!==0)throw Error('Repeated member name');
  return value;
}

export function readRequest(path) {
  return parseRequest(new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(path)));
}

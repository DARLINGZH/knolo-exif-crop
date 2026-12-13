import { locate } from './crop.mjs';

export const keys = ['','cropone','croptwo','cropthree','cropfour','cropfive','cropsix','cropseven','cropeight'];
const sources = ['', 'decoder','decoder','decoder','decoder','diagonal','rotation','diagonal','rotation'];
export const requests = [
  ...keys.slice(1).map((query,i)=>({id:'tag'+(i+1), note:sources[i+1],query})),
  {id:'decoder',note:'decoder',query:'normalized decoder'},
  {id:'edges',note:'edges',query:'exclusive boundary'},
  {id:'mirror',note:'mirror',query:'selfie overlay'},
  ...[6,7,8].map(t=>({id:'raw'+t,note:'rotation',query:'EXIF '+t})),
  {id:'short7',note:'diagonal',query:keys[7]}
];

// Select independently from the structured input, never from the answer.
export function required(input) {
  locate(input);
  return ['tag'+input.orientation, 'edges', ...(input.mirrored?['mirror']:[]),
    ...(input.pixels==='upright'?['decoder']:[])];
}

// Precondition: verify the bundle with the CLI against a trusted image first.
// expected is from a trusted replay, never from the offered receipt.
export function relevance(expected,r) {
  const [item] = r.returned;
  if (r.returned.length!==1 || r.hitCount!==1 || r.match!=='all' ||
      r.query!==expected.query || item.objectId!==expected.objectId ||
      r.stateRoot!==expected.verify.stateRoot || r.byteSha256!==expected.verify.byteSha256)
    return 'WRONG_RULE';
  if (item.start!==0 || item.end!==expected.bytes) return 'INCOMPLETE';
  return 'PASS';
}

// Independent array oracle. The caller supplies a small, rectangular stored grid.
export function replayGrid(raw,input,plan=locate(input)) {
  const flip=a=>a.map(r=>r.slice().reverse());
  function orient(a,t) {
    if ([2,4,5,7].includes(t)) a=flip(a);
    for(let n=[0,0,0,2,2,3,1,1,3][t];n>0;n--)
      a=a[0].map((_,x)=>a.map(r=>r[x]).reverse());
    return a;
  }
  const cut=(a,[l,t,r,b])=>a.slice(t,b).map(row=>row.slice(l,r));
  const upright=orient(raw,input.orientation);
  const preview=input.mirrored?flip(upright):upright;
  const buffer=input.pixels==='stored'?raw:upright;
  const patch=orient(cut(buffer,plan.bounds),plan.orientAfterCrop);
  const actual=plan.mirrorAfterOrientation?flip(patch):patch;
  const expected=cut(preview,input.crop);
  return {expected,actual,ok:JSON.stringify(actual)===JSON.stringify(expected)};
}

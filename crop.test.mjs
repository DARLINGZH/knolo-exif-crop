import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locate, cases } from './crop.mjs';

// Independent oracle. Move array elements, with no coordinate formulas.
const flip = a => a.map(row => row.toReversed());
const turn = a => a[0].map((_, i) => a.map(row => row[i]).reverse());
const cut = (a, [l,t,r,b]) => a.slice(t,b).map(row => row.slice(l,r));
function orient(a, tag) {
  if ([2,4,5,7].includes(tag)) a = flip(a);
  let n = [0,0,0,2,2,3,1,1,3][tag];
  while (n--) a = turn(a);
  return a;
}

test('all valid nonempty rectangles match array slicing, for every EXIF tag', () => {
  let count = 0;
  for (let width=1; width<=5; width++) for (let height=1; height<=5; height++) {
    const raw = Array.from({length:height}, (_,y) =>
      Array.from({length:width}, (_,x) => y*width+x));
    for (let orientation=1; orientation<=8; orientation++) {
      const upright = orient(raw, orientation);
      for (const mirrored of [false,true]) for (const pixels of ['stored','upright']) {
        const screen = mirrored ? flip(upright) : upright;
        for (let l=0; l<screen[0].length; l++) for (let r=l+1; r<=screen[0].length; r++)
        for (let t=0; t<screen.length; t++) for (let b=t+1; b<=screen.length; b++) {
          const crop=[l,t,r,b];
          const p = locate({width,height,orientation,crop,mirrored,pixels});
          const part = cut(pixels==='stored' ? raw : upright, p.bounds);
          const out = orient(part, p.orientAfterCrop);
          assert.deepEqual(p.mirrorAfterOrientation ? flip(out) : out, cut(screen,crop));
          count++;
        }
      }
    }
  }
  assert.equal(count,39200);
});

test('examples and rejected inputs', () => {
  for (const c of cases) assert.deepEqual(locate(c.input).bounds, c.expected);
  const good=cases[0].input;
  for (const bad of [{width:0},{height:1.4},{pixels:'guess'},{mirrored:'yes'},
    {orientation:0},{orientation:9},{orientation:1.5},{crop:[0,0,4,3]},
    {crop:[1,1,1,2]},{crop:[-1,0,1,1]},{crop:[0,0,1,NaN]},{crop:[0,0,1]}])
    assert.throws(() => locate({...good,...bad}));
});

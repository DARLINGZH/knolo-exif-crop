// Optional integration test. Use installed Playwright with a fresh, isolated browser.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { inspectJPEG } from './jpeg.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.CROP_PLAYWRIGHT||'playwright');
process.chdir(import.meta.dirname);
mkdirSync('.work',{recursive:true});
const browser=await chromium.launch({channel:process.env.CROP_CHANNEL||'msedge',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1360,height:960},locale:'en-US'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,r=>{errors.push('Unexpected network request');r.abort()});
  await page.goto(new URL('index.html',import.meta.url).href);
  const status=()=>page.locator('#status').textContent();
  assert.equal(await status(),'PASS',errors.join(' '));
  const left=page.locator('#coords input').first();
  // Inspect the live verdict while the editor still has focus. Blur would
  // hide stale reports by firing a later change event.
  for(const value of ['400','','1.0000000000000000001']){
    await left.fill(value);
    assert.equal(await status(),'INVALID_INPUT');
    assert(await page.locator('#save').isDisabled());
    assert(await page.locator('#report').isDisabled());
    assert(!(await page.locator('#trace').textContent()).includes('cropproof-report-v1'));
    await left.fill('12');
    assert.equal(await status(),'PASS');
    assert.deepEqual(JSON.parse(await page.locator('#trace').textContent()).input.crop,[12,160,320,640]);
  }
  await left.fill('');
  await left.pressSequentially('10e-1');
  assert.equal(await left.inputValue(),'10e-1');
  assert.equal(await status(),'PASS');
  assert.equal(JSON.parse(await page.locator('#trace').textContent()).input.crop[0],1);
  await left.fill('1.0000000000000000001');
  await left.press('Tab');
  assert.equal(await status(),'INVALID_INPUT','Reject a fraction even when binary64 rounds to 1');
  assert(await page.locator('#save').isDisabled());
  assert(await page.locator('#report').isDisabled());
  await left.fill('10e-1');
  await left.press('Tab');
  assert.equal(await status(),'PASS');
  // Never let the demo's left edge replace an invalid job when a different
  // coordinate is edited after returning from a fault.
  for(const [scenario,value] of ['400','1.0000000000000000001',''].entries()){
    await page.locator('#reset').click();
    await left.fill(value);
    await left.press('Tab');
    assert.equal(await status(),'INVALID_INPUT');
    await page.locator('nav button').nth(scenario+1).click();
    if(scenario===1)await page.selectOption('#mirror','on');
    else await page.locator('nav button').first().click();
    assert.equal(await left.inputValue(),value);
    const top=page.locator('#coords input').nth(1);
    await top.fill('161');
    await top.press('Tab');
    assert.equal(await status(),'INVALID_INPUT');
    assert(await page.locator('#save').isDisabled());
    assert(await page.locator('#report').isDisabled());
    await left.fill('12');
    await left.press('Tab');
    assert.equal(await status(),'PASS');
    assert.deepEqual(JSON.parse(await page.locator('#trace').textContent()).input.crop,[12,161,320,640]);
  }
  await page.locator('#reset').click();
  // Interrupt real touch drags before release, including a drag that would
  // otherwise replace an invalid crop with an exportable one.
  const touchPage=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1060,height:860}});
  await touchPage.goto(new URL('index.html',import.meta.url).href);
  const session=await touchPage.context().newCDPSession(touchPage);
  const job=()=>touchPage.evaluate(()=>({
    fields:Array.from(document.querySelectorAll('#coords input'),f=>f.value),
    trace:document.querySelector('#trace').textContent,
    status:document.querySelector('#status').textContent,
    disabled:['save','report'].map(id=>document.getElementById(id).disabled)
  }));
  for(const invalid of [false,true]){
    if(invalid){
      const field=touchPage.locator('#coords input').first();
      await field.fill('1.0000000000000000001');
      await field.press('Tab');
    }
    const before=await job();
    assert.equal(before.status,invalid?'INVALID_INPUT':'PASS');
    const screen=touchPage.locator('#screen');
    await screen.scrollIntoViewIfNeeded();
    const box=await screen.boundingBox();
    const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:x===undefined?[]:[{id:1,x:box.x+x,y:box.y+y}]
    });
    const selection=touchPage.locator('#selection');
    const initial=await selection.boundingBox();
    await touch('touchStart',15,16);
    await touch('touchMove',83,123);
    await touchPage.waitForFunction(()=>!document.querySelector('#selection').hidden &&
      document.querySelector('#selection').getBoundingClientRect().width<100);
    assert.deepEqual((await job()).disabled,[true,true]);
    await touch('touchCancel');
    assert.deepEqual((await job()).fields,before.fields);
    assert.deepEqual(await job(),before);
    assert.deepEqual(await selection.boundingBox(),initial);
  }
  await touchPage.close();
  await page.screenshot({path:'.work/desktop.png',fullPage:true});
  for (const [i,want] of ['PASS','WRONG_RULE','INCOMPLETE','WRONG_ORDER','PASS'].entries()) {
    await page.locator('nav button').nth(i%4).click();
    assert.equal(await status(),want);
    assert.equal(await page.locator('#save').isEnabled(),want==='PASS');
    if(i<4){
      const download=page.waitForEvent('download');
      await page.locator('#report').click();
      const input=readFileSync(await (await download).path(),'utf8');
      assert.equal(JSON.parse(input).status,want);
      const run=file=>{
        const child=spawnSync(process.execPath,[file],{input,encoding:'utf8',timeout:60000,windowsHide:true});
        return [child.status,JSON.parse(child.stdout)];
      };
      assert.deepEqual(run('plan.mjs'),[1,{status:'INVALID_INPUT'}]);
      const [code,answer]=run('audit.mjs');
      assert.equal(code,i===0?0:1,JSON.stringify(answer));
      assert.equal(answer.viewerStatus,want);
      assert.equal(answer.pixelsVerified,false);
      writeFileSync('.work/report-'+i+'.json',input);
    }
    if(i===3)await page.screenshot({path:'.work/fault.png',fullPage:true});
  }
  await page.locator('#lang').click();
  await page.locator('nav button').nth(3).click();
  await page.screenshot({path:'.work/compare-zh.png',fullPage:true});
  await page.locator('nav button').first().click();
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.screenshot({path:'.work/mobile.png',fullPage:true});
  const rect=await page.locator('#screen').boundingBox();
  const priorTrace=await page.locator('#trace').textContent();
  await page.locator('#screen').evaluate(canvas=>{
    canvas.addEventListener('gotpointercapture',e=>canvas.releasePointerCapture(e.pointerId),{once:true});
  });
  await page.mouse.move(rect.x+20,rect.y+25);
  await page.mouse.down();
  assert(await page.locator('#save').isDisabled());
  await page.mouse.move(rect.x+56,rect.y+70);
  await page.mouse.move(rect.x+112,rect.y+130);
  await page.mouse.up();
  assert.equal(await page.locator('#trace').textContent(),priorTrace);
  assert(await page.locator('#save').isEnabled());
  assert(await page.locator('#report').isEnabled());
  await page.mouse.move(rect.x+20,rect.y+25);
  await page.mouse.down();
  await page.mouse.move(rect.x+112,rect.y+130);
  await page.mouse.up();
  assert.equal(await status(),'PASS');
  assert.notEqual(await page.locator('#bounds').textContent(),'[160, 160, 640, 480)');
  await page.selectOption('#buffer','unknown');
  assert.equal(await status(),'NEED_CONTEXT');
  assert(await page.locator('#save').isDisabled());
  await page.locator('#reset').click();
  // Encode one non-square image once, then insert the TIFF orientation in APP1.
  const plain=Buffer.from(await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=47;c.height=31;
    const g=c.getContext('2d');
    for(let y=0;y<31;y++)for(let x=0;x<47;x++){
      g.fillStyle='rgb('+x*5+','+y*7+','+(x+2*y)*2+')';g.fillRect(x,y,1,1);
    }
    return c.toDataURL('image/jpeg',.95).split(',')[1];
  }),'base64');
  function tagged(n) {
    const segment=Buffer.from(n%2?'ffe1002245786966000049492a0008000000010012010300010000000000000000000000':
      'ffe100224578696600004d4d002a00000008000101120003000000010000000000000000','hex');
    segment[n%2?28:29]=n;
    return Buffer.concat([plain.subarray(0,2),segment,plain.subarray(2)]);
  }
  // Keep a synthetic marker in a JPEG comment, separate from the filename.
  const marker=Buffer.from('fixture-comment-must-stay-local');
  const comment=Buffer.concat([Buffer.from([255,254,0,marker.length+2]),marker]);
  async function downloadCrop(id,filename){
    const pending=page.waitForEvent('download');
    await page.locator('#'+id).click();
    const exported=await pending;
    assert.equal(exported.suggestedFilename(),filename);
    const data=readFileSync(await exported.path());
    assert(!data.includes(marker));
    assert(!data.includes(Buffer.from('private-test.jpg')));
    return data;
  }
  for(let tag=1;tag<=8;tag++){
    const bytes=tagged(tag);
    const metadata=inspectJPEG(bytes);
    assert.equal(metadata.orientation,tag);
    writeFileSync('.work/orientation-'+tag+'.jpg',bytes);
    const upload=Buffer.concat([bytes.subarray(0,2),comment,bytes.subarray(2)]);
    await page.locator('#file').setInputFiles({name:'private-test.jpg',mimeType:'image/jpeg',buffer:upload});
    await page.waitForFunction(n=>document.querySelector('#origin').textContent==='JPEG · EXIF '+n,tag,{timeout:4500});
    // Browser-native AUTO orientation is an independent reference for our stripped decode.
    const native=await page.evaluate(async data=>{
      const im=await createImageBitmap(new Blob([new Uint8Array(data)],{type:'image/jpeg'}));
      const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
      c.getContext('2d').drawImage(im,0,0);im.close();
      const p=document.querySelector('#screen');
      return c.width===p.width && c.height===p.height && c.toDataURL()===p.toDataURL();
    },Array.from(bytes));
    assert(native,'native EXIF '+tag);
    const pixels=await page.locator('#screen').evaluate(c=>
      Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data));
    writeFileSync('.work/orientation-'+tag+'.rgba',Buffer.from(pixels));
    for(const buffer of ['stored','upright'])for(const mirror of ['off','on']){
      await page.selectOption('#buffer',buffer);await page.selectOption('#mirror',mirror);
      // Compare actual one-pixel exports to the frame already checked against
      // the native decoder. Mirror the reference address independently.
      const corners=await page.evaluate(()=>{
        const fields=document.querySelectorAll('#coords input');
        const {width:w,height:h}=document.querySelector('#screen');
        const out=document.querySelector('#out');
        return [[0,0],[w-1,0],[0,h-1],[w-1,h-1]].map(([x,y])=>{
          [x,y,x+1,y+1].forEach((v,i)=>fields[i].value=v);
          fields[3].dispatchEvent(new Event('change'));
          if(document.querySelector('#status').textContent!=='PASS' ||
             out.width!==1 || out.height!==1)throw Error('Expected a one-pixel crop');
          return {w,x,y,rgba:Array.from(out.getContext('2d').getImageData(0,0,1,1).data)};
        });
      });
      for(const {w,x,y,rgba} of corners){
        const offset=4*(y*w+(mirror==='on'?w-1-x:x));
        assert.deepEqual(rgba,pixels.slice(offset,offset+4),[tag,buffer,mirror,x,y].join('/'));
      }
      // Adjacent jobs must partition the source even where equal pixel values
      // could hide a repeated row. Check the displayed bounds independently.
      await page.evaluate(({tag,buffer,mirror,pixels,stored})=>{
        const fields=document.querySelectorAll('#coords input');
        const {width:w,height:h}=document.querySelector('#screen');
        const out=document.querySelector('#out');
        const [sw,sh]=buffer==='stored'?stored:[w,h];
        const used=new Uint8Array(sw*sh);
        const xs=[0,1,9,w-1,w],ys=[0,7,h-2,h];
        for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
          const [l,t,r,b]=[xs[i-1],ys[j-1],xs[i],ys[j]];
          const label=[tag,buffer,mirror,l,t,r,b].join('/');
          [l,t,r,b].forEach((v,k)=>fields[k].value=v);
          fields[3].dispatchEvent(new Event('change'));
          if(document.querySelector('#status').textContent!=='PASS' ||
             out.width!==r-l || out.height!==b-t)throw Error('Tile size or status '+label);
          const bounds=document.querySelector('#bounds').textContent;
          const [x0,y0,x1,y1]=bounds.match(/-?\d+/g).map(Number);
          if(!(0<=x0 && x0<x1 && x1<=sw && 0<=y0 && y0<y1 && y1<=sh &&
               (x1-x0)*(y1-y0)===(r-l)*(b-t)))throw Error('Invalid input bounds '+label);
          for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)
            if(used[y*sw+x]++)throw Error('Source pixel reused '+label);
          const rgba=out.getContext('2d').getImageData(0,0,r-l,b-t).data;
          let pos=0;
          for(let y=t;y<b;y++)for(let x=l;x<r;x++){
            const src=4*(y*w+(mirror==='on'?w-1-x:x));
            for(let k=0;k<4;k++)if(rgba[pos++]!==pixels[src+k])
              throw Error('Native pixel mismatch '+label+' at '+x+','+y);
          }
        }
        if(used.includes(0))throw Error('Source gap '+[tag,buffer,mirror].join('/'));
      },{tag,buffer,mirror,pixels,stored:[metadata.width,metadata.height]});
      await page.evaluate(()=>{
        const fields=document.querySelectorAll('#coords input');
        [1,3,21,26].forEach((n,i)=>fields[i].value=n);fields[3].dispatchEvent(new Event('change'));
      });
      assert.equal(await status(),'PASS');
      assert.deepEqual(await page.locator('#out').evaluate(c=>[c.width,c.height]),[20,23]);
      // Check the downloaded bytes, independently of the viewer's verdict.
      const png=await downloadCrop('save','cropproof.png');
      assert.equal(png.readUInt32BE(0),0x89504e47);
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[20,23]);
      const decoded=await page.evaluate(async bytes=>{
        const image=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:'image/png'}));
        const c=document.createElement('canvas');
        c.width=image.width;c.height=image.height;
        const ctx=c.getContext('2d');
        ctx.drawImage(image,0,0);image.close();
        return Array.from(ctx.getImageData(0,0,c.width,c.height).data);
      },Array.from(png));
      const width=corners[0].w;
      for(let y=0;y<23;y++)for(let x=0;x<20;x++){
        const sx=mirror==='on'?width-1-(x+1):x+1;
        const src=4*((y+3)*width+sx),dst=4*(y*20+x);
        assert.deepEqual(decoded.slice(dst,dst+4),pixels.slice(src,src+4),
          ['PNG',tag,buffer,mirror,x,y].join('/'));
      }
    }
  }
  console.log('PASS: 128 single-pixel corners and 32 decoded PNG downloads against the native frame.');
  console.log('PASS: 384 adjacent crops cover each source pixel once and reproduce the native frame.');
  {
    const data=await downloadCrop('report','cropproof.json');
    assert.equal(JSON.parse(data).status,'PASS');
    assert(!/private-test|data:image|GPS/i.test(data.toString()));
    const checked=spawnSync(process.execPath,['audit.mjs'],{input:data,encoding:'utf8',windowsHide:true,timeout:60000});
    assert.equal(checked.status,0,checked.stdout);
    const audited=JSON.parse(checked.stdout);
    assert.deepEqual(audited.checked,['tag8','edges','mirror','decoder']);
    assert.equal(audited.pixelsVerified,false);
  }
  // Both late APP1 tags are inside the first image, before its end marker.
  const late=n=>Buffer.concat([tagged(7).subarray(0,-2),tagged(n).subarray(2,38),plain.subarray(-2)]);
  const openFixture=async bytes=>page.evaluate(async data=>{
    await openFile(new File([new Uint8Array(data)],'generated.jpg',{type:'image/jpeg'}));
    return [document.getElementById('error').hidden,document.getElementById('orientation').value];
  },[...bytes]);
  const previous=await page.locator('#screen').evaluate(c=>c.toDataURL());
  assert.deepEqual(await openFixture(late(6)),[false,'8']);
  assert.deepEqual(await openFixture(tagged(7).subarray(0,-2)),[false,'8']);
  assert.equal(await page.locator('#screen').evaluate(c=>c.toDataURL()),previous);
  assert.deepEqual(await openFixture(late(7)),[true,'7']);
  assert.equal(await status(),'PASS');
  assert.deepEqual(Buffer.concat(inspectJPEG(late(7)).parts),plain);
  const gradient=readFileSync('examples/gradient-progressive.jpg');
  const sos=Buffer.from([255,218]);
  const at=gradient.indexOf(sos,gradient.indexOf(sos)+2);
  assert(at>0);
  const progressive=tag=>Buffer.concat([gradient.subarray(0,2),tagged(7).subarray(2,38),
    gradient.subarray(2,at),tagged(tag).subarray(2,38),gradient.subarray(at)]);
  assert.deepEqual(await openFixture(progressive(6)),[false,'7']);
  assert.deepEqual(await openFixture(progressive(7)),[true,'7']);
  assert.equal(await status(),'PASS');
  const clean=Buffer.concat([gradient.subarray(0,2),tagged(7).subarray(2,38),gradient.subarray(2)]);
  const reference=await page.evaluate(async bytes=>{
    const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:'image/jpeg'}));
    const c=document.createElement('canvas');
    c.width=bitmap.width;c.height=bitmap.height;
    c.getContext('2d').drawImage(bitmap,0,0);bitmap.close();
    return c.toDataURL();
  },[...clean]);
  assert.equal(await page.locator('#screen').evaluate(c=>c.toDataURL()),reference);
  console.log('PASS: progressive gradient, between-scan tags and native decode.');
  console.log('PASS: late APP1 conflict, identical late tag, missing EOI, JPEG report with four rules.');
  await page.evaluate(async data=>{
    const transfer=new DataTransfer();
    transfer.items.add(new File([new Uint8Array(data)],'no-tag.jpg',{type:'image/jpeg'}));
    document.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer}));
  },Array.from(plain));
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='NEED_CONTEXT',null,{timeout:4000});
  await page.locator('nav button').nth(1).click();
  await page.locator('nav button').first().click();
  assert.equal(await status(),'NEED_CONTEXT');
  await page.selectOption('#orientation','1');
  assert.equal(await status(),'PASS');
  // Delay reading a second image. Neither the old PNG nor its report should
  // remain available during a load, even across a language switch.
  await page.evaluate(()=>{
    const original=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=function(){
      return new Promise(resolve=>{window.resumeRead=()=>resolve(original.call(this))});
    };
  });
  await page.locator('#file').setInputFiles({name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from([1,2,3])});
  await page.waitForFunction(()=>typeof window.resumeRead==='function');
  for(let i=0;i<2;i++){
    await page.locator('#lang').click();
    assert.equal(await page.locator('#error').textContent(),i?'正在读取…':'Reading JPEG…');
    assert(await page.locator('#save').isDisabled());
    assert(await page.locator('#report').isDisabled());
  }
  await page.evaluate(()=>window.resumeRead());
  await page.waitForFunction(()=>!document.querySelector('#error').hidden && document.querySelector('#error').textContent.includes('JPEG，'),null,{timeout:4000});
  await page.locator('#lang').click();
  assert.match(await page.locator('#error').textContent(),/previous image is unchanged/);
  await page.locator('#lang').click();
  assert.match(await page.locator('#error').textContent(),/保留原图/);
  assert.deepEqual(errors,[]);
  assert(await page.locator('#save').isEnabled());
  // A newer selection or reset wins even if an older read finishes last.
  for(const reset of [false,true]){
    await page.evaluate(async ({first,second,reset})=>{
      const file=data=>new File([new Uint8Array(data)],'fixture.jpg',{type:'image/jpeg'});
      const start=data=>{
        const f=file(data);
        let release;
        f.arrayBuffer=()=>new Promise(resolve=>{release=()=>resolve(new Uint8Array(data).buffer)});
        const pending=openFile(f);
        return async()=>{release();await pending};
      };
      const earlier=start(first);
      const later=start(second);
      if(reset)document.getElementById('reset').click();
      await later();
      await earlier();
    },{first:[...tagged(2)],second:[...tagged(5)],reset});
    assert.equal(await page.locator('#orientation').inputValue(),reset?'7':'5');
    assert.equal(await status(),'PASS');
    assert(await page.locator('#report').isEnabled());
    assert(await page.locator('#error').isHidden());
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: 4 downloaded reports checked by both CLIs, pending load blocks stale exports.');
  console.log('PASS: desktop, mobile, crop drag, file drop, 4 scenarios, 8 native JPEG comparisons, 32 buffer/mirror crops, missing and corrupt inputs, PNG and JSON exports, no HTTP requests.');
} finally {await browser.close()}

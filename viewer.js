const el=id=>document.getElementById(id);
const dict={
 open:['+ Open JPEG','＋ 打开 JPEG'],title:['Same box, different picture.','同一块裁剪框，不同的画面。'],
 intro:['Try the three failure cases for EXIF 7, or drop a JPEG onto the preview. The image stays on your device.','试试方向 7 的三种失败场景，或将 JPEG 拖入预览区。照片仅在本机处理。'],
 safe:['01  Correct rule','01  正确规则'],raw:['02  Search “EXIF 7”','02  搜索 EXIF 7'],short:['03  Clip to 96 bytes','03  截断至 96 字节'],reverse:['04  Reverse rows','04  颠倒行序'],
 preview:['Preview','预览与选区'],reset:['Reset','重置'],drag:['Drag a new box or edit left, top, right, bottom. Right and bottom are excluded.','拖动新选区或依次输入左、上、右、下边界。右、下边界不包含在选区内。'],
 compare:['Crop comparison','裁剪对照'],expected:['Preview crop','预览中的选区'],output:['Proposed crop','待检查的结果'],
 tag:['Orientation','方向标签'],buffer:['Input buffer','输入像素'],stored:['As stored','文件原始像素'],upright:['Already oriented','已校正方向'],unknown:['Unknown','未知'],mirror:['Preview mirror','预览镜像'],off:['Off','关'],on:['Horizontal','水平镜像'],
 source:['INPUT BOUNDS','输入区域坐标'],decision:['Decision','检查结果'],offline:['OFFLINE','离线'],proof:['1 / Recorded receipt','1 / 已记录的回执'],rule:['2 / Rule for this input','2 / 适用规则'],coverage:['3 / Returned bytes','3 / 规则字节覆盖'],pixels:['4 / Pixel comparison','4 / 逐像素比较'],
 save:['Save PNG','保存 PNG'],report:['JSON report','导出报告'],privacy:['Local only. JSON omits the filename, location and image data.','离线运行。报告不含文件名、定位信息或图像数据。'],
 details:['Inspect the plan and recorded evidence','查看转换方案与已记录证据'],scope:['This page replays saved CLI checks for the rules. Your image is compared locally. The receipts do not certify your photo. To verify the pack independently, run npm run verify.','页面回放已保存的规则回执，图像比较在本机实时执行。回执不为个人照片背书。可运行 npm run verify 独立复核知识包。'],
 PASS:['The rule matches and every output pixel agrees with the preview.','规则适用，输出的每个像素都与预览选区一致。'],
 WRONG_RULE:['The search kept only “exif”. Its receipt is valid, but the note covers tags 6 and 8. Tag 7 needs the opposite diagonal.','检索只保留了 exif。回执有效，但命中的是方向 6 和 8 的旋转说明，方向 7 需要对角反射。'],
 INCOMPLETE:['The right note arrived without the complete transform. Do not infer the missing rule.','找对了笔记，但返回内容没有覆盖完整变换规则。停止推断。'],
 WRONG_ORDER:['The bounds match, but reversing the rows changed the pixels.','裁剪框相同，但倒序使像素发生了变化。'],
 AMBIGUOUS:['The planned row reversal is wrong even though these pixels look identical.','当前区域的像素碰巧相同，仍拒绝多余的行反转。'],
 NEED_CONTEXT:['Select the file orientation, decoder state and preview mirror before exporting.','请先确认方向、解码器状态和预览镜像，再导出。'],
 INVALID_INPUT:['Enter a non-empty box inside the preview using integer pixel edges.','请在预览范围内输入整数边界，并确保选区不为空。'],
 ERROR:['Cannot decode that file. Use a valid JPEG with unambiguous EXIF, at most 32 MiB, 16 MP and 8192 px per side. The previous image is unchanged.','无法读取。请使用方向无冲突的有效 JPEG，最大 32 MiB、1600 万像素、单边 8192 像素。保留原图。'],
 example:['Illustration','示例插画'],noTag:['No tag','无方向标签'],override:['Manual','手动指定'],sim:['Simulation','模拟'],rotate:['After cropping','裁剪后'],same:['identical pixels','个像素一致'],diff:['different pixels','个像素不同'],see:['Verified on record','记录已验证'],
 need:['expected','应为'],wait:['Reading JPEG…','正在读取…']
};
const labels=[['Unknown','Normal','Flip horizontal','Rotate 180°','Flip vertical','Transpose','Rotate 90° CW','Transverse','Rotate 90° CCW'],['未知','原向','水平翻转','旋转 180°','垂直翻转','主对角反射','顺时针 90°','副对角反射','逆时针 90°']];
let lang=navigator.language.startsWith('zh')?1:0;
const t=k=>dict[k][lang], write=(id,v)=>{el(id).textContent=v};
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const ctx=c=>c.getContext('2d',{willReadFrequently:true});
function resize(c,w,h){c.width=w;c.height=h;return c}
function draw(c,src,tag,mirror=false,reverse=false,rect=[0,0,src.width,src.height]){
  const [l,u,r,b]=rect,w=r-l,h=b-u;
  const [W,H]=frame(w,h,tag);
  const g=ctx(resize(c,W,H));
  if(mirror){g.translate(W,0);g.scale(-1,1)}
  if(reverse){g.translate(0,H);g.scale(1,-1)}
  g.transform(...[null,[1,0,0,1,0,0],[-1,0,0,1,w,0],[-1,0,0,-1,w,h],[1,0,0,-1,0,h],
    [0,1,1,0,0,0],[0,1,-1,0,h,0],[0,-1,-1,0,h,w],[0,-1,1,0,0,w]][tag]);
  g.imageSmoothingEnabled=false;
  g.drawImage(src,l,u,w,h,0,0,w,h);
  return c;
}
// A deterministic illustration with asymmetric features and no external assets.
function landscape(){
  const c=canvas(480,800), g=ctx(c);
  function poly(color,points){
    g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();g.fillStyle=color;g.fill();
  }
  function rect(color,x,y,w,h){g.fillStyle=color;g.fillRect(x,y,w,h)}
  const sky=g.createLinearGradient(0,0,0,500);
  sky.addColorStop(0,'#98cacc');sky.addColorStop(.64,'#fce2aa');sky.addColorStop(1,'#f9ac77');rect(sky,0,0,480,800);
  g.beginPath();g.arc(135,235,58,0,Math.PI*2);g.fillStyle='#ff784d';g.fill();
  for(const [x,y,s] of [[250,169,12],[283,185,7],[235,195,9],[180,95,7]])
    poly('#215054',[[x-s,y-4],[x,y],[x+s,y-5],[x,y+4]]);
  poly('#78a6a5',[[0,330],[60,271],[151,342],[285,212],[365,303],[480,235],[480,550],[0,550]]);
  poly('#f4f2da',[[207,287],[285,212],[339,273],[289,254],[271,280],[261,258]]);
  poly('#416f78',[[0,279],[78,338],[180,408],[359,281],[480,342],[480,540],[0,540]]);
  poly('#214e53',[[0,365],[68,411],[135,435],[286,354],[480,384],[480,535],[0,535]]);
  rect('#51a59c',0,473,480,327);
  let seed=764;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<155;i++)rect(i%3?'#79c2b5':'#317d7a',rnd()*480,480+rnd()*306,8+rnd()*69,1+rnd()*2);
  for(let i=0;i<26;i++)rect('#f3c88e',98+rnd()*56,481+i*5,5+rnd()*33,2);
  function pine(x,y,h,color){
    rect(color,x-2,y-h,4,h);
    for(let i=0;i<4;i++){const a=h*(.12+.025*i),v=y-h+i*h*.17;poly(color,[[x,v],[x-a,v+h*.36],[x+a,v+h*.36]])}
  }
  poly('#123c3d',[[0,405],[100,451],[194,458],[320,477],[0,485]]);
  for(let i=0;i<33;i++){const x=rnd()*251;pine(x,460+x*.07,35+(250-x)*rnd()*.51,'#123c3d')}
  rect('#ffbe76',173,414,71,50);
  poly('#c36342',[[173,414],[204,379],[238,416],[238,465],[173,464]]);
  poly('#ff7740',[[158,418],[200,368],[244,371],[279,418],[234,417],[201,383],[169,418]]);
  rect('#422c2b',192,431,14,33);rect('#ffec99',214,427,12,13);
  poly('#102f37',[[0,615],[155,668],[480,552],[480,800],[0,800]]);
  for(let i=0;i<32;i++){const x=rnd()*490;pine(x,686-x*.17,60+rnd()*105+(x>320?120:0),'#102f37')}
  return draw(canvas(1,1),c,7);
}
const sourceImage=landscape(), screen=el('screen'), ref=el('ref'), out=el('out');
let raw=sourceImage, nativeTag=7, mode=0, crop=[0,160,320,640], report, anchor, requestId=0, loading=false;
const controls=['orientation','buffer','mirror'];
const buttons=Array.from(el('modes').children);
const coords=Array.from({length:4},(_,i)=>{
  const field=document.createElement('input');field.type='number';field.min='0';field.step='1';
  field.oninput=field.onchange=()=>{
    crop=coords.map(f=>exactInteger(f.value)?f.valueAsNumber:NaN);
    render({editingEdges:true});
  };
  el('coords').append(field);return field;
});
function layout(){
  const z=el('zone'),ratio=Math.min((z.clientWidth-32)/screen.width,(z.clientHeight-32)/screen.height);
  Object.assign(el('wrap').style,{width:ratio*screen.width+'px',height:ratio*screen.height+'px'});
}
function outline([x,y,r,b]){
  const w=screen.width,h=screen.height;
  Object.assign(el('selection').style,{left:100*x/w+'%',top:100*y/h+'%',width:100*(r-x)/w+'%',height:100*(b-y)/h+'%'});
}
function showCrop(editingEdges){
  outline(crop);
  // Writing a normalized number back mid-keystroke can erase an exponent or move the caret.
  if(editingEdges)return;
  coords.forEach((c,i)=>{c.value=Number.isFinite(crop[i])?crop[i]:'';c.max=i%2?screen.height:screen.width});
}
function differences(a,b){
  const w=a.width,h=a.height;
  let errors=0;
  for(let y=0;y<h;y+=64){
    const get=c=>new Uint32Array(ctx(c).getImageData(0,y,w,Math.min(h-y,64)).data.buffer);
    const x=get(a),z=get(b);
    for(let i=0;i<x.length;i++)if(x[i]!==z[i])errors++;
  }
  return errors;
}
const record=id=>records.find(r=>r.id===id);
function render({editingEdges=false}={}){
  // Any other edit supersedes a pending preview, including a mode switch.
  anchor=null;
  const tag=Number(el('orientation').value), state=el('mirror').value;
  const input={width:raw.width,height:raw.height,orientation:tag,crop,pixels:el('buffer').value,mirrored:state==='on'};
  const screenTag=tag||1;
  // Editing a rectangle leaves the decoded preview and its orientation intact.
  if(!editingEdges){draw(screen,raw,screenTag,input.mirrored);layout()}
  const original=nativeTag?'EXIF '+nativeTag:t('noTag');
  write('origin',(raw===sourceImage?t('example'):'JPEG')+' · '+original+(tag && tag!==nativeTag?' · '+t(mode?'sim':'override'):''));
  write('dims',screen.width+' × '+screen.height);
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',mode===i));
  const setStatus=status=>{
    write('status',status);write('why',t(status));
    el('verdict').classList.toggle('fail',status!=='PASS');
    el('save').disabled=loading||status!=='PASS';
  };
  el('selection').hidden=true;
  for(const id of ['receipt','rule','range','pixel','box','bounds','transform']){
    write(id,'—');el(id).parentElement.classList.remove('bad');
  }
  resize(out,1,1);resize(ref,1,1);
  const waitFor=(!tag||state==='unknown'||input.pixels==='unknown');
  let plan;
  if(!waitFor){try{plan=locate(input)}catch{}}
  if(!plan){
    setStatus(waitFor?'NEED_CONTEXT':'INVALID_INPUT');write('trace',el('why').textContent);
    el('report').disabled=true;
    if(waitFor)showCrop(editingEdges);
    return;
  }
  el('selection').hidden=false;showCrop(editingEdges);
  const [l,u,r,b]=crop;
  write('box',(r-l)+' × '+(b-u));
  write('bounds','['+plan.bounds.join(', ')+')');
  write('transform',t('rotate')+' · '+labels[lang][plan.orientAfterCrop]+(input.mirrored?' + '+t('on'):''));
  const ids=required(input);
  const correct=record(ids[0]);
  const offered=mode===1?record('raw7'):mode===2?record('short7'):correct;
  const rows=[offered,...ids.slice(1).map(record)];
  const statuses=rows.map((row,i)=>relevance(record(ids[i]),row.receipt));
  const rule= statuses.find(s=>s!=='PASS')||'PASS';
  draw(ref,screen,1,false,false,crop);
  const buf=input.pixels==='stored'?raw:input.mirrored?draw(canvas(1,1),raw,tag):screen;
  draw(out,buf,plan.orientAfterCrop,plan.mirrorAfterOrientation,mode===3,plan.bounds);
  if(buf!==screen&&buf!==raw)resize(buf,1,1);
  const wrong=differences(ref,out);
  const status=rule!=='PASS'?rule:wrong?'WRONG_ORDER':mode===3?'AMBIGUOUS':'PASS';
  setStatus(status);
  write('receipt',t('see')+' · '+offered.query+' → '+offered.terms.join(' '));
  write('rule',offered.note+'.md · '+t('need')+' '+correct.query);
  write('range',offered.range.end+' / '+offered.bytes+' B');
  write('pixel',(wrong||ref.width*ref.height).toLocaleString()+' '+t(wrong?'diff':'same'));
  for(const [id,bad] of [['rule',rule==='WRONG_RULE'],['range',rule==='INCOMPLETE'],['pixel',wrong>0||mode===3]])
    el(id).parentElement.classList.toggle('bad',bad);
  report={format:'cropproof-report-v1',status,source:raw===sourceImage?'illustration':'jpeg',fileTag:nativeTag,override:tag!==nativeTag,
    injectedFault:['none','raw query','limited excerpt','reverse rows'][mode],input,plan,
    comparedPixels:ref.width*ref.height,differentPixels:wrong,recordedRules:rows.map((row,i)=>({
      expected:ids[i],id:row.id,query:row.query,terms:row.terms,source:row.note,bytes:row.bytes,
      range:row.range,decision:statuses[i],verify:row.verify,cite:row.cite}))};
  el('report').disabled=loading;write('trace',JSON.stringify(report,null,2));
}
function fitCrop(){
  const [w,h]=frame(raw.width,raw.height,Number(el('orientation').value)||1);
  crop=raw===sourceImage && w===480?[0,160,320,640]:[0,0,w,h];
}
let beforeFault;
function restoreJob(){
  if(!beforeFault)return;
  controls.forEach((id,j)=>el(id).value=beforeFault.values[j]);
  crop=beforeFault.crop;
  // An invalid box skips showCrop(). Restore the actual text, including
  // fractions that cannot be represented by the numeric crop array.
  coords.forEach((field,j)=>{
    field.max=beforeFault.fields[j].max;
    field.value=beforeFault.fields[j].value;
  });
  beforeFault=null;
}
function setMode(i){
  if(i && !mode) beforeFault={crop:crop.slice(),values:controls.map(id=>el(id).value),
    fields:coords.map(({value,max})=>({value,max}))};
  if(!i && mode)restoreJob();
  mode=i;
  if(i){el('orientation').value='7';el('buffer').value='stored';el('mirror').value='off';fitCrop()}
  render();
}
function translate(){
  document.documentElement.lang=lang?'zh-CN':'en';write('lang',lang?'EN':'中文');
  if(!el('error').hidden)write('error',t(loading?'wait':'ERROR'));
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  const tag=el('orientation').value||'7';
  el('orientation').replaceChildren(...labels[lang].map((s,i)=>new Option(i?i+' · '+s:s,String(i))));
  el('orientation').value=tag;
  coords.forEach((c,i)=>c.setAttribute('aria-label',(lang?['左','上','右','下']:['left','top','right','bottom'])[i]));
  render();
}
buttons.forEach((b,i)=>b.onclick=()=>setMode(i));
el('lang').onclick=()=>{lang=1-lang;translate()};
controls.forEach(id=>el(id).onchange=()=>{
  const selected=el(id).value;
  if(mode)restoreJob();
  el(id).value=selected;
  if(id==='orientation')fitCrop();
  setMode(0);
});
function point(e){
  const r=screen.getBoundingClientRect();
  return [Math.min(screen.width-1,Math.max(0,Math.floor((e.clientX-r.left)*screen.width/r.width))),
    Math.min(screen.height-1,Math.max(0,Math.floor((e.clientY-r.top)*screen.height/r.height)))];
}
function dragBox(e){
  const [x,y]=point(e),[a,b]=anchor.start;
  return [Math.min(x,a),Math.min(y,b),Math.max(x,a)+1,Math.max(y,b)+1];
}
screen.onpointerdown=e=>{
  if(anchor||loading||!e.isPrimary||e.button!==0||el('status').textContent==='NEED_CONTEXT')return;
  screen.setPointerCapture(e.pointerId);
  anchor={id:e.pointerId,start:point(e)};
  el('save').disabled=el('report').disabled=true;
};
screen.onpointermove=e=>{
  if(anchor?.id!==e.pointerId)return;
  // Preview the outline only. Keep the job and exact field text until release.
  el('selection').hidden=false;
  outline(dragBox(e));
};
screen.onpointerup=e=>{
  if(anchor?.id!==e.pointerId)return;
  crop=dragBox(e);
  render();
};
screen.onpointercancel=screen.onlostpointercapture=e=>{
  if(anchor?.id===e.pointerId)render();
};
window.addEventListener('blur',()=>{if(anchor)render()});
function reset(next,tag){
  raw=next;nativeTag=tag;anchor=null;beforeFault=null;
  el('orientation').value=String(tag||0);el('buffer').value='stored';el('mirror').value='off';
  fitCrop();setMode(0);
}
el('reset').onclick=()=>{requestId++;loading=false;el('error').hidden=true;reset(sourceImage,7)};
async function openFile(file){
  if(!file)return;
  const n=++requestId;
  loading=true;
  if(anchor)render();
  el('report').disabled=el('save').disabled=true;
  const error=el('error');error.hidden=false;error.textContent=t('wait');
  try{
    if(file.size>32*1024*1024)throw Error();
    const bytes=await file.arrayBuffer();
    if(n!==requestId)return;
    const meta=inspectJPEG(bytes);
    const bitmap=await createImageBitmap(new Blob(meta.parts,{type:'image/jpeg'}));
    try{
      if(n!==requestId)return;
      if(bitmap.width!==meta.width||bitmap.height!==meta.height)throw Error();
      const stored=canvas(bitmap.width,bitmap.height);
      ctx(stored).drawImage(bitmap,0,0);
      loading=false;reset(stored,meta.orientation);error.hidden=true;
    }finally{bitmap.close()}
  }catch{if(n===requestId){loading=false;error.textContent=t('ERROR');render()}}
}
el('open').onclick=()=>el('file').click();
el('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
document.ondragover=e=>{e.preventDefault();el('zone').classList.add('drop')};
document.ondragleave=()=>el('zone').classList.remove('drop');
document.ondrop=e=>{e.preventDefault();document.ondragleave();openFile(e.dataTransfer.files[0])};
function save(blob,ext){
  if(!blob)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='cropproof.'+ext;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),15000);
}
el('save').onclick=()=>out.toBlob(blob=>save(blob,'png'),'image/png');
el('report').onclick=()=>save(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'json');
window.addEventListener('resize',layout);translate();

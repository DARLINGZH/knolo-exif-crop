// Read only JPEG frame size and the primary TIFF orientation tag.
// Strip APP1 from a private copy before asking a browser to decode stored pixels.
export function inspectJPEG(buffer) {
  const bytes=new Uint8Array(buffer);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const bad=()=>{throw new Error('INVALID_JPEG')};
  if(bytes.length<4 || bytes[0]!==255 || bytes[1]!==216) bad();
  if(bytes.length>32*1024*1024) throw new Error('SIZE_LIMIT');
  let pos=2, width, height, orientation=null, start=0;
  const parts=[];
  while(pos+1<bytes.length) {
    const marker=pos;
    if(bytes[pos++]!==255)bad();
    while(bytes[pos]===255)pos++;
    const kind=bytes[pos++];
    if(pos+2>bytes.length || kind===217)bad();
    const length=view.getUint16(pos);
    const base=pos+2,end=pos+length;
    if(length<2 || end>bytes.length)bad();
    if(kind===218){
      if(!width || !height || end>=bytes.length)bad();
      parts.push(bytes.subarray(start));
      return {width,height,orientation,parts};
    }
    if([192,193,194].includes(kind)){
      if(length<8 || width) bad();
      height=view.getUint16(base+1);
      width=view.getUint16(base+3);
      if(!width || !height)bad();
      if(width*height>16000000 || Math.max(width,height)>8192)throw new Error('SIZE_LIMIT');
    }
    if(kind===225) {
      parts.push(bytes.subarray(start,marker));
      start=end;
      if(length>=8 && String.fromCharCode(...bytes.subarray(base,base+6))==='Exif\0\0') {
        const t=base+6;
        if(t+8>end)bad();
        const order=view.getUint16(t);
        if(order!==0x4949 && order!==0x4d4d)bad();
        const little=order===0x4949;
        const u16=i=>view.getUint16(i,little),u32=i=>view.getUint32(i,little);
        if(u16(t+2)!==42)bad();
        const offset=u32(t+4),ifd=t+offset;
        if(offset<8 || ifd+2>end)bad();
        const count=u16(ifd);
        if(ifd+2+12*count+4>end)bad();
        for(let i=0;i<count;i++){
          const p=ifd+2+12*i;
          if(u16(p)!==0x112)continue;
          const value=u16(p+8);
          if(u16(p+2)!==3 || u32(p+4)!==1 || value<1 || value>8 ||
            (orientation!==null && orientation!==value))throw new Error('AMBIGUOUS_TAG');
          orientation=value;
        }
      }
    }
    pos=end;
  }
  bad();
}

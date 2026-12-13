// A rectangle always describes pixel edges, in left/top/right/bottom order.
export function frame(width, height, orientation) {
  if (![width, height].every(n => Number.isSafeInteger(n) && n > 0))
    throw new RangeError('Dimensions must be positive safe integers');
  if (!Number.isInteger(orientation) || orientation < 1 || orientation > 8)
    throw new RangeError('Expected EXIF orientation 1 through 8');
  return orientation >= 5 ? [height, width] : [width, height];
}

export function locate({width, height, orientation, crop, pixels, mirrored}) {
  const [w, h] = frame(width, height, orientation);
  if (typeof mirrored !== 'boolean' || !['stored', 'upright'].includes(pixels))
    throw new TypeError('Specify a boolean mirror and a stored or upright buffer');
  if (!Array.isArray(crop) || crop.length !== 4 || !Array.from(crop).every(Number.isSafeInteger))
    throw new TypeError('Use four integer crop edges');
  const [left, top, right, bottom] = crop;
  if (left < 0 || right > w || top < 0 || bottom > h || right <= left || bottom <= top)
    throw new RangeError('The crop must be nonempty and inside the displayed frame');

  // Undo only the extra reflection applied by a preview widget.
  const l = mirrored ? w - right : left;
  const r = mirrored ? w - left : right;
  const t = top, b = bottom;
  const tag = pixels === 'upright' ? 1 : orientation;
  const bounds = {
    1: [l, t, r, b],
    2: [width-r, t, width-l, b],
    3: [width-r, height-b, width-l, height-t],
    4: [l, height-b, r, height-t],
    5: [t, l, b, r],
    6: [t, height-r, b, height-l],
    7: [width-b, height-r, width-t, height-l],
    8: [width-b, l, width-t, r]
  }[tag];
  return {display: [w, h], bounds, orientAfterCrop: tag, mirrorAfterOrientation: mirrored};
}

export const cases = [
  {name:'Quarter turn', proofs:['tag6','edges'], note:'rotation',
   input:{width:5,height:3,orientation:6,crop:[0,1,2,4],pixels:'stored',mirrored:false}, expected:[1,1,4,3]},
  {name:'Same dimensions, opposite diagonal', proofs:['tag7','edges'], note:'diagonal',
   input:{width:5,height:3,orientation:7,crop:[0,1,2,4],pixels:'stored',mirrored:false}, expected:[1,1,4,3]},
  {name:'Selfie overlay', proofs:['tag6','edges','mirror'], note:'mirror',
   input:{width:5,height:3,orientation:6,mirrored:true,crop:[0,1,2,4],pixels:'stored'}, expected:[1,0,4,2]},
  {name:'Already rotated', proofs:['tag6','edges','decoder'], note:'decoder',
   input:{width:5,height:3,orientation:6,pixels:'upright',crop:[0,1,2,4],mirrored:false}, expected:[0,1,2,4]},
  {name:'Last pixel', proofs:['tag8','edges'], note:'edges',
   input:{width:5,height:3,orientation:8,crop:[2,4,3,5],pixels:'stored',mirrored:false}, expected:[0,2,1,3]}
];

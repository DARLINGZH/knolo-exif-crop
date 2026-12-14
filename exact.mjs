// The input grammar uses integer quantities throughout. Inspect the spelling
// before accepting a binary64 value that might have rounded to an integer.
export function exactInteger(token) {
  const match=/^-?(\d*)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(token);
  if(!match || (!match[1] && !match[2]))return false;
  const fraction=match[2]||'';
  const digits=match[1]+fraction;
  if(!/[1-9]/.test(digits))return true;
  const value=Number(token);
  if(value===0 || !Number.isSafeInteger(value))return false;
  // Decimal places left after the exponent must all be zero.
  const places=fraction.length-Number(match[3]||0);
  return places<=0 || (places<digits.length && !/[1-9]/.test(digits.slice(-places)));
}

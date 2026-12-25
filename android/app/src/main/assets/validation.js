// Accept Arabic/Persian keyboard digits, store and display Latin digits.
function latinDigits(value){
  return String(value??'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x06f0?0x06f0:0x0660)));
}
function normalizeDigits(value){return latinDigits(value).replace(/[٫,،]/g,'.')}
function validateNumber(input){
  const value=normalizeDigits(input.value).trim();
  if(input.value!==value)input.value=value;
  let error='';
  if(value!==''&&!/^\d+(\.\d+)?$/.test(value))error='اكتب رقماً صحيحاً باستخدام الأرقام 0–9.';
  else if(value!==''){
    const v=Number(value),min=input.getAttribute('min'),max=input.getAttribute('max'),step=input.getAttribute('step')||'1';
    if(!Number.isFinite(v))error='الرقم غير صالح.';
    else if(min!==null&&v<Number(min))error='الحد الأدنى '+min;
    else if(max!==null&&v>Number(max))error='الحد الأقصى '+max;
    else if(step&&step!=='any'){
      const units=(v-Number(min||0))/Number(step);
      if(Math.abs(units-Math.round(units))>1e-7)error='استخدم خطوة '+step;
    }
  }
  input.setCustomValidity(error);
  const hint=input.parentElement?.querySelector('.fieldError');if(hint)hint.textContent=error;
  input.setAttribute('aria-invalid',String(!!error));
  return !error;
}
document.addEventListener?.('input',e=>{
  if(e.target.matches?.('[data-number]'))validateNumber(e.target);
  else if(e.target.matches?.('input[type="text"],textarea')){
    const value=latinDigits(e.target.value);if(value!==e.target.value)e.target.value=value;
    e.target.setCustomValidity('');
  }
},true);
document.addEventListener?.('submit',e=>{
  const fields=[...e.target.querySelectorAll('[data-number]')];
  const numbersValid=fields.map(validateNumber).every(Boolean);
  const textFields=[...e.target.querySelectorAll('input[required][type="text"]:not([data-number])')];
  for(const f of textFields)f.setCustomValidity(f.value.trim()?'':'اكتب قيمة غير فارغة.');
  if(!numbersValid||textFields.some(f=>!f.validity.valid)){
    e.preventDefault();e.stopImmediatePropagation();e.target.reportValidity();
  }
},true);

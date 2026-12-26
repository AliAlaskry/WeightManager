// Form fields with one place for numeric rules and messages.
const Fields=(()=>{
  function number(name,label,value,{min,max,step=1,required=false,placeholder='',hint=''}={}){
    return html`<label>${label}<input name="${name}" type="text" inputmode="decimal" dir="ltr" data-number data-min="${min}" data-max="${max}" data-step="${step}"
      data-required="${required?1:''}" value="${Numbers.normalize(value??'')}" placeholder="${placeholder}" autocomplete="off">
      ${hint?html`<small>${hint}</small>`:''}<small class="fieldError" aria-live="polite"></small></label>`;
  }
  const text=(name,label,value='',max=60)=>html`<label>${label}<input name="${name}" type="text" data-required="1" maxlength="${max}" value="${value}" autocomplete="off">
    <small class="fieldError" aria-live="polite"></small></label>`;
  const select=(name,label,options,value,action='')=>html`<label>${label}<select name="${name}" ${action}>${options.map(([k,v])=>
    html`<option value="${k}" ${new Markup(String(k)===String(value)?'selected':'')}>${v}</option>`)}</select></label>`;

  function problem(input){
    const value=input.value.trim();
    if(!value)return input.dataset.required?'هذه الخانة مطلوبة.':'';
    if(!('number' in input.dataset))return '';
    if(!/^\d+(\.\d+)?$/.test(value))return 'اكتب رقماً صحيحاً.';
    const v=Number(value),{min,max,step}=input.dataset;
    if(min!==''&&v<Number(min))return 'الحد الأدنى '+min;
    if(max!==''&&v>Number(max))return 'الحد الأقصى '+max;
    if(step!=='any'){const units=(v-Number(min||0))/Number(step);if(Math.abs(units-Math.round(units))>1e-6)return 'استخدم خطوة '+step}
    return '';
  }
  function validate(input){
    const clean='number' in input.dataset?Numbers.normalize(input.value):Numbers.latin(input.value);
    if(clean!==input.value)input.value=clean;
    const error=problem(input),hint=input.parentElement?.querySelector('.fieldError');
    if(hint)hint.textContent=error;
    input.setAttribute('aria-invalid',String(!!error));return !error;
  }
  function check(form){
    const bad=[...form.querySelectorAll('input[data-number],input[data-required]')].filter(i=>!i.closest('[hidden]')&&!validate(i));
    bad[0]?.focus();return !bad.length;
  }
  function listen(root){
    root.addEventListener('input',e=>{if(e.target.matches('input[data-number],input[type=text]'))validate(e.target)},true);
    // A number is usually replaced, not extended.
    root.addEventListener('focusin',e=>{const el=e.target;if(el.matches('input[data-number]'))setTimeout(()=>{if(document.activeElement===el)el.select()},0)});
  }
  return {number,text,select,validate,check,listen};
})();

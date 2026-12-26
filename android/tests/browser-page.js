// Helpers available to every scenario in browser-cases.cjs.
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const check=(ok,message)=>{if(!ok)throw Error(message)},tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const go=(...a)=>Router.go(...a),day=()=>Session.day(Dates.today()),saved=()=>JSON.parse(window.stored).days[Dates.today()];
const food=name=>Session.state.foods.find(f=>f.name===name),claimed=id=>Session.state.challengeClaims.some(c=>c.id===id&&c.date===Dates.today());
const log=(k,meals)=>{const d=Session.day(k);for(let j=0;j<meals;j++)d.meals[j].items=[{id:'e0',g:100,snapshot:{name:'x',cal:900,p:30}}]};
const starts=(el,args)=>{const own=JSON.parse(el.dataset.args||'[]');return args.every((a,i)=>a===own[i])};
const visible=el=>!el.closest('[hidden]')&&!!el.getClientRects().length;
/** Press the visible button of an action; buttons of an open sheet win. */
function tap(name,...args){
  const all=$$('[data-tap="'+name+'"]').filter(e=>starts(e,args)&&visible(e)),el=all.find(e=>e.closest('#sheet'))||all[0];
  check(el,'no button '+name+' '+args);check(!$('#sheet').open||el.closest('#sheet'),'button behind the sheet: '+name);el.click();
}
/** Open the three-dot menu holding an entry, then press the entry. */
function menu(name,...args){
  const own=e=>e[1]===name&&args.every((a,i)=>a===(e[2]||[])[i]);
  const opener=$$('[data-tap=openMenu]').find(e=>visible(e)&&JSON.parse(e.dataset.args).some(own));check(opener,'no menu for '+name+' '+args);opener.click();
  const entry=$$('#menu button').find(e=>e.dataset.tap===name&&starts(e,args));check(entry&&visible(entry),'menu entry '+name);entry.click();
}
function type(el,value){check(el,'field missing for '+value);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))}
function send(button=''){const form=$('#sheet form');form.requestSubmit([...form.querySelectorAll('button[name=again]')].find(b=>b.value===button)||undefined)}
function drag(dx,dy=0){
  const target=$('#view'),fire=(name,x,y)=>{const e=new Event(name,{bubbles:true});e.touches=name==='touchend'?[]:[{clientX:x,clientY:y}];target.dispatchEvent(e)};
  fire('touchstart',180,300);for(let i=1;i<=5;i++)fire('touchmove',180+dx*i/5,300+dy*i/5);fire('touchend');
}
const errors=[],used=new Set(),run=Actions.run;
addEventListener('error',e=>errors.push(e.message));addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
for(const type of ['click','submit','input','change'])document.addEventListener(type,e=>{const key=type==='click'?'tap':type,el=e.target.closest?.('[data-'+key+']');if(el)used.add(el.dataset[key])},true);
async function runCase(test){
  let result='PASS';
  try{await test();await tick(20);check(!errors.length,errors[0])}catch(e){result='FAIL '+e.message}
  parent.postMessage({result,used:[...used]},'*');
}

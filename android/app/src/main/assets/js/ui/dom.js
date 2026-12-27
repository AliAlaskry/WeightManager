// Escaping templates and declarative events. Every ${value} is escaped unless it is already markup.
class Markup{constructor(text){this.text=text}toString(){return this.text}}
const escapeText=v=>Numbers.latin(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(value){
  if(value==null||value===false||value===true)return '';
  if(Array.isArray(value))return value.map(render).join('');
  return value instanceof Markup?value.text:escapeText(value);
}
const html=(strings,...values)=>new Markup(strings.reduce((out,s,i)=>out+s+(i<values.length?render(values[i]):''),''));

/** Named handlers. Markup refers to them through data attributes, so no code lives in strings. */
const Actions=(()=>{
  const handlers=new Map();
  const register=map=>{for(const [name,fn] of Object.entries(map)){
    if(handlers.has(name))throw Error('Duplicate action '+name);handlers.set(name,fn)}};
  const run=(name,args=[],...rest)=>{const fn=handlers.get(name);if(!fn)throw Error('Unknown action '+name);return fn(...args,...rest)};
  const attribute=(kind,name,args)=>new Markup('data-'+kind+'="'+escapeText(name)+'" data-args="'+escapeText(JSON.stringify(args))+'"');
  const args=el=>JSON.parse(el.dataset.args||'[]');
  function listen(root){
    root.addEventListener('click',e=>{const el=e.target.closest('[data-tap]');if(el&&!el.disabled)run(el.dataset.tap,args(el),el)});
    root.addEventListener('submit',e=>{
      const form=e.target.closest('[data-submit]');if(!form)return;
      e.preventDefault();if(!Fields.check(form))return;
      run(form.dataset.submit,args(form),Object.fromEntries(new FormData(form)),form,e.submitter);
    });
    for(const type of ['input','change'])root.addEventListener(type,e=>{
      const el=e.target.closest('[data-'+type+']');if(el)run(el.dataset[type],args(el),e.target,el)});
  }
  return {register,run,listen,has:name=>handlers.has(name),
    tap:(name,...a)=>attribute('tap',name,a),submit:(name,...a)=>attribute('submit',name,a),
    input:(name,...a)=>attribute('input',name,a),change:(name,...a)=>attribute('change',name,a)};
})();

const icons={
  day:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',journey:'M3 20h18M5 16l5-5 4 3 6-9',food:'M5 3v6q0 3 3 3v9M9 3v6M14 3v18M14 3q7 2 5 9h-5',
  settings:'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',summary:'M12 3a9 9 0 1 0 9 9M12 3v9h9',
  move:'M13 4a1.5 1.5 0 1 0 .1 0M8 21l3-6-2-3 1-5 4 1 2 3 3 1M11 15l4 2 1 4',health:'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z',
  weight:'M5 4h14v16H5zM8 8q4-4 8 0l-3 3h-2z',calendar:'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',award:'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5q0 4 3 5M16 6h3q0 4-3 5M12 13v4M8 20h8',
  goal:'M12 3a9 9 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0M12 12v.1',
  plus:'M12 5v14M5 12h14',water:'M12 3q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z',sleep:'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z',
  shield:'M12 3l8 3v6q0 6-8 9-8-3-8-9V6z',back:'M9 5l7 7-7 7',forward:'M15 5l-7 7 7 7',search:'M10 4a6 6 0 1 0 .1 0M15 15l5 5',
  more:'M12 5v.1M12 12v.1M12 19v.1',check:'M5 12l5 5 9-10',trash:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',bell:'M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 20h4'
};
const icon=name=>new Markup('<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>');

/** Small shared building blocks. */
const Ui={
  button:(label,action,kind='')=>html`<button type="button" class="${kind}" ${action}>${label}</button>`,
  iconButton:(name,label,action,kind='')=>html`<button type="button" class="round ${kind}" aria-label="${label}" ${action}>${icon(name)}</button>`,
  /** The second action of a row whose first action is a tap on the row itself. */
  remove:(label,action)=>html`<button type="button" class="round quiet remove" aria-label="${label}" ${action}>${icon('trash')}</button>`,
  stat:(label,value,tone='')=>html`<div class="stat ${tone}"><small>${label}</small><b>${value}</b></div>`,
  bar:(share,tone='')=>html`<div class="bar ${tone}" aria-hidden="true"><i style="width:${Math.round(Numbers.clamp(share,0,1)*100)}%"></i></div>`,
  empty:text=>html`<p class="empty">${text}</p>`,
  /** Three-dot menu. Entries are [label, action, args, danger]; falsy entries are skipped. */
  menu:(entries,label='إجراءات')=>{
    const items=entries.filter(Boolean);
    return items.length?html`<button type="button" class="round quiet" aria-label="${label}" aria-haspopup="menu" aria-expanded="false" ${Actions.tap('openMenu',...items)}>${icon('more')}</button>`:'';
  }
};

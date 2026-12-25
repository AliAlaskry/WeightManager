// Shared dialog, keyboard and contextual-menu behavior.
function closeSheet(){const d=document.querySelector('#sheet');if(d?.open)d.close()}
function sheet(title,body){
  closeMenu();const d=document.querySelector('#sheet');
  document.querySelector('#sheetBody').innerHTML='<div class="sheetHead"><h2>'+esc(title)+'</h2>'+
    btn('إغلاق','closeSheet()','quiet')+'</div>'+body;
  if(!d.open)d.showModal();return d;
}
let toastTimer;
function notice(message){
  let el=document.querySelector('.toast');
  if(!el){el=document.createElement('div');el.className='toast';el.setAttribute('role','status');document.body.append(el)}
  el.textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.remove(),3000);
}
function menuButton(actions,label='الإجراءات'){
  actions=actions.filter(Boolean);if(!actions.length)return '';
  return '<button type="button" class="menuTrigger" aria-label="'+esc(label)+'" aria-haspopup="menu" aria-expanded="false" data-actions="'+
    esc(JSON.stringify(actions))+'" onclick="openMenu(this)">⋮</button>';
}
let menuAnchor=null;
function closeMenu(restore=false){
  const menu=document.querySelector('#actionMenu');
  if(menu)menu.hidden=true;
  const anchor=menuAnchor;menuAnchor=null;
  if(anchor){anchor.setAttribute('aria-expanded','false');if(restore&&anchor.isConnected)anchor.focus()}
}
function runMenuAction(name,args){
  const actions={editFoodPage,deleteFood,editItem,removeItem,renameMeal,deleteMeal,openMove,removeActivity,
    editCategory,deleteCategory,requestBulk,editUnits};
  if(Object.prototype.hasOwnProperty.call(actions,name))actions[name](...args);
}
function openMenu(anchor){
  if(menuAnchor===anchor){closeMenu(true);return}
  closeMenu();const menu=document.querySelector('#actionMenu');
  let actions;try{actions=JSON.parse(anchor.dataset.actions)}catch{return}
  menu.replaceChildren();
  for(const [label,command,args=[],danger=false] of actions){
    const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');
    button.textContent=label;if(danger)button.className='danger';
    button.addEventListener('click',()=>{closeMenu();runMenuAction(command,args)});menu.append(button);
  }
  menuAnchor=anchor;anchor.setAttribute('aria-expanded','true');menu.hidden=false;
  const r=anchor.getBoundingClientRect(),m=menu.getBoundingClientRect(),pad=8;
  const width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;
  menu.style.left=Math.max(pad,Math.min(r.right-m.width,width-m.width-pad))+'px';
  menu.style.top=Math.max(pad,r.bottom+m.height+pad<=height?r.bottom+4:r.top-m.height-4)+'px';
  menu.querySelector('button')?.focus({preventScroll:true});
}
function revealFocusedField(){
  const el=document.activeElement;
  if(!el||!['INPUT','SELECT','TEXTAREA'].includes(el.tagName))return;
  const dialog=el.closest('dialog[open]');
  if(dialog){
    const r=el.getBoundingClientRect(),box=dialog.getBoundingClientRect(),head=dialog.querySelector('.sheetHead')?.offsetHeight||0;
    if(r.bottom>box.bottom-20)dialog.scrollTop+=r.bottom-box.bottom+24;
    else if(r.top<box.top+head)dialog.scrollTop-=box.top+head-r.top+8;
  }else el.scrollIntoView({block:'nearest'});
}
function syncViewport(){
  const h=Math.min(window.innerHeight,window.visualViewport?.height||window.innerHeight);
  if(h>0)document.documentElement?.style?.setProperty('--visible-height',h+'px');
  closeMenu();setTimeout(revealFocusedField,80);
}
function syncEditing(){
  const el=document.activeElement,editing=!!el&&(['TEXTAREA','SELECT'].includes(el.tagName)||
    (el.tagName==='INPUT'&&!['button','submit','checkbox','date','file'].includes(el.type)));
  document.body?.classList?.toggle('editing',editing);
}
document.addEventListener?.('pointerdown',e=>{
  if(menuAnchor&&!menuAnchor.contains(e.target)&&!document.querySelector('#actionMenu')?.contains(e.target))closeMenu();
});
document.addEventListener?.('keydown',e=>{
  if(!menuAnchor)return;
  if(e.key==='Escape'){e.preventDefault();closeMenu(true)}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();const buttons=[...document.querySelectorAll('#actionMenu button')],i=buttons.indexOf(document.activeElement);
    buttons[(i+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length]?.focus();
  }
});
document.addEventListener?.('scroll',()=>{if(menuAnchor)closeMenu()},true);
document.addEventListener?.('focusin',()=>{syncEditing();setTimeout(revealFocusedField,100)});
document.addEventListener?.('focusout',()=>setTimeout(syncEditing,80));
window.addEventListener?.('resize',syncViewport);
window.visualViewport?.addEventListener('resize',syncViewport);
syncViewport();

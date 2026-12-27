// Sheet dialog, floating menu, short messages and celebrations.
const Overlay=(()=>{
  const $=s=>document.querySelector(s);
  let onClose=null,anchor=null,toastTimer=0;

  function sheet(title,body){
    closeMenu();
    $('#sheetBody').innerHTML=render(html`<div class="sheetHead"><h2>${title}</h2>${Ui.button('إغلاق',Actions.tap('closeSheet'),'quiet')}</div>${body}`);
    if(!$('#sheet').open)$('#sheet').showModal();
    $('#sheet').scrollTop=0;
  }
  const closed=()=>{closeMenu();onClose?.()};
  /** The browser sends its close event with a later frame, so our own closing does not wait for it. */
  function close(){if($('#sheet').open){$('#sheet').close();closed()}}
  const isOpen=()=>$('#sheet').open;
  function confirm(title,text,label,action,danger=true){
    sheet(title,html`<p>${text}</p><div class="row end">${Ui.button('إلغاء',Actions.tap('closeSheet'),'soft')}${Ui.button(label,action,danger?'danger':'')}</div>`);
  }
  function closeMenu(restore=false){
    $('#menu').hidden=true;
    if(anchor){anchor.setAttribute('aria-expanded','false');if(restore&&anchor.isConnected)anchor.focus()}
    anchor=null;
  }
  function openMenu(...params){
    const el=params.pop(),same=anchor===el;closeMenu();if(same)return;
    const menu=$('#menu');
    menu.innerHTML=render(params.map(([label,action,args=[],danger])=>
      html`<button type="button" role="menuitem" class="${danger?'dangerText':''}" ${Actions.tap(action,...args)}>${label}</button>`));
    // A menu opened from a sheet must live inside it, otherwise the modal covers it.
    ($('#sheet').open?$('#sheet'):document.body).append(menu);
    anchor=el;el.setAttribute('aria-expanded','true');menu.hidden=false;
    const r=el.getBoundingClientRect(),m=menu.getBoundingClientRect(),pad=8,width=innerWidth,height=innerHeight;
    menu.style.left=Numbers.clamp(r.left,pad,width-m.width-pad)+'px';
    menu.style.top=(r.bottom+m.height+pad<height?r.bottom+4:Math.max(pad,r.top-m.height-4))+'px';
    menu.querySelector('button')?.focus({preventScroll:true});
  }
  function notice(message,undo=null){
    const el=$('#toast');el.innerHTML=render(html`<span>${message}</span>${undo?Ui.button('تراجع',undo,'soft'):''}`);
    ($('#sheet').open?$('#sheet'):document.body).append(el);
    el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true},undo?8000:2800);
  }
  /** A message can be dragged down out of the way before it goes by itself. */
  function dismissible(el){
    let from=null;const move=y=>{el.style.setProperty('--drag',Math.max(0,y)+'px')};
    el.addEventListener('touchstart',e=>{from=e.touches[0].clientY},{passive:true});
    el.addEventListener('touchmove',e=>{if(from!=null)move(e.touches[0].clientY-from)},{passive:true});
    const end=()=>{const drag=parseFloat(el.style.getPropertyValue('--drag'))||0;from=null;move(0);if(drag>24)el.hidden=true};
    el.addEventListener('touchend',end);el.addEventListener('touchcancel',()=>{from=null;move(0)});
  }
  function celebrate(title,text){
    const el=document.createElement('div');el.className='celebration';el.setAttribute('role','status');
    el.innerHTML=render(html`<span>🔥</span><b>${title}</b><small>${text}</small>`);
    document.body.append(el);setTimeout(()=>el.remove(),3200);
  }
  function keepFieldVisible(){
    const el=document.activeElement;
    if(el?.matches?.('input,select,textarea'))el.scrollIntoView({block:'nearest'});
  }
  function listen(){
    dismissible($('#toast'));
    $('#sheet').addEventListener('close',closed);
    $('#sheet').addEventListener('click',e=>{if(e.target===$('#sheet'))close()});
    document.addEventListener('click',e=>{if(anchor&&!anchor.contains(e.target))closeMenu()});
    document.addEventListener('keydown',e=>{
      if(!anchor)return;
      if(e.key==='Escape'){e.preventDefault();closeMenu(true)}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();const items=[...$('#menu').children],i=items.indexOf(document.activeElement);
        items[(i+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus();
      }
    });
    const resize=()=>{document.documentElement.style.setProperty('--visible',Math.min(innerHeight,visualViewport?.height||innerHeight)+'px');setTimeout(keepFieldVisible,80)};
    addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);resize();
    document.addEventListener('focusin',()=>document.body.classList.toggle('editing',!!document.activeElement?.matches('input[type=text],select,textarea')));
    document.addEventListener('focusout',()=>setTimeout(()=>{if(!document.activeElement?.matches('input,select,textarea'))document.body.classList.remove('editing')},80));
  }
  Actions.register({closeSheet:()=>close(),openMenu});
  return {sheet,close,isOpen,confirm,notice,celebrate,listen,set onClose(fn){onClose=fn}};
})();

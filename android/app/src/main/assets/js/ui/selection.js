// Marking several rows of one list to act on them together. A list is named by its scope; leaving it ends the selection.
const Selection=(()=>{
  let scope='',chosen=new Set();
  const on=name=>!!scope&&scope===name,ids=name=>on(name)?[...chosen]:[],has=(name,id)=>on(name)&&chosen.has(String(id));
  function cancel(){const was=!!scope;scope='';chosen=new Set();return was}
  /** What a row shows in place of its remove button. */
  const row=(name,id,body)=>html`<button type="button" class="plain item ${has(name,id)?'picked':''}" aria-pressed="${has(name,id)}" ${Actions.tap('toggleSelected',String(id))}><span class="tick">${has(name,id)?icon('check'):''}</span>${body}</button>`;
  function bar(name,all,action){
    const count=chosen.size;
    return on(name)?html`<div class="selectBar"><b class="grow">${count} محدد</b>${count<all.length?Ui.button('الكل',Actions.tap('selectAll',...all.map(String)),'small soft'):''}
      <button type="button" class="small danger" ${new Markup(count?'':'disabled')} ${action}>حذف</button>${Ui.button('إلغاء',Actions.tap('cancelSelection'),'small quiet')}</div>`:'';
  }
  function redraw(){const top=document.querySelector('#page').scrollTop;Router.draw();document.querySelector('#page').scrollTop=top}
  Actions.register({select(name){cancel();scope=name;redraw()},cancelSelection(){cancel();redraw()},
    toggleSelected(id){if(chosen.has(id))chosen.delete(id);else chosen.add(id);redraw()},selectAll(...all){all.pop();chosen=new Set(all);redraw()}});
  return {on,ids,cancel,row,bar,redraw};
})();

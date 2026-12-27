// Adding or updating many foods at once from pasted text or JSON, always reviewed before saving.
const BulkFoods=(()=>{
  const state=()=>Session.state,$=s=>document.querySelector(s),example='جلاش بالسبانخ، 240، 8، قطعة=120، صينية=900';
  let rows=[],draft='';
  const sectionName=f=>state().categories.find(c=>c.id===f.category)?.name||'';
  function page(){
    return html`${DayPage.backTitle('إضافة أكثر من صنف')}<section class="card"><p>كل صنف في سطر، والقيم لكل 100 جم:</p><p class="tip">الاسم، السعرات، البروتين، القسم، وحدة=وزنها</p>
        <small>مثال: ${example}</small><small>القسم والوحدات اختيارية. لو القيم لوزن آخر أضف «لكل=30». الاسم الموجود يتعدّل، ووجباتك السابقة لا تتغير. ويمكنك لصق JSON.</small>
        <div class="row">${Ui.button('نسخ الصيغة لمساعد ذكي',Actions.tap('copyFormat'),'soft small')}</div></section>
      <label>القائمة<textarea id="bulkText" rows="9" dir="auto" placeholder="${example}" ${Actions.input('bulkDraft')}>${draft}</textarea></label>
      ${Fields.select('bulkSection','قسم الأصناف المكتوبة بلا قسم',[[Migrations.uncategorized,'بدون قسم'],...state().categories.map(c=>[c.id,c.name])],Migrations.uncategorized)}
      ${Ui.button('راجع القائمة',Actions.tap('reviewBulk'),'wide')}
      <section class="card"><h3>تعديل أصناف موجودة</h3>${Fields.select('bulkLoad','اختر قسماً لتظهر أصنافه في القائمة، ثم عدّل ما تريد',[['','اختر قسماً'],...state().categories.map(c=>[c.id,c.name])],'',Actions.change('loadSection'))}</section>`;
  }
  const status={new:['جديد','reference'],update:['تعديل','custom'],same:['بدون تغيير','calculated'],error:['خطأ','estimate']};
  function review(){
    const result=FoodImport.parse($('#bulkText').value,state());rows=result.rows;
    if(result.problem){Overlay.notice(result.problem);return}
    const count=s=>rows.filter(r=>r.status===s).length,ready=count('new')+count('update'),order=['error','update','new','same'];
    Overlay.sheet('مراجعة القائمة',html`<div class="stats three">${Ui.stat('جديد',count('new'))}${Ui.stat('تعديل',count('update'))}${Ui.stat('خطأ',count('error'))}</div>
      ${count('error')?html`<p class="muted">السطور الخطأ لن تُحفظ. صححها في القائمة أو احفظ الباقي.</p>`:''}
      ${[...rows].sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status)).map(r=>html`<div class="item"><span class="grow"><b>${r.name||'سطر '+r.line}</b><small>${r.error?'سطر '+r.line+': '+r.error:
        (r.status==='update'&&(r.before.cal!==r.cal||r.before.p!==r.p)?Numbers.quantity(r.before.cal)+' سعرة و'+Numbers.quantity(r.before.p)+' جم ← ':'')+Numbers.quantity(r.cal)+' سعرة و'+Numbers.quantity(r.p)+' جم بروتين'+r.units.map(u=>' · '+u.label+' '+Numbers.quantity(u.grams)+' جم').join('')}</small></span><span class="badge ${status[r.status][1]}">${status[r.status][0]}</span></div>`)}
      ${ready?Ui.button('حفظ '+ready+' صنف',Actions.tap('saveBulk'),'wide'):Ui.empty('لا يوجد ما يُحفظ.')}`);
  }
  function save(){
    const section=$('[name=bulkSection]').value,ready=rows.filter(r=>['new','update'].includes(r.status)).length,broken=new Set(rows.filter(r=>r.status==='error').map(r=>r.line));
    const lines=$('#bulkText').value.split(/\r?\n/).filter(l=>l.trim()&&!l.trim().startsWith('#')),plain=lines.length===rows.length;
    if(!Changes.document(s=>FoodImport.apply(s,rows,section,Portions.newId),'تم حفظ '+ready+' صنف'))return;
    // Lines with a problem stay in the box to be corrected.
    draft=plain?lines.filter((_,i)=>broken.has(i+1)).join('\n'):'';if(broken.size&&plain)Router.draw();else Router.leave();
  }
  function copy(){
    const text='اكتب قائمة أصناف طعام بهذه الصيغة. كل صنف في سطر، والقيم لكل 100 جم من الجزء المأكول:\nالاسم، السعرات، البروتين، القسم، وحدة=وزنها بالجرام\nمثال:\n'+example+'\nالأقسام المتاحة: '+state().categories.map(c=>c.name).join(' | ')+
      '\nاكتب الكسور بنقطة مثل 4.5، ولا تضع فاصلة داخل الاسم، ولا تكتب أي كلام غير القائمة.\nالأصناف المطلوبة: ';
    const box=document.createElement('textarea');box.value=text;document.body.append(box);box.select();
    const ok=document.execCommand('copy');box.remove();Overlay.notice(ok?'تم النسخ. أضف أسماء الأصناف في آخر الرسالة':'تعذر النسخ');
  }
  Actions.register({reviewBulk:review,saveBulk:save,copyFormat:copy,bulkDraft:input=>{draft=input.value},
    loadSection(select){if(!select.value)return;draft=FoodImport.toText(state().foods.filter(f=>f.category===select.value),f=>Portions.unitsFor(f).slice(0,-1),sectionName);$('#bulkText').value=draft}});
  return {page};
})();

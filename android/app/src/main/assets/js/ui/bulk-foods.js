// One place to add and update foods from written lines or JSON. A known name is updated, a new one is added; the result shows while typing.
const BulkFoods=(()=>{
  const state=()=>Session.state,$=s=>document.querySelector(s),q=Numbers.quantity,example='جلاش بالسبانخ، 240، 8، قطعة=120، صينية=900';
  let draft='',section=Migrations.uncategorized;
  function page(){
    return html`${DayPage.backTitle('إضافة أو تحديث أصناف')}<section class="card"><p>كل صنف في سطر، والقيم لكل 100 جم:</p><p class="tip">الاسم، السعرات، البروتين، القسم، وحدة=وزنها</p>
        <small>مثال: ${example}</small><small>الاسم الجديد يُضاف، والاسم الموجود يُحدَّث وحده. وفي التحديث اكتب ما تغيّر فقط، مثل: عيش بلدي، رغيف=95. وجباتك السابقة لا تتغير.</small>
        <small>لو القيم لوزن آخر أضف «لكل=30». ويمكنك لصق JSON.</small>${Ui.button('نسخ الصيغة لمساعد ذكي',Actions.tap('copyFormat'),'soft small')}</section>
      <label>القائمة<textarea id="bulkText" rows="6" dir="auto" placeholder="${example}" ${Actions.input('bulkDraft')}>${draft}</textarea></label>
      ${Fields.select('bulkSection','قسم الأصناف الجديدة المكتوبة بلا قسم',[[Migrations.uncategorized,'بدون قسم'],...state().categories.map(c=>[c.id,c.name])],section,Actions.change('bulkSection'))}
      <div id="bulkResult" role="status">${result()}</div>`;
  }
  const status={new:['جديد','reference'],update:['تحديث','custom'],same:['بدون تغيير','calculated'],error:['خطأ','estimate']},order=['error','update','new','same'];
  const values=v=>q(v.cal)+' سعرة و'+q(v.p)+' جم';
  function describe(r){
    if(r.error)return 'سطر '+r.line+': '+r.error;
    const changed=r.status==='update'&&(r.before.cal!==r.cal||r.before.p!==r.p);
    return (changed?values(r.before)+' ← ':'')+values(r)+' بروتين'+r.units.map(u=>' · '+u.label+' '+q(u.grams)+' جم').join('');
  }
  function result(){
    if(!draft.trim())return '';
    const {problem,rows}=FoodImport.parse(draft,state());if(problem)return html`<p class="tip">${problem}</p>`;
    const count=s=>rows.filter(r=>r.status===s).length,added=count('new'),updated=count('update');
    return html`${added+updated?Ui.button('حفظ: '+[added&&added+' جديد',updated&&updated+' تحديث'].filter(Boolean).join(' و'),Actions.tap('saveBulk'),'wide'):''}
      ${count('error')?html`<p class="muted">السطور الخطأ لا تُحفظ، وتبقى في القائمة لتصححها.</p>`:''}
      <section class="card list">${[...rows].sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status)).map(r=>html`<div class="item"><span class="grow"><b>${r.name||'سطر '+r.line}</b><small>${describe(r)}</small></span><span class="badge ${status[r.status][1]}">${status[r.status][0]}</span></div>`)}</section>`;
  }
  function save(){
    const {rows}=FoodImport.parse(draft,state()),ready=rows.filter(r=>['new','update'].includes(r.status)).length,broken=new Set(rows.filter(r=>r.status==='error').map(r=>r.line));
    if(!ready)return;
    const lines=draft.split(/\r?\n/).filter(l=>l.trim()&&!/^\s*(#|```)/.test(l)),plain=lines.length===rows.length,before=draft;
    // Lines with a problem stay in the box to be corrected.
    draft=plain?lines.filter((_,i)=>broken.has(i+1)).join('\n'):'';
    if(!Changes.document(s=>FoodImport.apply(s,rows,section,Portions.newId),'تم حفظ '+ready+(ready>2&&ready<11?' أصناف':' صنف')))draft=before;
    else if(!draft)Router.leave();
  }
  function copy(){
    const text='اكتب قائمة أصناف طعام بهذه الصيغة. كل صنف في سطر، والقيم لكل 100 جم من الجزء المأكول:\nالاسم، السعرات، البروتين، القسم، وحدة=وزنها بالجرام\nمثال:\n'+example+'\nالأقسام المتاحة: '+state().categories.map(c=>c.name).join(' | ')+
      '\nاكتب الكسور بنقطة مثل 4.5، ولا تضع فاصلة داخل الاسم، ولا تكتب أي كلام غير القائمة.\nالأصناف المطلوبة: ';
    const box=document.createElement('textarea');box.value=text;document.body.append(box);box.select();
    const ok=document.execCommand('copy');box.remove();Overlay.notice(ok?'تم النسخ. أضف أسماء الأصناف في آخر الرسالة':'تعذر النسخ');
  }
  Actions.register({saveBulk:save,copyFormat:copy,bulkSection:select=>{section=select.value},bulkDraft(input){draft=input.value;$('#bulkResult').innerHTML=render(result())}});
  return {page};
})();

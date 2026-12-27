// "How much did I save?": the effect on weight first, live, over a range the user picks.
const SavingsView=(()=>{
  const state=()=>Session.state,labels={today:'اليوم',week:'آخر 7 أيام',weight:'منذ آخر وزن',start:'منذ البداية'};
  const chosen=()=>labels[state().savingsRange]?state().savingsRange:'weight';
  const number=kg=>Math.abs(kg)<0.995?Numbers.whole(Math.round(Math.abs(kg)*100)*10)+' جرام':Math.abs(kg).toFixed(2)+' كجم';
  /** Grams or kilos, less or more. Under five grams there is nothing to tell. */
  const effect=kg=>Math.abs(kg)<0.005?'متعادل تقريباً':'≈ '+number(kg)+(kg>0?' أقل':' أكثر');
  const calories=v=>(v>=0?'وفّرت ':'زيادة ')+Numbers.whole(Math.abs(v))+' سعرة';

  function today(r){
    return html`<span>لو وقفت أكل هنا</span><b class="big">${effect(r.kg)}</b><span>${calories(r.calories)} بنهاية اليوم</span>
      <p class="forecast">حرقت ${Numbers.whole(r.live.burned)} من ${Numbers.whole(r.live.burn)} سعرة حتى الآن</p>`;
  }
  function kilo(r){
    if(r.calories<=0)return '';
    const next=Savings.nextKilo(r.calories);
    return html`<div class="between"><small>${next.whole?'وفّرت '+next.whole+' كيلو، والتالي في الطريق':'أول كيلو في الطريق'}</small><small>باقي ${Numbers.whole(next.left)} سعرة</small></div>${Ui.bar(next.share)}`;
  }
  function period(r){
    const scale=Journal.weightAt(state(),Dates.today()),days=r.counted;
    return html`<b class="big">${effect(r.kg)}</b><span>${calories(r.calories)} في ${days===1?'يوم واحد':StreakView.daysOf(days)}</span>
      ${r.range==='weight'?html`<div class="stats">${Ui.stat('آخر وزن',Numbers.decimal(r.startWeight)+' كجم')}${Ui.stat('المتوقع الآن',Numbers.decimal(r.expectedWeight)+' كجم')}</div>`:
        r.range==='start'?html`<div class="stats">${Ui.stat('بدأت بـ',Numbers.decimal(r.startWeight)+' كجم')}${Ui.stat('الميزان الآن',Numbers.decimal(scale)+' كجم')}</div>`:''}
      ${r.range==='week'?'':kilo(r)}${r.missing?html`<small>${StreakView.days(r.missing)} بلا تسجيل كافٍ، ولم تُحسب.</small>`:''}<small>اليوم يُضاف بعد نهايته.</small>`;
  }
  function card(){
    const range=chosen(),r=Savings.report(state(),range);
    return html`<section class="card saved"><div class="between"><b>وفّرت كام؟</b>${Ui.button('كيف حسبناها؟',Actions.tap('savingsDetails'),'quiet small')}</div>
      <div class="segmented" role="group" aria-label="المدة">${Savings.ranges.map(id=>html`<button type="button" class="${id===range?'active':''}" ${Actions.tap('savingsRange',id)}>${labels[id]}</button>`)}</div>
      <div class="result">${r.counted?range==='today'?today(r):period(r):html`<b>${range==='today'?'لم تسجل أكلاً اليوم بعد':r.from===Dates.today()?'البداية اليوم':'لا توجد أيام مسجلة في هذه المدة'}</b><small>${range==='today'?'سجّل وجبة ليبدأ الحساب.':'اليوم يُضاف بعد نهايته.'}</small>${range==='today'?Ui.button('سجّل وجبة',Actions.tap('route','food'),'small'):''}`}</div>${Ui.button('لو تجاوزت هدفي، أزيد كم؟',Actions.tap('whatIf'),'quiet wide')}</section>`;
  }
  /** One line for the daily page. */
  function todayLine(){
    const r=Savings.report(state(),'today');
    return r.live.started?html`<button type="button" class="soft wide between effect" ${Actions.tap('todayEffect')}><span>لو وقفت أكل هنا</span><b>${effect(r.kg)}</b></button>`:'';
  }
  function details(){
    const c=Savings.lastComparison(state()),signed=v=>html`<bdi dir="ltr">${(v<=0?'−':'+')+Math.abs(v).toFixed(2)}</bdi> كجم`;
    Overlay.sheet('كيف حسبناها؟',html`<ul class="rules"><li>التوفير = ما حرقه جسمك − ما أكلته، وكل 7,700 سعرة تعادل كيلو تقريباً.</li>
        <li>أثر اليوم يقارن أكلك بحرق اليوم كاملاً، فلا يتغير إلا بأكل أو حركة تسجلها.</li><li>المدد الأطول تحسب الأيام المنتهية فقط.</li><li>الأيام بأقل من وجبتين لا تُحسب، حتى لا يظهر توفير غير حقيقي.</li><li>الميزان يتأثر بالماء والملح، فقد يختلف عن المتوقع أياماً.</li></ul>
      ${c?.counted?html`<h3>بين آخر وزنين</h3><div class="stats">${Ui.stat('المتوقع',signed(c.expected))}${Ui.stat('الميزان',signed(c.actual))}</div>
        <small>${c.days<14?'المدة قصيرة. المقارنة أدق بعد أسبوعين.':'لو الفرق كبير باستمرار، راجع كميات الزيت والمشروبات والوجبات غير المسجلة.'}</small>`:''}`);
  }
  function choose(range){state().savingsRange=range;Session.commit();Router.draw()}
  Actions.register({savingsDetails:details,savingsRange:choose,
    todayEffect(){state().savingsRange='today';Router.visit('journey','weight')}});
  return {card,todayLine,effect};
})();

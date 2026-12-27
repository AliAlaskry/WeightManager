// Where the day's protein came from, and what could complete it.
const ProteinView=(()=>{
  const state=()=>Session.state,w=Numbers.whole;
  function bar(e,k){
    return html`<button type="button" class="plain wide proteinBar" ${Actions.tap('proteinSources',k)}><span class="between"><small>البروتين · المصادر</small><small>${w(e.protein)} من ${w(e.proteinTarget)} جم</small></span>${Ui.bar(e.protein/e.proteinTarget)}</button>`;
  }
  function sheet(k){
    const e=Journal.energy(state(),k),rows=Protein.sources(state().days[k]),missing=Math.max(0,e.proteinTarget-e.protein);
    const ideas=k===Dates.today()?Protein.suggestions(state().foods,missing,Math.max(0,e.remaining),Portions.unitsFor):[];
    Overlay.sheet('مصادر البروتين · '+Dates.label(k),html`<div class="between"><b>${w(e.protein)} من ${w(e.proteinTarget)} جم</b><small>${missing>=1?'باقي '+w(missing)+' جم':'اكتمل هدف البروتين 👏'}</small></div>${Ui.bar(e.protein/e.proteinTarget)}
      ${rows.length?rows.map(r=>html`<div class="source"><div class="between"><span class="grow clip">${r.name} <small class="inline">${w(r.grams)} جم</small></span><b>${Numbers.decimal(r.protein)} جم · ${w(r.share*100)}%</b></div>${Ui.bar(r.share,'blue')}</div>`):Ui.empty('لم تسجل أكلاً في هذا اليوم.')}
      ${ideas.length?html`<h3>يكمّل الباقي في حدود سعراتك</h3>${ideas.map(s=>html`<button type="button" class="plain item" ${Actions.tap('logFood',s.food.id)}><span class="grow"><b>${s.food.name}</b><small>${s.label}</small></span><b>${w(s.protein)} جم</b><small>${w(s.calories)} سعرة</small></button>`)}`:''}`);
  }
  Actions.register({proteinSources:k=>sheet(typeof k==='string'?k:Router.view.date)});
  return {bar};
})();

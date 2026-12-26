// Goal rows shared by the day and achievements screens.
const GoalView=(()=>{
  function row(goal,k){
    const claim=Goals.claimOf(Session.state,goal,k),[done,target]=Goals.progress(Session.state,goal,k);
    const value=goal.period==='daily'&&['water'].includes(goal.id)?Numbers.quantity(done)+' / '+Numbers.quantity(target)+' لتر':
      target===1?'':Numbers.whole(Math.min(done,target))+' / '+Numbers.whole(target);
    return html`<div class="goal ${claim?'done':''}"><span class="tick" aria-hidden="true">${claim?icon('check'):''}</span>
      <div class="grow"><b>${goal.name}</b>${claim||goal.manual?'':Ui.bar(done/target)}</div>
      ${goal.manual?Ui.button(claim?'تراجع':'تم',Actions.tap('toggleGoal',goal.id,k),'small '+(claim?'soft':'')):value?html`<small dir="ltr">${value}</small>`:''}
      <small class="points" dir="ltr">+${claim?.xp??goal.xp}</small></div>`;
  }
  const list=(period,k)=>Goals.selected(Session.state,period).map(g=>row(g,k));
  function choose(){
    const chosen=new Set(Session.state.selectedChallenges);
    Overlay.sheet('اختر أهدافك',html`<form ${Actions.submit('saveGoals')}>${Object.entries(Goals.periodLabels).map(([period,label])=>html`
      <h3>${label}${period==='daily'?html` <small class="inline">حتى ${Goals.maxDaily} أهداف</small>`:''}</h3>
      ${Goals.catalogue.filter(g=>g.period===period).map(g=>html`<label class="check"><input type="checkbox" name="${g.id}" ${new Markup(chosen.has(g.id)?'checked':'')}>
        <span class="grow">${g.name}<small>${g.manual?'بتأكيدك':'تلقائي من سجلك'}</small></span><small class="points" dir="ltr">+${g.xp} XP</small></label>`)}`)}
      <button>حفظ الأهداف</button></form>`);
  }
  Actions.register({
    chooseGoals:choose,
    saveGoals(data){
      const ids=Goals.catalogue.filter(g=>g.id in data);
      if(ids.filter(g=>g.period==='daily').length>Goals.maxDaily){Overlay.notice('اختر '+Goals.maxDaily+' أهداف يومية على الأكثر');return}
      Changes.document(s=>{s.selectedChallenges=ids.map(g=>g.id)},'تم تحديث أهدافك');
    },
    toggleGoal(id,k){
      const result=Goals.toggle(Session.state,id,k);if(!result)return;
      const saved=Session.commit(k);Router.draw();
      Overlay.notice(!saved.ok?'تعذر الحفظ':result.done?'أحسنت! +'+result.goal.xp+' XP':'تم التراجع وخصم '+result.goal.xp+' XP');
    }
  });
  return {list};
})();

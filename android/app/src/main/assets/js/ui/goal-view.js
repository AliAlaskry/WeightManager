// Goal rows, adding a goal, and giving one up. Used by the daily page and the goals screen.
const GoalView=(()=>{
  const state=()=>Session.state;
  let shown='daily';
  const amount=(goal,value)=>['لتر','كم','ساعات'].includes(goal.unit)?Numbers.quantity(value):Numbers.whole(value);
  function measured(goal,k){
    const [done,target]=Goals.progress(state(),goal,k);
    return {share:done/target,text:target===1?'':html`${amount(goal,Math.min(done,target))} من ${amount(goal,target)} ${goal.unit}`};
  }
  const samePeriod=(goal,k)=>Goals.periodOf(goal,k).id===Goals.periodOf(goal,Dates.today()).id;
  function timeLeft(goal){
    const days=Goals.daysLeft(goal,Dates.today());
    return days===1?'ينتهي الليلة':'باقي '+StreakView.days(days);
  }
  /** The one button a goal offers at this moment, if any. */
  function action(goal,k,withQuit){
    const claim=Goals.claimOf(state(),goal,k);
    if(Goals.status(state(),goal,k)==='quit')return samePeriod(goal,k)?Ui.button('تراجع',Actions.tap('resumeGoal',goal.id),'small soft'):'';
    const confirm=goal.manual?Ui.button(claim?'تراجع':'تم',Actions.tap('toggleGoal',goal.id,k),'small '+(claim?'soft':'')):'';
    const giveUp=withQuit&&Goals.canQuit(state(),goal,k)&&samePeriod(goal,k)?Ui.button('استسلام',Actions.tap('quitGoal',goal.id),'small quiet'):'';
    return html`${confirm}${giveUp}`;
  }
  const look=(goal,k)=>Goals.claimOf(state(),goal,k)?'done':Goals.status(state(),goal,k)==='quit'?'quit':'';
  const tick=(goal,k)=>html`<span class="tick" aria-hidden="true">${look(goal,k)==='done'?icon('check'):''}</span>`;
  const points=(goal,k)=>Goals.claimOf(state(),goal,k)?.xp??goal.xp;

  /** One line; pressing the name opens the details, where the goal can be given up. */
  function brief(goal,k){
    const kind=look(goal,k),{share,text}=measured(goal,k);
    return html`<div class="goal ${kind}">${tick(goal,k)}<button type="button" class="plain grow" ${Actions.tap('goalDetails',goal.id,k)}><b>${goal.name}</b>${kind||goal.manual?'':Ui.bar(share)}</button>
      ${kind==='quit'?html`<small>استسلمت</small>`:html`${goal.manual?'':html`<small>${text}</small>`}<small class="points" dir="ltr">+${points(goal,k)}</small>`}${action(goal,k,false)}</div>`;
  }
  function full(goal,k){
    const kind=look(goal,k),{share,text}=measured(goal,k);
    return html`<div class="goal full ${kind}">${tick(goal,k)}<div class="grow"><b>${goal.name}</b>${kind||goal.manual?'':Ui.bar(share)}
      <small>${kind==='done'?html`تحقق · +${StreakView.points(points(goal,k))}`:kind==='quit'?html`استسلمت · ${timeLeft(goal)}`:html`${text}${text&&goal.unit?' · ':''}+${StreakView.points(goal.xp)}`}</small></div>${action(goal,k,true)}</div>`;
  }
  const list=(period,k,row=brief)=>Goals.listed(state(),period,k).map(g=>row(g,k));
  const addButton=(period,kind)=>Ui.button('+ إضافة هدف',Actions.tap('addGoal',period),kind);

  function page(){
    const rows=list(shown,Dates.today(),full);
    return html`<div class="segmented periods" role="group" aria-label="مدة الأهداف">${Object.entries(Goals.periodLabels).map(([id,label])=>
        html`<button type="button" class="${id===shown?'active':''}" ${Actions.tap('showGoals',id)}>${label}</button>`)}</div>
      <section class="card goals"><small class="center">${timeLeft({period:shown})}</small>${rows.length?rows:Ui.empty('لا توجد أهداف هنا.')}</section>
      ${addButton(shown,'wide')}<p class="muted center">أهدافك تتجدد تلقائياً مع كل يوم أو أسبوع أو شهر.</p>`;
  }
  function details(id,k){
    const goal=Goals.find(id),{share,text}=measured(goal,k),kind=look(goal,k),current=samePeriod(goal,k);
    Overlay.sheet(goal.name,html`<div class="between"><b>${kind==='done'?'تحقق 👏':kind==='quit'?'استسلمت في هذا الهدف':goal.manual?'بتأكيدك':html`${text}`}</b><b class="points">+${StreakView.points(points(goal,k))}</b></div>
      ${goal.manual?'':Ui.bar(share)}<p class="muted">${kind==='quit'?'لو تراجعت يكمل من وقته الأصلي، وكل ما سجلته يُحسب.':goal.manual?'اضغط «تم» عندما تنجزه.':'يُحسب تلقائياً من سجلك.'}${current?' '+timeLeft(goal)+'.':''}</p>
      <div class="row end">${action(goal,k,true)}</div>`);
  }
  function add(period){
    const today=Dates.today(),full=Goals.isFull(state(),period,today),choices=Goals.available(state(),period,today);
    Overlay.sheet('إضافة هدف',html`<div class="chips" role="group" aria-label="مدة الهدف">${Object.entries(Goals.periodLabels).map(([id,label])=>
        html`<button type="button" class="${id===period?'active':''}" ${Actions.tap('addGoal',id)}>${label}</button>`)}</div>
      ${full?html`<p class="tip">عندك ${Goals.limits[period]} أهداف هنا، وهذا يكفي. تقدر تستسلم في واحد لتضيف غيره.</p>`:
        choices.length?choices.map(g=>html`<button type="button" class="plain item" ${Actions.tap('pickGoal',g.id)}><span class="grow"><b>${g.name}</b><small>${g.manual?'بتأكيدك':'تلقائي من سجلك'}</small></span>
          <small class="points">+${StreakView.points(g.xp)}</small>${icon('plus')}</button>`):Ui.empty('أضفت كل الأهداف المتاحة.')}`);
  }
  /** Goal edits share one path, so a refused edit never reports success. */
  function change(edit,id,message){
    const today=Dates.today();let changed=false;
    Changes.document(s=>{changed=edit(s,id,today)},()=>changed?message:'هذا الهدف تغيّر، راجعه مرة أخرى');
  }
  Actions.register({
    addGoal:add,goalDetails:details,showGoals(period){shown=period;Router.draw()},
    pickGoal:id=>change(Goals.add,id,'أضفنا هدفك، بالتوفيق'),
    quitGoal:id=>change(Goals.quit,id,'ولا يهمك. تقدر تتراجع قبل ما ينتهي وقته'),
    resumeGoal:id=>change(Goals.resume,id,'رجع هدفك من وقته الأصلي 💪'),
    toggleGoal(id,k){
      Session.reloadIfChanged();
      const result=Goals.toggle(state(),id,k);if(!result)return;
      const saved=Session.commit(k);Overlay.close();Router.draw();
      Overlay.notice(!saved.ok?'تعذر الحفظ':result.done?'أحسنت! +'+StreakView.points(result.goal.xp):'تم التراجع وخصم '+StreakView.points(result.goal.xp));
    }
  });
  return {list,page,addButton};
})();

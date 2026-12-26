// The journey: weight and savings, calendar, achievements.
const JourneyPage=(()=>{
  const state=()=>Session.state;
  let month=Dates.today().slice(0,7);
  const readingDate=k=>Dates.format(k,{day:'numeric',month:'short',year:k.slice(0,4)===Dates.today().slice(0,4)?undefined:'numeric'});

  function chart(points,target){
    if(points.length<2)return Ui.empty('سجّل وزنين على الأقل ليظهر الاتجاه.');
    const values=points.flatMap(p=>[p.weight,p.average]),low=Math.min(...values)-0.5,high=Math.max(...values)+0.5;
    const span=Math.max(1,Dates.between(points[0].date,points.at(-1).date));
    const x=p=>10+Dates.between(points[0].date,p.date)/span*300,y=v=>110-(v-low)/(high-low)*100;
    return html`<svg class="chart" viewBox="0 0 320 120" role="img" aria-label="الوزن ومتوسط 7 أيام">
      ${target>=low&&target<=high?html`<line x1="10" x2="310" y1="${y(target)}" y2="${y(target)}"/>`:''}
      ${points.map(p=>html`<circle cx="${x(p).toFixed(1)}" cy="${y(p.weight).toFixed(1)}" r="2.6"/>`)}
      <polyline points="${points.map(p=>x(p).toFixed(1)+','+y(p.average).toFixed(1)).join(' ')}"/></svg>
      <div class="between" dir="ltr">${[points[0],points.at(-1)].map(p=>html`<small dir="rtl"><b>${Numbers.decimal(p.average)} كجم</b> · ${readingDate(p.date)}</small>`)}</div><small>الخط متوسط 7 أيام، والنقاط قراءات الميزان.</small>`;
  }
  function savingsCard(){
    const readings=Journal.readings(state()),last=readings.at(-1);
    if(!last)return html`<section class="card saved"><b>وفّرت كام؟</b><small>سجّل وزنك مرة لنحسب أثر التزامك منه.</small></section>`;
    const from=readings.some(r=>r.date===state().savingsFrom)?state().savingsFrom:last.date,s=Savings.since(state(),from);
    const positive=s.calories>=0;
    return html`<button type="button" class="card saved" ${Actions.tap('savingsDetails')}><small>منذ وزن ${readingDate(from)}</small>
      ${s.counted?html`<b class="big">${positive?'وفّرت':'زيادة'} ${Numbers.whole(Math.abs(s.calories))} سعرة</b><span>≈ ${Math.abs(s.kg).toFixed(2)} كجم ${positive?'أقل':'أكثر'}</span>
        <small>من ${s.counted===1?'يوم مسجل':StreakView.days(s.counted)+' مسجلة'}${s.days>s.counted?'، و'+(s.days-s.counted)+' غير مسجلة لم تُحسب':''}</small>`:
        html`<b>يبدأ الحساب بعد انتهاء اليوم</b><small>وكل يوم مسجل يضيف لتوفيرك.</small>`}</button>`;
  }
  function savingsDetails(){
    const c=Savings.lastComparison(state()),readings=Journal.readings(state()).reverse(),from=state().savingsFrom||readings[0].date;
    Overlay.sheet('أثر التزامك على الوزن',html`<p class="muted">التوفير = الحرق المتوقع − ما أكلته. كل 7,700 سعرة تعادل كيلو تقريباً.</p>
      ${c?.counted?html`<h3>بين آخر وزنين</h3><div class="stats">${Ui.stat('المتوقع',html`<bdi dir="ltr">${(c.expected<=0?'−':'+')+Math.abs(c.expected).toFixed(2)}</bdi> كجم`)}
        ${Ui.stat('الميزان',html`<bdi dir="ltr">${(c.actual<=0?'−':'+')+Math.abs(c.actual).toFixed(2)}</bdi> كجم`)}</div>
        <small>${c.days<14?'المدة قصيرة، والماء والملح يغيّران الميزان. المقارنة أدق بعد أسبوعين.':'لو الفرق كبير باستمرار، راجع كميات الزيت والمشروبات والوجبات غير المسجلة.'}</small>`:''}
      <form ${Actions.submit('saveSavingsFrom')}>${Fields.select('from','احسب منذ وزن',readings.slice(0,60).map((r,i)=>[r.date,(i?'':'الأخير · ')+Dates.format(r.date,{day:'numeric',month:'long'})+' · '+Numbers.decimal(r.weight)+' كجم']),from)}<button>حفظ</button></form>`);
  }
  function weight(){
    const s=state().settings,now=Journal.weightAt(state(),Dates.today()),change=now-s.weight,readings=Journal.readings(state());
    const share=s.target&&s.weight>s.target?(s.weight-now)/(s.weight-s.target):0;
    return html`<section class="card"><div class="between"><div><small>وزنك الآن</small><b class="big">${Numbers.decimal(now)} كجم</b></div>${Ui.button('سجّل وزنك',Actions.tap('route','weight'),'small')}</div>
      <p class="between"><small>من البداية <bdi dir="ltr">${(change>0?'+':change<0?'−':'')+Math.abs(change).toFixed(1)}</bdi> كجم</small>${s.target?html`<small>الهدف ${Numbers.decimal(s.target)} كجم</small>`:''}</p>${s.target?Ui.bar(share):''}</section>
      ${savingsCard()}<section class="card">${chart(Body.trend(readings),s.target)}</section>
      ${readings.length?Ui.button('كل القراءات',Actions.tap('allReadings'),'quiet wide'):''}`;
  }
  const marks={within:'داخل الهدف',logged:'مسجل',calm:'شعلة هادئة',shield:'درع',missed:'فائت',sick:'مرض'};
  function calendar(){
    const first=month+'-01',last=Dates.monthEnd(first),today=Dates.today(),offset=(Dates.at(first).getDay()+1)%7,found=Session.streak.marks;
    return html`<section class="card noSwipe"><div class="between">${Ui.iconButton('back','الشهر السابق',Actions.tap('shiftMonth',-1),'quiet')}<b>${Dates.format(first,{month:'long',year:'numeric'})}</b>
      <button type="button" class="round quiet" aria-label="الشهر التالي" ${new Markup(last>=today?'disabled':'')} ${Actions.tap('shiftMonth',1)}>${icon('forward')}</button></div>
      <div class="calendar">${['س','ح','ن','ث','ر','خ','ج'].map(d=>html`<small>${d}</small>`)}${Array.from({length:offset},()=>html`<span></span>`)}
      ${Dates.range(first,last).map(k=>{const mark=found.get(k)||'';return html`<button type="button" class="${mark} ${k===today?'today':''}" aria-label="${Dates.format(k,{day:'numeric',month:'long'})} ${marks[mark]||''}"
        ${new Markup(k>today?'disabled':'')} ${Actions.tap('openDay',k)}>${Number(k.slice(8))}</button>`})}</div>
      <div class="legend">${Object.entries(marks).map(([id,label])=>html`<span><i class="${id}"></i>${label}</span>`)}</div></section>${week()}`;
  }
  function week(){
    const today=Dates.today(),days=Dates.range(Dates.shift(today,-6),today).map(k=>Streak.assess(state(),k)),pattern=Coach.pattern(state(),today);
    return html`<section class="card"><h3>آخر 7 أيام</h3><div class="stats three">${Ui.stat('أيام مسجلة',days.filter(d=>d.logged).length)}${Ui.stat('داخل الهدف',days.filter(d=>d.within).length)}
      ${Ui.stat('دقائق حركة',Numbers.whole(Dates.range(Dates.shift(today,-6),today).reduce((s,k)=>s+(Journal.energy(state(),k)?.minutes||0),0)))}</div>
      ${pattern?html`<p class="tip"><b>ملاحظة تساعدك:</b> ${pattern.text}</p>`:''}</section>`;
  }
  function awards(){
    const s=Session.streak,today=Dates.today(),runs=s.runs.slice().reverse().filter(r=>r.count);
    return html`<section class="card"><div class="stats three">${Ui.stat('أفضل سلسلة',StreakView.days(s.best.count))}${Ui.stat('أفضل XP لسلسلة',Numbers.whole(s.best.xp))}${Ui.stat('كل XP',Numbers.whole(s.totalXp))}</div></section>
      <section class="card goals"><div class="between"><h3>هذا الأسبوع</h3>${Ui.button('اختيار الأهداف',Actions.tap('chooseGoals'),'quiet small')}</div>${GoalView.list('weekly',today)}<h3>هذا الشهر</h3>${GoalView.list('monthly',today)}</section>
      ${runs.length?Ui.button('سجل السلاسل',Actions.tap('allRuns'),'quiet wide'):''}`;
  }
  function allRuns(){
    Overlay.sheet('سجل السلاسل',Session.streak.runs.slice().reverse().filter(r=>r.count).map(r=>html`<div class="item"><span class="grow"><b>${StreakView.days(r.count)}</b>
      <small>${Dates.format(r.start,{day:'numeric',month:'short'})} – ${Dates.format(r.end,{day:'numeric',month:'short'})}${r.shieldsUsed?' · دروع '+r.shieldsUsed:''}</small></span><b>${Numbers.whole(r.xp)} XP</b></div>`));
  }
  const views={weight,calendar,awards};
  Router.register('journey',{sections:[['weight','الوزن','weight'],['calendar','التقويم','calendar'],['awards','الإنجازات','award']],render:view=>views[view.section]()});
  Actions.register({savingsDetails,allRuns,
    saveSavingsFrom:data=>Changes.document(s=>{const last=Journal.readings(s).at(-1)?.date;if(data.from===last)delete s.savingsFrom;else s.savingsFrom=data.from},'تم التحديث'),
    allReadings:()=>Overlay.sheet('قراءات الوزن',Journal.readings(state()).reverse().map(r=>html`<div class="item"><span class="grow">${Dates.format(r.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span><b>${Numbers.decimal(r.weight)}</b></div>`)),
    shiftMonth(step){const d=Dates.at(month+'-01');d.setMonth(d.getMonth()+step);month=Dates.key(d).slice(0,7);Router.draw()},
    openDay(k){Router.view.date=k;Router.go('day','food')}});
})();

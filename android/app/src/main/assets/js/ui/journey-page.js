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
  const weightButton=()=>Ui.button(Numbers.parse(state().days[Dates.today()]?.weight)?'تعديل وزن اليوم':'سجّل وزن اليوم',Actions.tap('route','weight'),'small');
  function weight(){
    const s=state().settings,now=Journal.weightAt(state(),Dates.today()),change=now-s.weight,readings=Journal.readings(state());
    const share=s.target&&s.weight>s.target?(s.weight-now)/(s.weight-s.target):0;
    return html`<section class="card"><div class="between"><div><small>وزنك الآن</small><b class="big">${Numbers.decimal(now)} كجم</b></div>${weightButton()}</div>
      <p class="between"><small>من البداية <bdi dir="ltr">${(change>0?'+':change<0?'−':'')+Math.abs(change).toFixed(1)}</bdi> كجم</small>${s.target?html`<small>الهدف ${Numbers.decimal(s.target)} كجم</small>`:''}</p>${s.target?Ui.bar(share):''}</section>
      ${SavingsView.card()}<section class="card">${chart(Body.trend(readings),s.target)}</section>
      ${Ui.button('كل القراءات',Actions.tap('allReadings'),'quiet wide')}`;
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
    const s=Session.streak,runs=s.runs.slice().reverse().filter(r=>r.count);
    return html`<section class="card"><div class="stats three">${Ui.stat('سلسلتك الآن',StreakView.days(s.count))}${Ui.stat('أفضل سلسلة',StreakView.days(s.best.count))}${Ui.stat('المحطة القادمة',StreakView.days(Streak.nextMilestone(s.count)))}</div></section>
      <section class="card total"><small>نقاطك</small><b class="big">${StreakView.points(s.totalXp)}</b><small>كل ما كسبته من أول يوم، من تسجيل أيامك وأهدافك.</small></section>
      ${runs.length?html`<section class="card list"><h3>سجل السلاسل</h3>${runs.slice(0,4).map(run)}</section>`:''}
      ${runs.length>4?Ui.button('كل السلاسل',Actions.tap('allRuns'),'quiet wide'):''}`;
  }
  const run=r=>html`<div class="item"><span class="grow"><b>${StreakView.days(r.count)}</b>
      <small>${Dates.format(r.start,{day:'numeric',month:'short'})} – ${Dates.format(r.end,{day:'numeric',month:'short'})}${r.shieldsUsed?' · دروع '+r.shieldsUsed:''}</small></span><b>${StreakView.points(r.xp)}</b></div>`;
  const allRuns=()=>Overlay.sheet('سجل السلاسل',Session.streak.runs.slice().reverse().filter(r=>r.count).map(run));
  function allReadings(){
    const row=(label,weight,action='')=>html`<div class="item"><span class="grow">${label}</span><b>${Numbers.decimal(weight)}</b>${action}</div>`;
    Overlay.sheet('قراءات الوزن',html`${Journal.readings(state()).reverse().map(r=>row(Dates.format(r.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),r.weight))}
      ${row('وزن البداية',state().settings.weight,Ui.button('تصحيح',Actions.tap('editStartWeight'),'soft small'))}`);
  }
  const editStartWeight=()=>Overlay.sheet('وزن البداية',html`<form ${Actions.submit('saveStartWeight')}>${Fields.number('value','وزنك يوم بدأت (كجم)',state().settings.weight,{min:30,max:350,step:0.1,required:true})}<button>حفظ</button></form>`);
  const views={weight,goals:GoalView.page,calendar,awards};
  Router.register('journey',{sections:[['weight','الوزن','weight'],['goals','الأهداف','goal'],['calendar','التقويم','calendar'],['awards','الإنجازات','award']],live:view=>view.section==='weight',render:view=>views[view.section]()});
  Actions.register({allRuns,allReadings,editStartWeight,
    saveStartWeight:data=>Changes.document(s=>{s.settings.weight=Numbers.parse(data.value)},'تم تصحيح وزن البداية'),
    shiftMonth(step){const d=Dates.at(month+'-01');d.setMonth(d.getMonth()+step);month=Dates.key(d).slice(0,7);Router.draw()},
    openDay(k){Router.view.date=k;Router.visit('day','food')}});
})();

// Local, explainable coaching and goal streaks.
function logKinds(d){
  if(!d)return 0;
  return [d.meals?.some(m=>m.items?.length),d.activities?.length>0,
    n(d.weight)>0||n(d.waist)>0,n(d.water)>0,n(d.sleep)>0].filter(Boolean).length;
}
function logStatus(d){const k=logKinds(d);return k>=2?'complete':k?'partial':'empty'}
function ensureEngagement(){
  if(!state.engagement)state.engagement={};
  if(!Array.isArray(state.engagement.goalRewarded))state.engagement.goalRewarded=[];
}
function engagementStats(){
  const dates=Object.keys(state.days).filter(k=>k<=today()&&goalStatus(state.days[k])==='achieved').sort();
  let streak=0;const d=new Date(today()+'T12:00:00');
  const current=goalStatus(state.days[today()]);
  if(!dates.includes(dateKey(d))){
    if(['over','review'].includes(current))return {days:dates.length,streak:0,points:dates.length*10,level:Math.floor(dates.length/7)+1};
    d.setDate(d.getDate()-1);
  }
  const set=new Set(dates);while(set.has(dateKey(d))){streak++;d.setDate(d.getDate()-1)}
  const points=dates.length*10;
  return {days:dates.length,streak,points,level:Math.floor(dates.length/7)+1};
}
function bestGoalStreak(){
  const dates=Object.keys(state.days).filter(k=>k<=today()&&goalStatus(state.days[k])==='achieved').sort();
  let best=0,run=0,previous='';
  for(const k of dates){
    const next=new Date(previous+'T12:00:00');next.setDate(next.getDate()+1);
    run=previous&&dateKey(next)===k?run+1:1;best=Math.max(best,run);previous=k;
  }
  return best;
}
function personalLevelCard(){
  const s=engagementStats(),best=bestGoalStreak(),remaining=7-s.days%7;
  return '<section class="coachCard motivationHero"><div class="coachSpark" aria-hidden="true">🔥</div><div><small>تحديك الشخصي</small>'+
    '<h2>'+fmt(s.streak)+' يوم استمرارية</h2><p>المستوى '+fmt(s.level)+' · '+fmt(s.points)+' نقطة</p></div>'+
    '<div class="coachFoot"><span>أفضل استمرارية '+fmt(best)+' يوم</span><span>'+fmt(s.days)+' يوم هدف محقق</span></div>'+
    '<div class="levelTrack"><i style="width:'+(s.days%7/7*100)+'%"></i></div>'+
    '<small class="levelHint">متبقٍ '+fmt(remaining)+' يوم هدف للمستوى التالي</small></section>';
}
function todayCoachNote(d){
  const c=coachFor(d,returningToLog());
  const g=dayGoal(d),over=g.status!=='review'&&g.status!=='empty'&&g.remaining<0;
  const returning=!logKinds(d)&&returningToLog();
  let options='';
  if(over){
    options='<div class="coachOptions"><small>أثر مشي متوسط إضافي تقريبياً</small><div class="actions">'+[5,10,15].map(m=>{
      const burn=movementValues(m,'time','normal',n(latest())).burn;
      const left=Math.max(0,-g.remaining-burn);
      return btn(fmt(m)+' د · '+fmt(burn)+' سعرة<small>'+(left>0?'يبقى '+fmt(left):'داخل الهدف')+'</small>','quickWalk('+m+')','secondary');
    }).join('')+'</div><small>اختر ما يناسبك. لا تحتاج لتعويض كل الفرق بالتمرين.</small></div>';
  }else if(returning)options='<p class="muted">ابدأ من اليوم بوجبة واحدة، وسنحسب الباقي معاً.</p>';
  return '<section class="todayCoachNote"><div><small>مساعدك الشخصي</small><b>'+esc(c.title)+'</b><p>'+esc(c.text)+'</p></div>'+
    (over?'':btn(esc(c.action),"coachAction('"+c.route+"')",'quiet'))+options+'</section>';
}
function returningToLog(){
  const recent=new Set(recentKeys(3));
  return Object.keys(state.days).some(k=>k<today()&&logKinds(state.days[k])>0)&&
    !Object.keys(state.days).some(k=>recent.has(k)&&logKinds(state.days[k])>0);
}
function coachFor(d,returning=false){
  const foodLogged=!!d?.meals?.some(m=>m.items?.length);
  const g=dayGoal(d);
  if(!foodLogged)return {title:returning?'أهلاً بعودتك':'ابدأ بوجبتك',text:'سجّل طعامك لنحسب المتبقي من هدفك.',route:'food',action:'سجل وجبة'};
  if(g.status==='achieved')return {title:'أحسنت، هدف اليوم تحقق',text:'استمر على نفس النهج المريح لك.',route:'summary',action:'عرض الملخص'};
  if(g.status==='review')return {title:'راجع سجل الطعام',text:'الكمية المسجلة قليلة جداً مقارنة بالهدف. تأكد من اكتمالها وتناول ما يكفيك.',route:'food',action:'تسجيل طعام'};
  if(g.remaining<0){
    return {title:'لنراجع هدف اليوم',text:'أنت أعلى من هدف الطعام مع الحركة بنحو '+fmt(-g.remaining)+' سعرة. يمكنك اختيار حركة مريحة أو متابعة خطتك المعتادة غداً.',route:'move',action:'سجل حركة'};
  }
  return {title:'أنت داخل هدفك حتى الآن',text:'متبقٍ نحو '+fmt(g.remaining)+' سعرة من هدف اليوم. سجّل باقي وجباتك أولاً بأول.',route:'finish',action:'إنهاء تسجيل اليوم'};
}
function updateEngagement(){
  ensureEngagement();invalidateGoalClose();
  if(selected!==today()||goalStatus(state.days[today()])!=='achieved'||state.engagement.goalRewarded.includes(today()))return;
  state.engagement.goalRewarded.push(today());
  setTimeout(()=>celebrate(),250);
}
function celebrate(){
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){notice('أحسنت، حققت هدف اليوم');return}
  const el=document.createElement('div');el.className='celebration';el.setAttribute('role','status');
  el.innerHTML='<span>✦</span><b>أحسنت!</b><small>حققت هدف الطاقة اليوم</small>';
  document.body.append(el);setTimeout(()=>el.remove(),2400);
}
function openInbox(){
  const c=coachFor(state.days[today()],returningToLog());
  state.inboxSeen=today();save();
  document.querySelector('#inboxButton')?.classList?.remove('unread');
  sheet('رسائل الرفيق','<div class="inboxMessage"><small>اقتراح اليوم</small><h2>'+c.title+'</h2><p>'+c.text+'</p></div>'+
    btn(c.action,"closeSheet();selected=today();go('today');coachAction('"+c.route+"')",'primary')+
    '<p class="muted">تظهر الاقتراحات من سجلك المحلي. يمكنك ضبط التذكير من الإعدادات.</p>');
}
function coachAction(route){
  if(route==='food')quickFood();else if(route==='water')openDaily('water');else if(route==='move')openMove();
  else if(route==='finish')finishDay();else {expanded.add('energy');render();jump('summarySection')}
}
let calendarMonth=today().slice(0,7);
function shiftMonth(delta){
  const d=new Date(calendarMonth+'-01T12:00:00');d.setMonth(d.getMonth()+delta);calendarMonth=dateKey(d).slice(0,7);render();
}
function openCalendarDay(k){if(k>today())return;selected=k;expanded.clear();go('today')}
function calendarCard(){
  const first=new Date(calendarMonth+'-01T12:00:00'),count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  const offset=(first.getDay()+1)%7; // Saturday starts the week
  let cells=Array.from({length:offset},()=>'<span></span>').join('');
  for(let i=1;i<=count;i++){
    const k=calendarMonth+'-'+String(i).padStart(2,'0'),status=k>today()?'future':goalStatus(state.days[k]);
    cells+='<button class="calDay '+status+(k===today()?' current':'')+'" '+(k>today()?'disabled':'onclick="openCalendarDay(\''+k+'\')"')+
      ' aria-label="'+esc(k)+' '+({achieved:'حقق الهدف',over:'أعلى من الهدف',review:'يحتاج مراجعة',pending:'غير مؤكد',empty:'بلا تسجيل',future:'يوم قادم'}[status])+'">'+fmt(i)+'</button>';
  }
  return '<section class="card"><div class="sectionHead"><h2>تقويم الاستمرارية</h2></div><div class="calendarHead">'+
    btn('‹','shiftMonth(-1)','quiet')+'<b>'+first.toLocaleDateString('ar-EG',{month:'long',year:'numeric'})+'</b>'+
    btn('›','shiftMonth(1)','quiet')+'</div><div class="calendarGrid">'+
    ['س','ح','ن','ث','ر','خ','ج'].map(x=>'<small>'+x+'</small>').join('')+cells+'</div>'+
    '<div class="calendarLegend"><span><i class="achieved"></i>حقق الهدف</span><span><i class="over"></i>أعلى من الهدف</span>'+
    '<span><i class="review"></i>مراجعة</span><span><i class="pending"></i>غير مؤكد</span><span><i class="empty"></i>بلا تسجيل</span></div>'+
    '<p class="muted">تُحسب الاستمرارية عند تأكيد اكتمال الطعام وتحقيق الهدف التقديري. يمكنك فتح أي يوم سابق لتحديثه.</p></section>';
}

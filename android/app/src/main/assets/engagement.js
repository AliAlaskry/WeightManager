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
  const runs=streakRuns(),active=activeStreak(runs);
  const todayCredits=state.challengeClaims.filter(c=>c.date===today()).reduce((s,c)=>s+n(c.xp),0);
  const todayXp=pausedOn(today())?0:(goalStatus(state.days[today()])==='achieved'?goalXp:0)+todayCredits;
  return {days:runs.reduce((s,r)=>s+r.dates.length,0),streak:active?.dates.length||0,
    streakXp:active?.xp||0,todayXp,totalXp:runs.reduce((s,r)=>s+r.dates.length*goalXp,0)+
      state.challengeClaims.reduce((s,c)=>s+n(c.xp),0),restDays:active?.grace.length||0,paused:pausedOn(today())};
}
function bestStreakStats(){
  const runs=streakRuns();
  return {days:Math.max(0,...runs.map(r=>r.dates.length)),xp:Math.max(0,...runs.map(r=>r.xp))};
}
function personalStreakCard(){
  const s=engagementStats(),best=bestStreakStats();
  return '<section class="coachCard motivationHero"><div class="coachSpark" aria-hidden="true">🔥</div><div><small>تحديك الشخصي</small>'+
    '<h2>'+fmt(s.streak)+' يوم استمرارية</h2><p>'+fmt(s.streakXp)+' XP خلال السلسلة الحالية</p></div>'+
    '<div class="coachFoot"><span>أفضل استمرارية '+fmt(best.days)+' يوم</span><span>أفضل سلسلة '+fmt(best.xp)+' XP</span></div>'+
    '<small class="streakHint">'+(s.paused?'الاستمرارية متوقفة مؤقتاً':'أيام راحة مرنة في السلسلة '+fmt(s.restDays))+
    ' · XP اليوم '+fmt(s.todayXp)+'</small><small class="streakHint">إجمالي XP المحفوظ '+fmt(s.totalXp)+'</small>'+
    btn(openPause()?'استئناف الاستمرارية':'إيقاف مؤقت','pauseSheet()','quiet')+'</section>';
}
function streakHistoryCard(){
  const runs=streakRuns().slice().reverse();
  const rows=runs.map(r=>'<div class="listRow"><div><b>'+fmt(r.dates.length)+' يوم إنجاز</b><small>'+
    esc(r.dates[0])+' · '+esc(r.dates.at(-1))+' · راحة '+fmt(r.grace.length)+'</small></div><b>'+fmt(r.xp)+' XP</b></div>');
  return '<section class="card"><h2>سجل السلاسل</h2>'+(rows.length?rows.slice(0,3).join('')+
    (rows.length>3?disclosure('streakHistory','كل السلاسل',rows.slice(3).join(''),'disclosure'):''):
    '<p class="muted">ستظهر سلاسلك هنا بعد تحقيق هدف الطاقة.</p>')+'</section>';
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
  if(selected!==today()||pausedOn(today())||goalStatus(state.days[today()])!=='achieved'||state.engagement.goalRewarded.includes(today()))return;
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
  const grace=new Set(streakRuns().flatMap(r=>r.grace));
  for(let i=1;i<=count;i++){
    const k=calendarMonth+'-'+String(i).padStart(2,'0'),status=pausedOn(k)?'paused':k>today()?'future':grace.has(k)?'grace':goalStatus(state.days[k]);
    cells+='<button class="calDay '+status+(k===today()?' current':'')+'" '+(k>today()?'disabled':'onclick="openCalendarDay(\''+k+'\')"')+
      ' aria-label="'+esc(k)+' '+({achieved:'حقق الهدف',over:'أعلى من الهدف',review:'يحتاج مراجعة',pending:'غير مؤكد',empty:'بلا تسجيل',future:'يوم قادم',grace:'راحة مرنة',paused:'توقف مؤقت'}[status])+'">'+fmt(i)+'</button>';
  }
  return '<section class="card"><div class="sectionHead"><h2>تقويم الاستمرارية</h2></div><div class="calendarHead">'+
    btn('‹','shiftMonth(-1)','quiet')+'<b>'+first.toLocaleDateString('ar-EG-u-nu-latn',{month:'long',year:'numeric'})+'</b>'+
    btn('›','shiftMonth(1)','quiet')+'</div><div class="calendarGrid">'+
    ['س','ح','ن','ث','ر','خ','ج'].map(x=>'<small>'+x+'</small>').join('')+cells+'</div>'+
    '<div class="calendarLegend"><span><i class="achieved"></i>حقق الهدف</span><span><i class="over"></i>أعلى من الهدف</span>'+
    '<span><i class="review"></i>مراجعة</span><span><i class="pending"></i>غير مؤكد</span><span><i class="empty"></i>بلا تسجيل</span>'+
    '<span><i class="grace"></i>راحة مرنة</span><span><i class="paused"></i>توقف مؤقت</span></div>'+
    '<p class="muted">يوم راحة تلقائي واحد لكل 7 أيام، عند العودة لتحقيق الهدف. يمكنك فتح يوم سابق لتحديثه.</p></section>';
}

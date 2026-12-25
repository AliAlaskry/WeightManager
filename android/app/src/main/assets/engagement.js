// Local, explainable feedback. Rewards recognize recording, never weight loss or restriction.
function logKinds(d){
  if(!d)return 0;
  return [d.meals?.some(m=>m.items?.length),d.activities?.length>0,
    n(d.weight)>0||n(d.waist)>0,n(d.water)>0,n(d.sleep)>0].filter(Boolean).length;
}
function logStatus(d){const k=logKinds(d);return k>=2?'complete':k?'partial':'empty'}
function ensureEngagement(){
  if(!state.engagement||!Array.isArray(state.engagement.rewarded))
    state.engagement={rewarded:Object.keys(state.days).filter(k=>logStatus(state.days[k])==='complete')};
}
function engagementStats(){
  const dates=Object.keys(state.days).filter(k=>logKinds(state.days[k])>0&&k<=today()).sort();
  const complete=dates.filter(k=>logStatus(state.days[k])==='complete');
  let streak=0;const d=new Date(today()+'T12:00:00');
  if(!dates.includes(dateKey(d)))d.setDate(d.getDate()-1);
  const set=new Set(dates);while(set.has(dateKey(d))){streak++;d.setDate(d.getDate()-1)}
  const points=dates.length*10+complete.length*10;
  return {days:dates.length,complete:complete.length,streak,points,level:Math.floor(points/100)+1};
}
function coachFor(d,returning=false){
  const foodLogged=!!d?.meals?.some(m=>m.items?.length);
  if(!logKinds(d))return {title:returning?'أهلاً بعودتك':'ابدأ بخطوة صغيرة',text:'سجّل وجبة أو وزناً عندما يناسبك.',route:'food',action:'سجل وجبة'};
  if(logStatus(d)==='complete')return {title:'يوم موثّق',text:'سجلت أكثر من جانب اليوم. خذ يومك بهدوء.',route:'summary',action:'عرض الملخص'};
  if(!foodLogged)return {title:'خطوة لطيفة اليوم',text:'سجّل وجبة لتتضح صورة يومك.',route:'food',action:'سجل وجبة'};
  return {title:'بداية موفقة',text:'يمكنك إضافة الماء أو النوم أو الحركة أو قياس إن رغبت.',route:'water',action:'سجل الماء'};
}
function updateEngagement(){
  ensureEngagement();
  if(selected!==today()||logStatus(state.days[today()])!=='complete'||state.engagement.rewarded.includes(today()))return;
  state.engagement.rewarded.push(today());
  setTimeout(()=>celebrate(),250);
}
function celebrate(){
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){notice('أحسنت، اكتمل تسجيل جانبين اليوم');return}
  const el=document.createElement('div');el.className='celebration';el.setAttribute('role','status');
  el.innerHTML='<span>✦</span><b>أحسنت!</b><small>اكتمل تسجيل جانبين اليوم</small>';
  document.body.append(el);setTimeout(()=>el.remove(),2400);
}
function coachCard(d){
  const returning=Object.keys(state.days).some(k=>k<today()&&logKinds(state.days[k])>0);
  const c=coachFor(d,returning),s=engagementStats();
  return '<section class="coachCard"><div class="coachSpark" aria-hidden="true">✦</div><div><small>رفيقك اليوم</small><h2>'+c.title+
    '</h2><p>'+c.text+'</p></div>'+btn(c.action,"coachAction('"+c.route+"')",'coachButton')+
    '<div class="coachFoot"><span>المستوى '+fmt(s.level)+'</span><span>'+fmt(s.points)+' نقطة</span><span>استمرارية '+fmt(s.streak)+' يوم</span></div>'+
    '<div class="levelTrack"><i style="width:'+(s.points%100)+'%"></i></div></section>';
}
function openInbox(){
  const c=coachFor(state.days[today()],Object.keys(state.days).some(k=>k<today()&&logKinds(state.days[k])>0));
  state.inboxSeen=today();save();
  document.querySelector('#inboxButton')?.classList?.remove('unread');
  sheet('رسائل الرفيق','<div class="inboxMessage"><small>اقتراح اليوم</small><h2>'+c.title+'</h2><p>'+c.text+'</p></div>'+
    btn(c.action,"closeSheet();selected=today();go('today');coachAction('"+c.route+"')",'primary')+
    '<p class="muted">تظهر الاقتراحات من سجلك المحلي. يمكنك ضبط التذكير من الإعدادات.</p>');
}
function coachAction(route){
  if(route==='food')quickFood();else if(route==='water')openDaily('water');else {expanded.add('energy');render();jump('summarySection')}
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
    const k=calendarMonth+'-'+String(i).padStart(2,'0'),status=k>today()?'future':logStatus(state.days[k]);
    cells+='<button class="calDay '+status+(k===today()?' current':'')+'" '+(k>today()?'disabled':'onclick="openCalendarDay(\''+k+'\')"')+
      ' aria-label="'+esc(k)+' '+({complete:'تسجيل مكتمل',partial:'تسجيل جزئي',empty:'بلا تسجيل',future:'يوم قادم'}[status])+'">'+fmt(i)+'</button>';
  }
  return '<section class="card"><div class="sectionHead"><h2>تقويم الاستمرارية</h2></div><div class="calendarHead">'+
    btn('‹','shiftMonth(-1)','quiet')+'<b>'+first.toLocaleDateString('ar-EG',{month:'long',year:'numeric'})+'</b>'+
    btn('›','shiftMonth(1)','quiet')+'</div><div class="calendarGrid">'+
    ['س','ح','ن','ث','ر','خ','ج'].map(x=>'<small>'+x+'</small>').join('')+cells+'</div>'+
    '<div class="calendarLegend"><span><i class="complete"></i>جانبان أو أكثر</span><span><i class="partial"></i>جانب واحد</span><span><i class="empty"></i>بلا تسجيل</span></div>'+
    '<p class="muted">الألوان تصف التسجيل فقط. يمكنك فتح أي يوم سابق لتحديثه.</p></section>';
}

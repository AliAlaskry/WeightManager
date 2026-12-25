// Rolling seven-day summary. Unconfirmed food days are excluded from goal averages.
function recentKeys(count,end=today()){
  const d=new Date(end+'T12:00:00'),keys=[];
  for(let i=0;i<count;i++){keys.push(dateKey(d));d.setDate(d.getDate()-1)}
  return keys;
}
function weeklySummary(){
  const keys=recentKeys(7),days=keys.map(k=>state.days[k]).filter(Boolean);
  const goals=days.map(d=>goalStatus(d));
  const closed=goals.filter(s=>['achieved','over','review'].includes(s)).length;
  const achieved=goals.filter(s=>s==='achieved').length;
  const minutes=days.reduce((sum,d)=>sum+(d.activities||[]).reduce((v,a)=>v+activityValues(a,latest()).minutes,0),0);
  const weights=keys.map(k=>n(state.days[k]?.weight)).filter(v=>v>0).reverse();
  return {closed,achieved,minutes,weights};
}
function weeklyCard(){
  const w=weeklySummary();
  const suggestion=w.closed<3?'جرّب تأكيد اكتمال الطعام في نهاية اليوم لتحسين دقة المتابعة.':
    w.achieved<w.closed?'راجع وجبة واحدة معتادة لتسهيل البقاء قرب هدفك هذا الأسبوع.':
    'حافظ على طريقتك الحالية، واختر حركة خفيفة تناسب وقتك إن رغبت.';
  const weight=w.weights.length>=2?'تغير القراءات بين أول وآخر قياس '+(w.weights.at(-1)-w.weights[0]>0?'+':'')+
    decimal(w.weights.at(-1)-w.weights[0])+' كجم. قد تتذبذب القراءات خلال الأسبوع.':'تحتاج قراءتين على الأقل لعرض تغير الوزن.';
  return '<section class="card"><h2>آخر ٧ أيام</h2><div class="quickStats">'+
    tile('أيام حققت الهدف',fmt(w.achieved)+' / '+fmt(w.closed)+' يوم مؤكد')+
    tile('الحركة',fmt(w.minutes)+' دقيقة')+'</div><p class="muted">'+weight+'</p>'+
    '<div class="inboxMessage"><small>اقتراح واحد</small><p>'+suggestion+'</p></div></section>';
}

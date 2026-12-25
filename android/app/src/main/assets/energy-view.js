// Presentation only. All values come from computeEnergy through dailyNumbers.
function signedEnergy(value){
  const rounded=Math.round(value);
  return (rounded<0?'−':rounded>0?'+':'')+fmt(Math.abs(rounded));
}
function energyCard(d,t){
  const hasFood=d.meals.some(m=>m.items.length>0);
  const net=Math.round(t.balance),state=net<0?'deficit':net>0?'surplus':'neutral';
  const meaning=net<0?'عجز تقديري · الأكل أقل من الحرق':net>0?'فائض تقديري · الأكل أكثر من الحرق':'توازن تقديري';
  const span=Math.max(1000,Math.abs(net)),width=Math.min(50,Math.abs(net)/span*50);
  const details='<div class="calc"><p>احتياج الحياة اليومية <b>'+fmt(t.base)+'</b></p>'+
    '<p>حرق النشاط الإضافي <b>'+fmt(t.exercise)+'</b></p>'+
    '<p>إجمالي الحرق المتوقع <b>'+fmt(t.expenditure)+'</b></p><p>الأكل المسجل <b>'+fmt(t.calories)+'</b></p>'+
    '<p>الصافي = الأكل − الحرق <bdi>'+signedEnergy(t.balance)+'</bdi></p>'+
    '<p>هدف الطعام الأساسي <b>'+fmt(t.target)+'</b></p>'+
    '<p>هدف الطعام مع النشاط <b>'+fmt(t.adjusted)+'</b></p>'+
    '<small>هدف الطعام مع النشاط = الهدف الأساسي + حرق النشاط الإضافي. الحرق تقدير لنهاية اليوم، والنشاط محسوب مرة واحدة.</small></div>';
  const events=eventsFor(d),timeline=events.length?events.map(e=>
    '<div class="timelineRow '+e.kind+'"><span class="time">'+(e.at?esc(e.at.slice(11,16)):'بدون وقت')+
    '</span><div><b>'+esc(e.label)+'</b><small>'+(e.kind==='food'?'أكل · +':'نشاط · حرق تقديري ')+fmt(e.cal)+' سعرة</small></div></div>').join(''):
    '<p class="muted">لا توجد أحداث مسجلة.</p>';
  return '<section class="card energy '+state+'" id="summarySection">'+
    '<div class="sectionHead"><h2>صافي طاقة اليوم</h2><span class="pill">تقديري</span></div>'+
    (hasFood?'<div class="netNumber"><bdi dir="ltr">'+signedEnergy(t.balance)+'</bdi><span> سعرة</span></div>'+
    '<p class="netMeaning">'+meaning+(d.energyClose?'':' · التسجيل ما زال مفتوحاً')+'</p>'+
    '<div class="balanceTrack" aria-hidden="true"><i class="'+state+'" style="'+(net<0?'right:50%':'left:50%')+';width:'+width+'%"></i><em></em></div>'+
    '<div class="balanceLegend"><span>− عجز</span><span>0</span><span>+ فائض</span></div>':
    '<p class="energyEmpty">لم تسجل طعاماً بعد. سيظهر صافي الطاقة بعد أول وجبة.</p>')+
    '<div class="energyStats"><div><small>أكلت</small><b>'+fmt(t.calories)+'</b></div>'+
    '<div><small>الحرق المتوقع</small><b>'+fmt(t.expenditure)+'</b></div>'+
    '<div><small>حرق النشاط</small><b>'+fmt(t.exercise)+'</b></div></div>'+
    '<p class="muted">هدف الطعام الأساسي '+fmt(t.target)+' سعرة · '+
    (t.remaining>=0?'متبقي مع النشاط '+fmt(t.remaining):'فوق الهدف مع النشاط '+fmt(-t.remaining))+' سعرة</p>'+
    '<small>الصافي = الأكل − الحرق المتوقع لنهاية اليوم.</small>'+
    disclosure('energy','تفاصيل الحساب والأحداث',details+'<h3>تسلسل التسجيل</h3>'+timeline,'disclosure')+'</section>';
}

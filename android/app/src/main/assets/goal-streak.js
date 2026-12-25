// A streak rewards meeting the estimated food goal on a day the user has finished logging.
// Keep the target at confirmation time so later weight changes do not rewrite history.
function foodFingerprint(d){
  return JSON.stringify((d?.meals||[]).map(m=>m.items.map(i=>[i.id,i.g,i.snapshot?.cal??null])));
}
function goalAssessment(calories,baseTarget,exercise,minimum,closed){
  const target=baseTarget+Math.max(0,exercise),remaining=target-calories;
  const lower=Math.max(minimum,baseTarget*0.8);
  const status=!calories?'empty':!closed?'pending':calories<lower?'review':remaining>=0?'achieved':'over';
  return {status,target,remaining,lower};
}
function dayGoal(d){
  const close=d?.energyClose;
  const valid=!!close&&close.fingerprint===foodFingerprint(d);
  const p=valid?null:plan();
  if(!valid&&!p)return {status:'empty',target:0,remaining:0,lower:0};
  const fallback=d?.activities?.some(a=>!n(a.weight))?n(latest()):0;
  const exercise=d?(d.activities||[]).reduce((sum,a)=>sum+activityValues(a,fallback).burn,0):0;
  const minimum=state.settings.sex==='male'?1500:1200;
  return goalAssessment(d?total(d).calories:0,valid?close.baseTarget:p.calories,exercise,valid?close.minimum:minimum,valid);
}
function invalidateGoalClose(){
  for(const d of Object.values(state.days))
    if(d.energyClose&&d.energyClose.fingerprint!==foodFingerprint(d))delete d.energyClose;
}
function finishDay(){
  const d=state.days[selected];
  if(!d||total(d).calories<=0){notice('سجّل طعامك أولاً');return}
  const g=dayGoal(d);
  sheet('تأكيد اكتمال الطعام','<p>هل سجلت كل ما أكلته وشربته من سعرات لهذا اليوم؟ يمكنك تعديل السجل لاحقاً.</p>'+
    '<p class="muted">الهدف مع الحركة '+fmt(g.target)+' سعرة · المأكول '+fmt(total(d).calories)+'</p>'+
    btn('أكملت تسجيل طعامي','confirmGoalDay()','primary'));
}
function confirmGoalDay(){
  const d=state.days[selected],p=plan();if(!d||!p||total(d).calories<=0)return;
  d.energyClose={fingerprint:foodFingerprint(d),baseTarget:p.calories,minimum:state.settings.sex==='male'?1500:1200};
  const result=dayGoal(d);
  if(save()){render();notice(result.status==='achieved'?'أحسنت، حققت هدف اليوم التقديري':'تم تأكيد اكتمال الطعام')}
}
function reopenGoalDay(){
  const d=state.days[selected];if(!d)return;delete d.energyClose;
  if(save()){render();notice('يمكنك تحديث تسجيل الطعام')}
}
function goalStatus(d){
  if(!d)return 'empty';
  if(!d.energyClose)return logKinds(d)>0?'pending':'empty';
  const g=dayGoal(d);
  return g.status==='empty'&&logKinds(d)>0?'pending':g.status;
}
function goalCard(d){
  const g=dayGoal(d),labels={empty:'ابدأ بتسجيل الطعام',pending:'اليوم مفتوح',achieved:'حققت هدف اليوم',
    over:'أعلى من هدف اليوم',review:'يحتاج تقدير اليوم للمراجعة'};
  const text=g.status==='empty'?'سجّل الطعام لتظهر مقارنة الهدف.':
    g.status==='review'?'المأكول المسجل منخفض جداً مقارنة بالهدف. راجع اكتمال السجل واهتم بتناول غذاء كافٍ.':
    g.remaining>=0?'متبقٍ من هدف الطعام '+fmt(g.remaining)+' سعرة.':
    'أعلى من الهدف بمقدار '+fmt(-g.remaining)+' سعرة. الحركة المعتادة قد تغيّر التقدير.';
  const closed=['achieved','over','review'].includes(g.status);
  return '<section class="card goalCard '+g.status+'"><div class="sectionHead"><div><small>الالتزام بهدف الطاقة</small><h2>'+
    labels[g.status]+'</h2></div><span class="goalBadge">'+(g.status==='achieved'?'✓':'◎')+'</span></div>'+
    '<p>'+text+'</p><small>الهدف التقديري مع الحركة المسجلة '+fmt(g.target)+' سعرة</small>'+
    (closed?btn('إعادة فتح اليوم','reopenGoalDay()','quiet'):g.status==='pending'?
      btn('أكملت تسجيل طعامي','finishDay()','primary'):btn('+ تسجيل طعام','quickFood()','primary'))+'</section>';
}

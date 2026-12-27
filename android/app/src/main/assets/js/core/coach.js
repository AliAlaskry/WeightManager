// Local suggestions: one practical next step, and one pattern worth attention.
const Coach=(()=>{
  const step=(title,text,action,route,over=false)=>({title,text,action,route,over});
  function returning(state,k){
    const logged=key=>Journal.loggedMeals(state.days[key])>0;
    return Object.keys(state.days).some(key=>key<k&&logged(key))&&![1,2].some(i=>logged(Dates.shift(k,-i)))&&!logged(k);
  }
  function next(state,k,streak){
    if(Journal.sick(state,k))return step('سلامتك أولاً','الستريك محفوظ. ارجع وقتما تتحسن.','إنهاء وضع المرض','modes');
    if(streak.repair)return step('سلسلتك ممكن ترجع','سجّل '+(streak.repair.daysLeft>1?'يومين':'يوماً واحداً')+' لاسترجاع '+Numbers.whole(streak.repair.count)+' يوم.','سجّل وجبة','food');
    if(returning(state,k))return step('أهلاً بعودتك','ابدأ بوجبة واحدة، والباقي أسهل.','سجّل وجبة','food');
    const meals=Journal.loggedMeals(state.days[k]);
    if(!meals)return step('ابدأ يومك','سجّل أول وجبة لتعرف المتبقي لك.','سجّل وجبة','food');
    const e=Journal.energy(state,k);
    if(e.remaining<-e.target*Streak.rules.tolerance)return step('يوم واحد لا يغيّر رحلتك','مشي 10 دقائق خطوة لطيفة، أو كمّل عادي بكرة.','سجّل مشياً','move',true);
    if(!Journal.foodLogged(state.days[k]))return step('وجبة كمان واليوم يتحسب','متبقٍ لك '+Numbers.whole(Math.max(0,e.remaining))+' سعرة.','سجّل وجبة','food');
    if(!e.minutes)return step('أنت ماشي كويس','5 دقائق حركة تكمّل يومك.','سجّل مشياً','move');
    return step('يوم جميل','متبقٍ لك '+Numbers.whole(Math.max(0,e.remaining))+' سعرة.','سجّل وجبة','food');
  }
  /** The meal behind most of the excess in the last two weeks, when one stands out. */
  function pattern(state,k){
    const over=Dates.range(Dates.shift(k,-14),Dates.shift(k,-1)).filter(d=>{
      const day=Streak.assess(state,d);return day.logged&&!day.within&&!day.low});
    if(over.length<2)return null;
    const totals=new Map();
    for(const d of over)for(const m of state.days[d].meals)totals.set(m.name,(totals.get(m.name)||0)+Journal.mealTotals(m).calories);
    const sum=[...totals.values()].reduce((a,b)=>a+b,0),[name,most]=[...totals].sort((a,b)=>b[1]-a[1])[0];
    const share=Math.round(most/sum*100);
    if(share<40)return {days:over.length,text:'التجاوز موزع على اليوم كله. جرّب تقليل الزيت أو المشروبات المحلاة.'};
    const tips={'العشاء':'جرّب عشاء فيه بروتين وسلطة، أو تقديم جزء منه للغداء.','الغداء':'ابدأ بالسلطة والبروتين، ثم قلّل الأرز أو العيش ملعقتين.',
      'الفطار':'جرّب تقليل العيش وزيادة الفول أو البيض.','سناك':'جهّز سناك محسوباً مسبقاً مثل فاكهة أو زبادي.'};
    return {days:over.length,text:name+' يمثل '+share+'% من سعرات هذه الأيام. '+(tips[name]||'جرّب تقليل كميتها قليلاً.')};
  }
  return {next,pattern};
})();

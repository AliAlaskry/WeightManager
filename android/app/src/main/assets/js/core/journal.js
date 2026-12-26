// Pure questions about the stored document: what was logged and what applied on each day.
const Journal=(()=>{
  const travelLevels=[
    {label:'جالس أغلب الوقت',share:0},{label:'تنقل ومشي خفيف',share:0.1},{label:'مشي وحركة أغلب اليوم',share:0.2}];
  const inPeriod=(list,k)=>(list||[]).find(p=>p.start<=k&&(!p.end||k<p.end))||null;
  const sick=(state,k)=>!!inPeriod(state.streakPauses,k);

  /** 0-2 while travelling, null on an ordinary work day. */
  function travelLevel(state,k){
    const own=state.days[k]?.travel;
    if(own!=null)return own;
    return inPeriod(state.travelPeriods,k)?.level??null;
  }
  const readings=(state,field='weight')=>Object.keys(state.days).sort()
    .filter(k=>Dates.valid(k)&&Numbers.parse(state.days[k][field])>0)
    .map(k=>({date:k,weight:Numbers.parse(state.days[k][field])}));
  /** The latest reading on or before a day, else the starting weight. */
  function weightAt(state,k){
    let best='',value=Numbers.parse(state.settings.weight);
    for(const [date,d] of Object.entries(state.days))
      if(date<=k&&date>best&&Numbers.parse(d.weight)>0){best=date;value=Numbers.parse(d.weight)}
    return value;
  }
  /** Fresh plan for a day, keeping the loss rate that was chosen at the time. */
  function computePlan(state,k){
    const rate=k<Dates.today()&&state.days[k]?.plan?.rate||state.settings.rate;
    return Body.plan({...state.settings,rate,weight:weightAt(state,k)});
  }
  const planFor=(state,k)=>state.days[k]?.plan||computePlan(state,k);

  function mealTotals(meal){
    return meal.items.reduce((sum,i)=>({
      calories:sum.calories+Numbers.parse(i.g)*Numbers.parse(i.snapshot?.cal)/100,
      protein:sum.protein+Numbers.parse(i.g)*Numbers.parse(i.snapshot?.p)/100}),{calories:0,protein:0});
  }
  function eaten(day){
    return (day?.meals||[]).map(mealTotals).reduce((a,b)=>
      ({calories:a.calories+b.calories,protein:a.protein+b.protein}),{calories:0,protein:0});
  }
  const loggedMeals=day=>(day?.meals||[]).filter(m=>m.items.length).length;
  /** Enough food logged to count the day. Days confirmed in older versions stay counted. */
  const foodLogged=day=>loggedMeals(day)>=2||!!day?.energyClose&&loggedMeals(day)>0;

  function movement(state,k){
    let walked=0,other=0,minutes=0,distance=0;
    const day=state.days[k];if(!day?.activities?.length)return {walked,other,minutes,distance};
    // Entries normally carry the weight of their day; look it up only for old ones.
    const weight=day.activities.every(a=>Numbers.parse(a.weight))?0:weightAt(state,k);
    for(const entry of day.activities){
      const m=Movement.measure(entry,weight);
      minutes+=m.minutes;distance+=m.distance;
      if(Movement.isWalk(entry))walked+=m.burn;else other+=m.burn;
    }
    return {walked,other,minutes,distance};
  }
  /** Energy picture of one day. Walking is never added on top of the travel estimate. */
  function energy(state,k){
    const plan=planFor(state,k);if(!plan)return null;
    const food=eaten(state.days[k]),move=movement(state,k),level=travelLevel(state,k);
    const travel=level==null?0:plan.bmr*travelLevels[level].share;
    const exercise=Math.max(move.walked,travel)+move.other;
    const base=plan.bmr*1.2,burn=base+exercise,target=plan.calories+exercise;
    return {eaten:food.calories,protein:food.protein,proteinTarget:plan.protein,minutes:move.minutes,distance:move.distance,
      base,exercise,travel:Math.max(0,travel-move.walked),burn,baseTarget:plan.calories,target,
      remaining:target-food.calories,net:food.calories-burn};
  }
  function timeline(state,k){
    const day=state.days[k],weight=weightAt(state,k),events=[];
    for(const m of day?.meals||[])for(const i of m.items)
      events.push({at:i.at||'',kind:'food',label:m.name+' · '+(i.snapshot?.name||'صنف'),cal:Numbers.parse(i.g)*Numbers.parse(i.snapshot?.cal)/100});
    for(const a of day?.activities||[])
      events.push({at:a.at||'',kind:'move',label:Movement.label(a.type),cal:Movement.measure(a,weight).burn});
    return events.sort((a,b)=>a.at.localeCompare(b.at));
  }
  return {travelLevels,sick,travelLevel,readings,weightAt,computePlan,planFor,mealTotals,eaten,loggedMeals,foodLogged,energy,timeline};
})();

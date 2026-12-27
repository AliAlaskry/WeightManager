// What logged days saved against expected burn, and the weight that would correspond to it.
const Savings=(()=>{
  const ranges=['today','week','weight','start'];
  const minutesOfDay=now=>now.getHours()*60+now.getMinutes();

  /** Finished days in [from, to). Days without enough food logged are left out, not guessed. */
  function between(state,from,to){
    const keys=from<to?Dates.range(from,Dates.shift(to,-1)):[];
    const counted=keys.filter(k=>Journal.foodLogged(state.days[k]));
    const calories=counted.reduce((sum,k)=>sum-Journal.energy(state,k).net,0);
    return {from,days:keys.length,counted:counted.length,calories,kg:calories/Body.kcalPerKg};
  }
  const since=(state,from,today=Dates.today())=>between(state,from,today);

  /**
   * The day in progress. Its effect on weight compares what was eaten with the burn of the whole day, so it changes only
   * with food and movement. Setting all the food against the few hours burned so far would show a gain that is not there.
   */
  function live(state,now=new Date()){
    const k=Dates.key(now),e=Journal.energy(state,k),steady=e.base+e.travel;
    return {started:Journal.loggedMeals(state.days[k])>0,
      burned:steady*minutesOfDay(now)/1440+e.exercise-e.travel,burn:e.burn,endOfDay:-e.net};
  }
  function rangeStart(state,range,today){
    if(range==='today')return today;
    if(range==='week')return Dates.shift(today,-7);
    const reading=range==='weight'&&Journal.readings(state).filter(r=>r.date<=today).at(-1)?.date;
    return reading||Object.keys(state.days).filter(k=>Dates.valid(k)&&k<=today&&Journal.loggedMeals(state.days[k])).sort()[0]||today;
  }
  /** Today alone, or the finished days of a longer range: today joins them once it is over. */
  function report(state,range,now=new Date()){
    const today=Dates.key(now),from=rangeStart(state,range,today),finished=between(state,from,today),current=live(state,now);
    const own=range==='today',calories=own?current.started?current.endOfDay:0:finished.calories,kg=calories/Body.kcalPerKg;
    const startWeight=range==='start'?Numbers.parse(state.settings.weight):Journal.weightAt(state,today);
    return {range,from,calories,kg,live:current,counted:own?Number(current.started):finished.counted,missing:finished.days-finished.counted,
      startWeight,expectedWeight:startWeight-kg};
  }
  /** Whole kilos already saved, and what is left of the next one. */
  function nextKilo(calories){
    const saved=Math.max(0,calories),whole=Math.floor(saved/Body.kcalPerKg);
    return {whole,left:(whole+1)*Body.kcalPerKg-saved,share:saved/Body.kcalPerKg-whole};
  }
  /** Expected against measured change between the two most recent readings. */
  function lastComparison(state){
    const [before,after]=Journal.readings(state).slice(-2);
    if(!after)return null;
    const saved=between(state,before.date,after.date);
    return {...saved,to:after.date,expected:-saved.kg,actual:after.weight-before.weight};
  }
  return {ranges,since,live,report,nextKilo,lastComparison};
})();

// What logged days saved against expected burn, and the weight that would correspond to it.
const Savings=(()=>{
  /** Finished days in [from, to). Days without enough food logged are left out, not guessed. */
  function between(state,from,to){
    const keys=from<to?Dates.range(from,Dates.shift(to,-1)):[];
    const counted=keys.filter(k=>Journal.foodLogged(state.days[k]));
    const calories=counted.reduce((sum,k)=>sum-Journal.energy(state,k).net,0);
    return {from,days:keys.length,counted:counted.length,calories,kg:calories/Body.kcalPerKg};
  }
  function since(state,from,today=Dates.today()){return between(state,from,today)}
  /** Expected against measured change between the two most recent readings. */
  function lastComparison(state){
    const [before,after]=Journal.readings(state).slice(-2);
    if(!after)return null;
    const saved=between(state,before.date,after.date);
    return {...saved,to:after.date,expected:-saved.kg,actual:after.weight-before.weight};
  }
  return {since,lastComparison};
})();

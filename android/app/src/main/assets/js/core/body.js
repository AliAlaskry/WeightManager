// Body estimates for adults: Mifflin-St Jeor resting burn, food target and weight trend.
const Body=(()=>{
  const kcalPerKg=7700,sedentary=1.2;
  const floors={male:1500,female:1200};
  const maxRate=weight=>Math.min(0.75,weight*0.01);

  function valid({weight,height,age,sex}){
    return [weight,height,age].every(Number.isFinite)&&weight>0&&height>0&&age>=18&&sex in floors;
  }
  /** Food target for a loss rate in kg a week, never below the safe floor. */
  const foodTarget=(sex,base,rate)=>Math.round(Math.max(floors[sex],base-rate*kcalPerKg/7)/10)*10;
  /** The same day under another rate. What the body burned that day stays as it was. */
  function withRate(plan,rate,{sex,target}){
    const allowed=Numbers.clamp(rate,0.05,maxRate(plan.weight)),maintaining=!!target&&plan.weight<=target;
    return {...plan,rate:allowed,calories:foodTarget(sex,plan.base,maintaining?0:allowed)};
  }
  /** Daily plan for a desk day. Logged movement is added separately, once. */
  function plan(profile){
    if(!valid(profile))return null;
    const {weight,height,age,sex,target}=profile;
    const rate=Numbers.clamp(profile.rate||0.3,0.05,maxRate(weight));
    const bmr=10*weight+6.25*height-5*age+(sex==='male'?5:-161);
    const base=bmr*sedentary,maintaining=!!target&&weight<=target;
    const calories=foodTarget(sex,base,maintaining?0:rate);
    const protein=Math.round(1.3*Math.min(weight,25*(height/100)**2));
    return {weight,rate,bmr,base,calories,protein};
  }
  const bmi=(weight,height)=>weight/(height/100)**2;
  /** Readings with the mean of the readings in the preceding seven days. */
  function trend(readings){
    return readings.map(({date,weight},i)=>{
      const since=Dates.shift(date,-6),recent=readings.slice(0,i+1).filter(r=>r.date>=since);
      return {date,weight,average:recent.reduce((s,r)=>s+r.weight,0)/recent.length};
    });
  }
  return {kcalPerKg,floors,maxRate,valid,plan,withRate,bmi,trend};
})();

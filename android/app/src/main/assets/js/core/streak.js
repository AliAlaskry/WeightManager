// Encouraging streak. Showing up keeps it alive; the running calorie balance decides whether it grows.
//  - A day counts once two meals are logged.
//  - Balance = running sum of (target - eaten), kept between -500 and +1000.
//  - With a negative balance the number holds, and grows only on days inside the target.
//  - Sick days are skipped. A day logged anyway counts, and can never cost anything.
//  - Shields cover missed days. One to start, one more every 7 counted days, two at most.
//  - After an uncovered miss, logging the next two days restores the streak (once per 30 days).
const Streak=(()=>{
  const rules=Object.freeze({minBalance:-500,maxBalance:1000,tolerance:0.05,lowShare:0.8,
    shieldEvery:7,maxShields:2,repairDays:2,repairEvery:30,logXp:20,targetXp:20,milestones:[3,7,14,30,60,100,200,365]});

  /** Judge one day on its own. */
  function assess(state,k){
    const day=state.days[k],e=day&&Journal.energy(state,k);
    if(!e||!Journal.foodLogged(day))return {logged:false,within:false,low:false,delta:0};
    const low=e.eaten<e.baseTarget*rules.lowShare,within=!low&&e.eaten<=e.target*(1+rules.tolerance);
    const delta=low||within&&e.remaining<0?0:e.remaining;
    return {logged:true,within,low,delta};
  }
  const newRun=start=>({start,end:start,count:0,xp:0,shieldsUsed:0});

  /** `known` may be shared between evaluations of the same unchanged document. */
  function evaluate(state,today=Dates.today(),known=new Map()){
    const judge=k=>known.get(k)||known.set(k,assess(state,k)).get(k);
    const claims=new Map();
    for(const c of state.challengeClaims)claims.set(c.date,(claims.get(c.date)||0)+Numbers.parse(c.xp));
    const marks=new Map(),runs=[];
    let run=null,balance=0,shields=1,broken=null,lastRepair='',dayXpTotal=0,todayXp=claims.get(today)||0,calm=false;
    const first=Object.keys(state.days).filter(k=>Dates.valid(k)&&k<=today&&Journal.loggedMeals(state.days[k])).sort()[0];

    const count=(k,within)=>{
      calm=balance<0&&!within&&run.count>0;
      if(!calm){run.count++;if(run.count%rules.shieldEvery===0)shields=Math.min(rules.maxShields,shields+1)}
      marks.set(k,calm?'calm':within?'within':'logged');
    };
    const restore=()=>{
      run={...broken.run,end:run.end,count:broken.run.count+run.count,xp:broken.run.xp+run.xp};
      runs.splice(runs.indexOf(broken.run),1);lastRepair=run.end;broken=null;
    };
    const miss=k=>{
      if(!run){marks.set(k,'empty');broken=null;return}
      if(shields>0){shields--;run.shieldsUsed++;run.end=k;marks.set(k,'shield');return}
      marks.set(k,'missed');runs.push(run);
      const mayRepair=run.count>=2&&(!lastRepair||Dates.between(lastRepair,k)>=rules.repairEvery);
      broken=mayRepair?{run,logged:0}:null;
      run=null;balance=0;calm=false;
    };
    for(const k of first?Dates.range(first,today):[]){
      const day=judge(k),sick=Journal.sick(state,k);
      if(sick&&!day.logged){marks.set(k,'sick');continue}
      if(day.logged){
        if(!run){run=newRun(k);shields=broken?0:1}
        balance=Numbers.clamp(balance+(sick?Math.max(0,day.delta):day.delta),rules.minBalance,rules.maxBalance);
        run.end=k;count(k,day.within);
        const earned=rules.logXp+(day.within?rules.targetXp:0);
        run.xp+=earned;dayXpTotal+=earned;if(k===today)todayXp+=earned;
        if(broken&&++broken.logged>=rules.repairDays)restore();
      }else if(k===today)marks.set(k,'open');
      else miss(k);
      if(run)run.xp+=claims.get(k)||0;
    }
    const all=run?[...runs,run]:runs,legacy=state.legacyRecord||{};
    return {
      count:run?.count||0,xp:run?.xp||0,todayXp,balance:Math.round(balance),calm,shields:run?shields:broken?0:1,
      today:marks.get(today)||'open',sick:Journal.sick(state,today),marks,runs:all,
      repair:broken?{count:broken.run.count,daysLeft:rules.repairDays-broken.logged}:null,
      best:{count:Math.max(legacy.count||0,...all.map(r=>r.count)),xp:Math.max(legacy.xp||0,...all.map(r=>r.xp))},
      totalXp:Math.max(legacy.totalXp||0,dayXpTotal+[...claims.values()].reduce((a,b)=>a+b,0))
    };
  }
  const nextMilestone=count=>rules.milestones.find(m=>m>count)||count+100;
  return {rules,assess,evaluate,nextMilestone};
})();

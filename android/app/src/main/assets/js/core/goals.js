// Ready-made goals with fixed XP. Goals the log can prove are granted and withdrawn automatically.
const Goals=(()=>{
  const xp={daily:10,small:5,weekly:30,monthly:60},maxDaily=3;
  const produce=new Set(['vegetables','fruit']);
  const hasProduce=(state,day)=>{
    const category=id=>state.foods.find(f=>f.id===id)?.category;
    return (day?.meals||[]).some(m=>m.items.some(i=>produce.has(category(i.id))));
  };
  const minutes=(state,k)=>state.days[k]?.activities?.length?Journal.energy(state,k)?.minutes||0:0;
  const moved=(state,k)=>minutes(state,k)>=5;
  const logged=(state,k)=>Journal.foodLogged(state.days[k]);
  const field=(state,k,name)=>Numbers.parse(state.days[k]?.[name]);
  const daily=(id,name,points,value,target)=>({id,name,xp:points,period:'daily',progress:(state,k)=>[value(state,k),target(state,k)]});
  const counted=(id,name,period,test,target)=>({id,name,xp:xp[period],period,
    days:(state,keys)=>keys.filter(k=>test(state,k)),target});

  const catalogue=Object.freeze([
    daily('move','تحركت 5 دقائق أو أكثر',xp.daily,minutes,()=>5),
    daily('protein','وصلت إلى 80% من البروتين',xp.daily,
      (s,k)=>Journal.eaten(s.days[k]).protein,(s,k)=>(Journal.planFor(s,k)?.protein||Infinity)*0.8),
    daily('water','وصلت لهدف الماء',xp.small,(s,k)=>field(s,k,'water'),s=>s.settings.waterGoal||2),
    daily('sleep','نمت 7 ساعات أو أكثر',xp.small,(s,k)=>field(s,k,'sleep'),()=>7),
    daily('produce','أكلت خضاراً أو فاكهة',xp.small,(s,k)=>hasProduce(s,s.days[k])?1:0,()=>1),
    {id:'plan',name:'خططت لوجبات الغد',xp:xp.small,period:'daily',manual:true},
    counted('weeklyMove','تحركت في 3 أيام','weekly',moved,3),
    counted('weeklyLog','سجلت الطعام في 5 أيام','weekly',logged,5),
    counted('weeklyWeight','سجلت وزنك هذا الأسبوع','weekly',(s,k)=>field(s,k,'weight')>0,1),
    counted('monthlyLog','سجلت الطعام في 20 يوماً','monthly',logged,20),
    counted('monthlyMove','تحركت في 12 يوماً','monthly',moved,12)
  ]);
  const defaults=['move','water','protein','weeklyMove','weeklyLog','weeklyWeight','monthlyLog','monthlyMove'];
  const periodLabels={daily:'اليوم',weekly:'هذا الأسبوع',monthly:'هذا الشهر'};

  function periodOf(goal,k){
    if(goal.period==='daily')return {id:'d:'+k,keys:[k]};
    if(goal.period==='weekly'){const from=Dates.weekStart(k);return {id:'w:'+from,keys:Dates.range(from,Dates.shift(from,6))}}
    return {id:'m:'+k.slice(0,7),keys:Dates.range(Dates.monthStart(k),Dates.monthEnd(k))};
  }
  function progress(state,goal,k){
    if(goal.manual)return claimOf(state,goal,k)?[1,1]:[0,1];
    return goal.period==='daily'?goal.progress(state,k):[goal.days(state,periodOf(goal,k).keys).length,goal.target];
  }
  /** The day on which a goal was reached, or null while it is not met. */
  function reachedOn(state,goal,k){
    if(goal.period!=='daily')return goal.days(state,periodOf(goal,k).keys)[goal.target-1]||null;
    const [done,target]=goal.progress(state,k);return done>=target?k:null;
  }
  const claimOf=(state,goal,k)=>state.challengeClaims.find(c=>c.id===goal.id&&c.period===periodOf(goal,k).id);
  const selected=(state,period)=>catalogue.filter(g=>state.selectedChallenges.includes(g.id)&&(!period||g.period===period));

  /** Align automatic claims with what the log shows around one day. Returns newly earned goals. */
  function sync(state,k,today=Dates.today()){
    const earned=[];
    if(k>today)return earned;
    for(const goal of catalogue){
      if(goal.manual)continue;
      const claim=claimOf(state,goal,k);
      if(claim&&!claim.auto)continue; // Points confirmed by the user in an earlier version stay.
      if(!claim&&(Journal.sick(state,k)||!state.selectedChallenges.includes(goal.id)))continue;
      const date=reachedOn(state,goal,k);
      if(claim&&!date)state.challengeClaims.splice(state.challengeClaims.indexOf(claim),1);
      else if(claim)claim.date=date;
      else if(date){state.challengeClaims.push({id:goal.id,period:periodOf(goal,k).id,date,xp:goal.xp,auto:true});earned.push(goal)}
    }
    return earned;
  }
  /** Confirm a manual goal, or take the confirmation and its XP back. */
  function toggle(state,id,k){
    const goal=catalogue.find(g=>g.id===id);
    if(!goal?.manual||Journal.sick(state,k))return null;
    const claim=claimOf(state,goal,k);
    if(claim)state.challengeClaims.splice(state.challengeClaims.indexOf(claim),1);
    else state.challengeClaims.push({id,period:periodOf(goal,k).id,date:k,xp:goal.xp});
    return {goal,done:!claim};
  }
  return {catalogue,defaults,periodLabels,maxDaily,progress,claimOf,selected,sync,toggle};
})();

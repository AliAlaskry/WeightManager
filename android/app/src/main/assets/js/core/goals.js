// Ready-made goals with fixed points. Goals the log can prove are granted and withdrawn automatically.
//  - A goal the user added renews by itself every period until it is surrendered.
//  - A surrendered goal stays listed until its period ends, and may be taken back until then.
//    Its period never moves, so everything logged meanwhile still counts.
const Goals=(()=>{
  const waterLitres=2; // One figure for everybody: about eight cups.
  const limits={daily:5,weekly:4,monthly:4};
  const periodLabels={daily:'اليوم',weekly:'هذا الأسبوع',monthly:'هذا الشهر'};
  const ofCategory=(...wanted)=>(state,k)=>{
    const category=id=>state.foods.find(f=>f.id===id)?.category;
    return (state.days[k]?.meals||[]).some(m=>m.items.some(i=>wanted.includes(category(i.id))))?1:0;
  };
  const moved=field=>(state,k)=>state.days[k]?.activities?.length?Journal.energy(state,k)?.[field]||0:0;
  const minutes=moved('minutes'),distance=moved('distance');
  const resistance=(state,k)=>(state.days[k]?.activities||[]).filter(a=>['resistance','تمارين مقاومة'].includes(a.type))
    .reduce((sum,a)=>sum+Movement.measure(a,1).minutes,0);
  const field=name=>(state,k)=>Numbers.parse(state.days[k]?.[name]);
  const logged=(state,k)=>Journal.foodLogged(state.days[k])?1:0;
  const breakfast=(state,k)=>{const meals=state.days[k]?.meals||[];return (meals.find(m=>m.name==='الفطار')||meals[0])?.items.length?1:0};
  const inside=(state,k)=>Streak.assess(state,k).within?1:0;
  const reaches=(value,least)=>(state,k)=>value(state,k)>=least?1:0;

  /** Every goal adds up amount(state, day) over its period until target; target may depend on the day's plan. */
  const goal=period=>(id,name,xp,amount,target,unit='')=>({id,name,xp,period,amount,target:typeof target==='function'?target:()=>target,unit});
  const daily=goal('daily'),weekly=goal('weekly'),monthly=goal('monthly');
  const manual=(id,name,xp)=>({id,name,xp,period:'daily',manual:true});

  const catalogue=Object.freeze([
    daily('move','تحرّك 5 دقائق',10,minutes,5,'دقيقة'),
    daily('move20','تحرّك 20 دقيقة',15,minutes,20,'دقيقة'),
    daily('walk3','امشِ 3 كيلومتر',15,distance,3,'كم'),
    daily('resistance','تمرين مقاومة 10 دقائق',10,resistance,10,'دقيقة'),
    daily('protein','80% من بروتين يومك',10,(s,k)=>Journal.eaten(s.days[k]).protein,(s,k)=>(Journal.planFor(s,k)?.protein||Infinity)*0.8,'جم'),
    daily('water','اشرب '+waterLitres+' لتر ماء',5,field('water'),waterLitres,'لتر'),
    daily('sleep','نم 7 ساعات',5,field('sleep'),7,'ساعات'),
    daily('produce','كُل خضاراً أو فاكهة',5,ofCategory('vegetables','fruit'),1),
    daily('legumes','كُل بقوليات',5,ofCategory('legumes'),1),
    daily('breakfast','سجّل الفطار',5,breakfast,1),
    daily('threeMeals','سجّل 3 وجبات',5,(s,k)=>Journal.loggedMeals(s.days[k]),3,'وجبات'),
    manual('plan','خطّط لوجبات الغد',5),
    manual('noSweets','يوم بلا حلويات أو مشروبات محلاة',10),
    manual('earlyDinner','العشاء قبل 9 مساءً',5),
    manual('slowMeal','وجبة بهدوء وبلا شاشة',5),
    weekly('weeklyMove','تحرّك في 3 أيام',30,reaches(minutes,5),3,'أيام'),
    weekly('weeklyMove5','تحرّك في 5 أيام',40,reaches(minutes,5),5,'أيام'),
    weekly('weeklyMinutes','150 دقيقة حركة',40,minutes,150,'دقيقة'),
    weekly('weeklyResistance','تمرين مقاومة في يومين',30,reaches(resistance,10),2,'يوم'),
    weekly('weeklyLog','سجّل الأكل في 5 أيام',30,logged,5,'أيام'),
    weekly('weeklyLog7','سجّل الأكل كل يوم',40,logged,7,'أيام'),
    weekly('weeklyInside','5 أيام داخل هدف السعرات',40,inside,5,'أيام'),
    weekly('weeklyWeight','سجّل وزنك مرة',30,reaches(field('weight'),1),1),
    weekly('weeklyWater','اشرب '+waterLitres+' لتر في 4 أيام',30,reaches(field('water'),waterLitres),4,'أيام'),
    weekly('weeklySleep','نم 7 ساعات في 5 أيام',30,reaches(field('sleep'),7),5,'أيام'),
    weekly('weeklyProduce','خضار أو فاكهة في 5 أيام',30,ofCategory('vegetables','fruit'),5,'أيام'),
    monthly('monthlyLog','سجّل الأكل في 20 يوماً',60,logged,20,'يوم'),
    monthly('monthlyLog25','سجّل الأكل في 25 يوماً',80,logged,25,'يوم'),
    monthly('monthlyMove','تحرّك في 12 يوماً',60,reaches(minutes,5),12,'يوم'),
    monthly('monthlyMove20','تحرّك في 20 يوماً',80,reaches(minutes,5),20,'يوم'),
    monthly('monthlyMinutes','600 دقيقة حركة',80,minutes,600,'دقيقة'),
    monthly('monthlyDistance','امشِ 30 كيلومتر',80,distance,30,'كم'),
    monthly('monthlyInside','18 يوماً داخل هدف السعرات',80,inside,18,'يوم'),
    monthly('monthlyWeight','سجّل وزنك 4 مرات',60,reaches(field('weight'),1),4,'مرات')
  ]);
  const defaults=['move','water','protein','weeklyMove','weeklyLog','weeklyWeight','monthlyLog','monthlyMove'];
  const find=id=>catalogue.find(g=>g.id===id);
  const started=(ids,start)=>ids.filter(find).map(id=>({id,start,quit:null}));

  function periodOf(goal,k){
    if(goal.period==='daily')return {id:'d:'+k,keys:[k]};
    if(goal.period==='weekly'){const from=Dates.weekStart(k);return {id:'w:'+from,keys:Dates.range(from,Dates.shift(from,6))}}
    return {id:'m:'+k.slice(0,7),keys:Dates.range(Dates.monthStart(k),Dates.monthEnd(k))};
  }
  const daysLeft=(goal,today)=>Dates.between(today,periodOf(goal,today).keys.at(-1))+1;

  /** The user's entry covering a day. Ids of one goal's periods sort chronologically, and entries never overlap. */
  function entryOf(state,goal,k){
    const at=periodOf(goal,k).id;
    return state.goals.find(e=>e.id===goal.id&&periodOf(goal,e.start).id<=at&&(!e.quit||at<=periodOf(goal,e.quit).id))||null;
  }
  /** 'active', 'quit' while a surrendered period lasts, or null when the goal does not apply on that day. */
  function status(state,goal,k){
    const entry=entryOf(state,goal,k);
    return !entry?null:entry.quit&&periodOf(goal,entry.quit).id===periodOf(goal,k).id?'quit':'active';
  }
  const claimOf=(state,goal,k)=>{const {id}=periodOf(goal,k);return state.challengeClaims.find(c=>c.id===goal.id&&c.period===id)};
  /** Goals to show on a day: those that apply, and any that earned points then. */
  const listed=(state,period,k)=>catalogue.filter(g=>g.period===period&&(status(state,g,k)||claimOf(state,g,k)));
  const isActive=(state,id,k)=>status(state,find(id),k)==='active';

  function progress(state,goal,k){
    if(goal.manual)return claimOf(state,goal,k)?[1,1]:[0,1];
    return [periodOf(goal,k).keys.reduce((sum,d)=>sum+goal.amount(state,d),0),goal.target(state,k)];
  }
  /** The day on which a goal was reached, or null while it is not met. */
  function reachedOn(state,goal,k){
    let sum=0;const target=goal.target(state,k);
    return periodOf(goal,k).keys.find(d=>(sum+=goal.amount(state,d))>=target)||null;
  }

  /** Align automatic claims with what the log shows around one day. Returns newly earned goals. */
  function sync(state,k,today=Dates.today()){
    const earned=[];
    if(k>today)return earned;
    for(const goal of catalogue){
      if(goal.manual)continue;
      const claim=claimOf(state,goal,k);
      if(claim&&!claim.auto)continue; // Points confirmed by the user in an earlier version stay.
      if(!claim&&(Journal.sick(state,k)||status(state,goal,k)!=='active'))continue;
      const date=reachedOn(state,goal,k);
      if(claim&&!date)state.challengeClaims.splice(state.challengeClaims.indexOf(claim),1);
      else if(claim)claim.date=date;
      else if(date){state.challengeClaims.push({id:goal.id,period:periodOf(goal,k).id,date,xp:goal.xp,auto:true});earned.push(goal)}
    }
    return earned;
  }
  /** Confirm a manual goal, or take the confirmation and its points back. */
  function toggle(state,id,k){
    const goal=find(id);if(!goal?.manual||Journal.sick(state,k))return null;
    const claim=claimOf(state,goal,k);
    if(claim)state.challengeClaims.splice(state.challengeClaims.indexOf(claim),1);
    else if(status(state,goal,k)==='active')state.challengeClaims.push({id,period:periodOf(goal,k).id,date:k,xp:goal.xp});
    else return null;
    return {goal,done:!claim};
  }

  const available=(state,period,today)=>catalogue.filter(g=>g.period===period&&!status(state,g,today));
  const isFull=(state,period,today)=>catalogue.filter(g=>g.period===period&&status(state,g,today)==='active').length>=limits[period];
  function add(state,id,today){
    const goal=find(id);
    if(!goal||status(state,goal,today)||isFull(state,goal.period,today))return false;
    state.goals.push({id,start:today,quit:null});return true;
  }
  /** Reached goals are kept: there is nothing left to give up. */
  const canQuit=(state,goal,today)=>status(state,goal,today)==='active'&&!claimOf(state,goal,today);
  function quit(state,id,today){
    const goal=find(id);if(!goal||!canQuit(state,goal,today))return false;
    entryOf(state,goal,today).quit=today;return true;
  }
  /** Taking a surrender back restores the entry as it was, start included. */
  function resume(state,id,today){
    const goal=find(id);if(!goal||status(state,goal,today)!=='quit')return false;
    entryOf(state,goal,today).quit=null;return true;
  }
  return {catalogue,defaults,started,limits,periodLabels,waterLitres,find,periodOf,daysLeft,status,isActive,claimOf,listed,progress,
    sync,toggle,available,isFull,add,canQuit,quit,resume};
})();

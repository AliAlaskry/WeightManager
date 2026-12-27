// Getting back under the target. What went over stays open until movement or lighter days cover it.
//  - A day over its target (beyond the 5% tolerance) opens a debt, 1000 kcal at most.
//  - A finished day under its target pays with the difference. Eating far too little pays nothing: only movement does.
//  - The day in progress pays with movement only, because more food may still come.
//  - Sick days never open a debt. Ignoring it closes what is open at that moment.
const Recovery=(()=>{
  const cap=1000,smallest=50;

  function evaluate(state,today=Dates.today()){
    const since=state.recovery?.since,ignored=state.recovery?.ignored;let left=0,paid=0,opened='',done=null;
    if(!since)return {left,paid,total:0,cleared:false,opened};
    // The day of ignoring counts even when nothing was logged on it.
    for(const k of [...new Set([...Object.keys(state.days),ignored?.date])].filter(k=>Dates.valid(k)&&k>=since&&k<=today).sort()){
      const day=state.days[k],e=Journal.energy(state,k);
      if(e){
        const over=e.eaten-e.target;
        if(e.eaten>e.target*(1+Streak.rules.tolerance)){if(!Journal.sick(state,k)){if(!left)opened=k;left=Math.min(cap,left+over)}}
        else if(left>0){
          const room=Math.max(0,-over),lightDay=k<today&&Journal.foodLogged(day)&&!Streak.assess(state,k).low;
          const covered=Math.min(left,lightDay?room:Math.min(room,e.exercise));
          left-=covered;paid+=covered;
        }
      }
      if(ignored?.date===k)left=Math.max(0,left-ignored.calories);
      if(left<smallest){if(paid>0&&ignored?.date!==k)done={date:k,paid};left=0;paid=0}
    }
    // A light day is only known to have closed the debt on the next morning, so the good news lasts until then.
    const cleared=!left&&!!done&&done.date>=Dates.shift(today,-1);if(cleared)paid=done.paid;
    return {left:Math.round(left),paid:Math.round(paid),total:Math.round(left+paid),cleared,opened};
  }
  const roundUp=(value,step)=>Math.ceil(value/step)*step;
  /** Minutes a day, and how many days, to burn an amount by walking. */
  function walk(calories,weight,pace,longest){
    const perMinute=Movement.measure({type:'walk',mode:'time',pace,amount:1},weight).burn,minutes=calories/perMinute;
    const days=Math.ceil(minutes/longest);return {pace,days,minutes:roundUp(minutes/days,5)};
  }
  /** Ways back, hardest first. None skips a meal or goes below a safe intake. */
  function solutions(state,left,today=Dates.today()){
    if(left<=0)return [];
    const weight=Journal.weightAt(state,today),plan=Journal.planFor(state,today);
    const spare=Math.floor((plan.calories-Math.max(Body.floors[state.settings.sex],plan.calories*Streak.rules.lowShare))/10)*10;
    const list=[{id:'fast',...walk(left,weight,'fast',60)},{id:'steady',...walk(left,weight,'normal',75)}];
    if(spare>=50){
      const cut=Math.min(100,spare),half=left/2;
      list.push({id:'half',...walk(half,weight,'normal',45),cut,cutDays:Math.ceil(half/cut)},{id:'cut',cut,cutDays:Math.ceil(left/cut)});
    }
    return list;
  }
  /** Days the goal moves back when nothing is done about it. */
  const delay=(state,left,today=Dates.today())=>Math.max(1,Math.round(left/(Journal.planFor(state,today).rate*Body.kcalPerKg/7)));
  return {evaluate,solutions,delay};
})();

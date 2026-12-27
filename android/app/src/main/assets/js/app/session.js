// Owns the open document: loading, saving, derived results and safe recalculation.
const Session=(()=>{
  let state=null,status='loading',stored='',problem='',streak=null,includedEntry=0;

  function load(){
    let text='';includedEntry=0;
    try{
      text=Device.read();
      const parsed=text?JSON.parse(text):null;
      if(parsed&&!Migrations.acceptable(parsed))throw Error('structure');
      stored=text;
      if(parsed&&Migrations.needed(parsed)){
        if(!Device.keepBackup('before-update'))throw Error('backup');
        state=Migrations.upgrade(parsed);
      }else state=parsed?Migrations.upgrade(parsed):Migrations.fresh();
      status='ready';refresh();
    }catch(e){state=null;status='broken';problem=text}
    if(configured())takeWidgetEntries();
    return status;
  }
  function takeWidgetEntries(){
    const entries=Device.widgetEntries();if(!entries.length)return;
    includedEntry=Math.max(...entries.map(e=>e.id));
    for(const k of WidgetEntries.apply(state,entries,day))commit(k);
  }
  const refresh=()=>{streak=configured()?Streak.evaluate(state):null};
  const configured=()=>status==='ready'&&!!Journal.computePlan(state,Dates.today());
  const day=k=>state.days[k]??(state.days[k]=Migrations.blankDay());

  /** Re-freeze plans affected by a change on one day: that day, and later days with no reading of their own. */
  function updatePlans(k){
    const today=Dates.today();
    for(const d of Object.keys(state.days).filter(d=>d>=k&&d<=today).sort()){
      if(d>k&&Numbers.parse(state.days[d].weight)>0)break;
      const plan=Journal.computePlan(state,d);if(plan)state.days[d].plan=plan;
    }
  }
  function widgetSummary(){
    const today=Dates.today(),day=state.days[today],e=Journal.energy(state,today),next=Coach.next(state,today,streak);
    const goals=Goals.listed(state,'daily',today).filter(g=>Goals.isActive(state,g.id,today)),done=goals.filter(g=>Goals.claimOf(state,g,today)).length;
    // The widget shows the entry of the current date, so it stays right when the app is not opened.
    const known=new Map(),forecast=Array.from({length:7},(_,i)=>{
      const date=Dates.shift(today,i),s=i?Streak.evaluate(state,date,known):streak;
      return {date,target:Math.round(Journal.energy(state,date).target),streak:s.count,shields:s.shields,calm:s.balance<0,paused:s.sick,repair:s.repair?.count||0,counted:i===0&&Journal.foodLogged(day)};
    });
    return {date:today,forecast,dailyDone:done,dailyTotal:goals.length,
      remaining:Math.round(e.remaining),target:Math.round(e.target),water:Numbers.parse(day?.water),
      minutes:Math.round(e.minutes),walkGain:Math.round(WidgetEntries.walkGain(state,today)),coach:next.title,route:next.route};
  }
  /** Persist after a change on day k. Returns newly earned goals and any streak milestone. */
  function commit(k=Dates.today(),{weightChanged=false}={}){
    if(status!=='ready')return {ok:false,earned:[]};
    const today=Dates.today(),before=streak?.count||0;let earned=[];
    if(configured()){
      if(weightChanged)updatePlans(k);
      else for(const d of [k,today])if(state.days[d]&&(d===today||!state.days[d].plan))state.days[d].plan=Journal.computePlan(state,d);
      earned=[...new Set([k,today])].flatMap(d=>Goals.sync(state,d));
      refresh();state.widgetSummary=widgetSummary();
    }
    const milestone=streak&&streak.count>before&&Streak.rules.milestones.includes(streak.count)?streak.count:0;
    const text=JSON.stringify(state),ok=Device.write(text,includedEntry);if(ok){stored=text;includedEntry=0}
    return {ok,earned,milestone};
  }
  /** Pick up entries written by the widget while the app was in the background. */
  function reloadIfChanged(){
    if(status!=='ready')return false;
    let text;try{text=Device.read()}catch{return false}
    if(!text||text===stored&&!Device.widgetEntries().some(e=>e.id>includedEntry))return false;
    load();return true;
  }
  function replace(document){
    if(!Migrations.acceptable(document))return false;
    const previous={state,status,problem};
    try{
      state=Migrations.upgrade(document);status='ready';problem='';refresh();
      if(commit().ok)return true;
    }catch{/* An unusable document is refused below, like a failed save. */}
    ({state,status,problem}=previous);refresh();return false;
  }
  /** Rebuild every derived number from the raw log. Nothing is stored until apply() is called. */
  function recalculation(){
    const original=state,draft=structuredClone(state),today=Dates.today();
    for(const k of Object.keys(draft.days).filter(Dates.valid).sort()){
      delete draft.days[k].energyClose?.fingerprint;
      const plan=Journal.computePlan(draft,k);if(plan)draft.days[k].plan=plan;
    }
    for(const claim of draft.challengeClaims.filter(c=>c.auto))Goals.sync(draft,claim.date,today);
    for(const k of Object.keys(draft.days).filter(k=>k>=draft.goalsSince&&k<=today).sort())Goals.sync(draft,k,today);
    const reading=Journal.readings(state).at(-1)?.date||today;
    const facts=doc=>{const s=Streak.evaluate(doc);return {count:s.count,best:s.best.count,xp:s.totalXp,balance:s.balance,shields:s.shields,
      saved:Math.round(Savings.since(doc,reading).calories)}};
    return {before:facts(original),after:facts(draft),
      apply(){
        if(!Device.keepBackup('before-recalculation'))return false;
        state=draft;const ok=commit().ok;if(!ok){state=original;refresh()}
        return ok;
      }};
  }
  /** Use a loss rate from a chosen day on. Earlier days keep the rate they had. */
  function applyRate(rate,from){
    const today=Dates.today(),original=state;
    if(!Dates.valid(from)||from>today)return false;
    if(from<today&&!Device.keepBackup('before-recalculation'))return false;
    state=structuredClone(state);state.settings.rate=rate;
    const changed=Object.keys(state.days).filter(k=>Dates.valid(k)&&k>=from&&k<=today).sort();
    for(const k of changed){const day=state.days[k],plan=day.plan||Journal.computePlan(state,k);if(plan)day.plan=Body.withRate(plan,rate,state.settings)}
    for(const claim of state.challengeClaims.filter(c=>c.auto&&c.date>=from))Goals.sync(state,claim.date,today);
    for(const k of changed.filter(k=>k>=state.goalsSince))Goals.sync(state,k,today);
    refresh();if(commit().ok)return true;
    state=original;refresh();return false;
  }
  return {load,commit,day,replace,recalculation,applyRate,reloadIfChanged,configured,
    get state(){return state},get status(){return status},get problem(){return problem},get streak(){return streak}};
})();

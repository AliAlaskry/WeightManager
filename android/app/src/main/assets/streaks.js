// A grace day is used only when the next achieved day bridges a single missed day.
// Explicit pauses suspend the calendar without granting goal XP.
function shiftKey(key,amount){
  const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+amount);return dateKey(d);
}
function ensureStreakPolicy(){
  if(!Array.isArray(state.streakPauses))state.streakPauses=[];
}
function validStreakDate(k){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(k))return false;
  const d=new Date(k+'T12:00:00');return !isNaN(d)&&dateKey(d)===k;
}
function pausedOn(key){
  return state.streakPauses.some(p=>p.start<=key&&(!p.end||key<p.end));
}
function openPause(){
  return state.streakPauses.find(p=>!p.end)||null;
}
function gapDays(from,to){
  const result=[];
  for(let k=shiftKey(from,1);k<to;k=shiftKey(k,1)){
    if(!pausedOn(k))result.push(k);
    if(result.length>1)break;
  }
  return result;
}
function canGrace(gap,lastGrace){
  return gap.length===1&&(!lastGrace||gap[0]>=shiftKey(lastGrace,7));
}
function streakRuns(){
  const achieved=Object.keys(state.days).filter(k=>validStreakDate(k)&&k<=today()&&!pausedOn(k)&&goalStatus(state.days[k])==='achieved').sort();
  const credits=new Map();
  for(const c of state.challengeClaims)credits.set(c.date,(credits.get(c.date)||0)+n(c.xp));
  const runs=[];let run=null,previous='',lastGrace='';
  for(const k of achieved){
    const gap=previous?gapDays(previous,k):[];
    const bridge=previous&&canGrace(gap,lastGrace);
    if(!run||(gap.length&&!bridge)){
      run={dates:[],grace:[],xp:0};runs.push(run);
    }else if(bridge){run.grace.push(gap[0]);run.xp+=credits.get(gap[0])||0;lastGrace=gap[0]}
    run.dates.push(k);run.xp+=goalXp+(credits.get(k)||0);previous=k;
  }
  return runs;
}
function activeStreak(runs){
  const run=runs.at(-1);if(!run)return null;
  const last=run.dates.at(-1),yesterday=shiftKey(today(),-1);
  if(last>=yesterday)return run;
  // The open day can still continue after one eligible missed day.
  const gap=gapDays(last,today()),lastGrace=runs.flatMap(r=>r.grace).at(-1)||'';
  return gap.length===0||canGrace(gap,lastGrace)?run:null;
}
function startPause(){
  if(openPause())return;
  const hasCredit=state.challengeClaims.some(c=>c.date===today())||goalStatus(state.days[today()])==='achieved';
  state.streakPauses.push({start:hasCredit?shiftKey(today(),1):today(),end:null});
  if(save()){closeSheet();render();notice(hasCredit?'يبدأ التوقف غداً':'تم إيقاف الاستمرارية مؤقتاً')}
}
function resumePause(){
  const p=openPause();if(!p)return;
  if(p.start>=today())state.streakPauses.splice(state.streakPauses.indexOf(p),1);
  else p.end=today();
  if(save()){closeSheet();render();notice('تم استئناف الاستمرارية')}
}
function pauseSheet(){
  const p=openPause();
  sheet(p?'استئناف الاستمرارية':'إيقاف مؤقت',p?
    '<p>التوقف مسجل من '+esc(p.start)+'. استأنف عندما تكون مستعداً.</p>'+btn('استئناف','resumePause()','primary'):
    '<p>يتوقف عداد السلسلة مؤقتاً أثناء السفر أو المرض. لن تُمنح نقاط هدف الطاقة خلال التوقف، ويمكنك الاستئناف وقتما تريد.</p>'+
      btn('تفعيل التوقف','startPause()','primary'));
}

// Fixed, optional challenges. Claims are self-reported and credited once per period.
const goalXp=40;
const challengeCatalog=Object.freeze([
  {id:'plan',period:'daily',name:'خططت لوجباتي',xp:20},
  {id:'move',period:'daily',name:'تحركت 5 دقائق أو أكثر',xp:20},
  {id:'review',period:'daily',name:'راجعت يومي',xp:10},
  {id:'water',period:'daily',name:'شربت الماء بانتظام',xp:15},
  {id:'sleep',period:'daily',name:'اهتممت بروتين نومي',xp:15},
  {id:'protein',period:'daily',name:'أضفت مصدراً للبروتين لوجباتي',xp:20},
  {id:'weeklyMove',period:'weekly',name:'تحركت في 3 أيام هذا الأسبوع',xp:60},
  {id:'weeklyPlan',period:'weekly',name:'خططت للوجبات في 3 أيام',xp:50},
  {id:'weeklyReview',period:'weekly',name:'راجعت اتجاه أسبوعي',xp:40},
  {id:'monthlyReview',period:'monthly',name:'راجعت تقدمي خلال الشهر',xp:100},
  {id:'monthlyRoutine',period:'monthly',name:'حافظت على روتين أختاره معظم الشهر',xp:120}
]);
const periodLabels={daily:'يومية',weekly:'أسبوعية',monthly:'شهرية'};
function challengePeriod(period,key=today()){
  if(period==='daily')return 'd:'+key;
  if(period==='monthly')return 'm:'+key.slice(0,7);
  const d=new Date(key+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+1)%7);return 'w:'+dateKey(d);
}
function ensureHabitGoals(){
  if(state.challengeSchema===1&&Array.isArray(state.challengeClaims)&&Array.isArray(state.selectedChallenges))return;
  const old=Array.isArray(state.habitGoals)?state.habitGoals:null;
  const known=new Set(challengeCatalog.map(g=>g.id));
  state.selectedChallenges=[...new Set([...(old?old.filter(g=>known.has(g.id)).map(g=>g.id):['plan','move','review']),
    'weeklyMove','weeklyReview','monthlyReview'])];
  state.challengeClaims=[];
  // Preserve credits already earned, including goals that are no longer offered.
  for(const [date,d] of Object.entries(state.days)){
    if(date>today())continue;
    for(const [id,c] of Object.entries(d.habitChecks||{})){
      const xp=Math.max(0,Math.min(100,n(c?.xp)));
      if(xp)state.challengeClaims.push({id,date,period:'d:'+date,xp,legacy:true});
    }
  }
  state.challengeSchema=1;
}
function claimFor(g,key=today()){
  const period=challengePeriod(g.period,key);
  return state.challengeClaims.find(c=>c.id===g.id&&c.period===period);
}
function claimChallenge(i){
  const g=challengeCatalog[i];if(!g||!state.selectedChallenges.includes(g.id)||pausedOn(today()))return;
  const period=challengePeriod(g.period),index=state.challengeClaims.findIndex(c=>c.id===g.id&&c.period===period);
  if(index>=0)state.challengeClaims.splice(index,1);
  else state.challengeClaims.push({id:g.id,period,date:today(),xp:g.xp});
  if(save()){render();notice(index>=0?'تم إلغاء الإنجاز':'أحسنت! +'+g.xp+' XP')}
}
let challengeDraft=null;
function selectChallenge(i,enabled){
  const g=challengeCatalog[i];if(!g)return;
  if(!challengeDraft)return;
  if(enabled)challengeDraft.add(g.id);else challengeDraft.delete(g.id);
}
function manageChallenges(){
  challengeDraft=new Set(state.selectedChallenges);
  sheet('اختر أهدافك','<p class="muted">اختر الأهداف التي تناسبك. النقاط ثابتة لكل هدف، ويمكنك تغيير اختيارك لاحقاً.</p>'+
    Object.entries(periodLabels).map(([p,label])=>'<h3>أهداف '+label+'</h3>'+
      challengeCatalog.map((g,i)=>g.period===p?'<label class="challengeChoice"><input type="checkbox" '+
        (state.selectedChallenges.includes(g.id)?'checked':'')+' onchange="selectChallenge('+i+',this.checked)"><span>'+esc(g.name)+
        '</span><small>+'+fmt(g.xp)+' XP</small></label>':'').join('')).join('')+
    btn('تم','finishChallengeSelection()','primary'));
}
function finishChallengeSelection(){
  if(!challengeDraft)return;state.selectedChallenges=[...challengeDraft];challengeDraft=null;
  if(save()){closeSheet();render();notice('تم تحديث أهدافك')}
}
function dailyChallengeProgress(){
  const daily=challengeCatalog.filter(g=>g.period==='daily'&&state.selectedChallenges.includes(g.id));
  return {total:daily.length,done:daily.filter(g=>claimFor(g)).length};
}
function habitCard(){
  const goals=challengeCatalog.map((g,i)=>[g,i]).filter(([g])=>state.selectedChallenges.includes(g.id));
  return '<section class="card habitCard"><div class="sectionHead"><div><small>إنجازاتك</small><h2>أهدافك المختارة</h2></div>'+
    btn('اختيار الأهداف','manageChallenges()','quiet')+'</div>'+
    (pausedOn(today())?'<p class="muted">الأهداف متوقفة مؤقتاً أثناء إيقاف الاستمرارية.</p>':'')+
    (goals.length?Object.entries(periodLabels).map(([p,label])=>{
      const group=goals.filter(([g])=>g.period===p);if(!group.length)return '';
      return '<h3>'+label+'</h3>'+group.map(([g,i])=>{
        const c=claimFor(g);
        return '<button type="button" class="habitRow '+(c?'checked':'')+'" aria-pressed="'+!!c+'" '+(pausedOn(today())?'disabled':'')+' onclick="claimChallenge('+i+')">'+
          '<span class="habitCheck">'+(c?'✓':'+')+'</span><b>'+esc(g.name)+'</b><small>+'+fmt(c?.xp??g.xp)+' XP</small></button>';
      }).join('');
    }).join(''):'<p class="muted">اختر هدفاً جاهزاً للبدء.</p>')+
    '<small class="muted">تتجدد الأهداف اليومية كل يوم، والأسبوعية السبت، والشهرية أول الشهر.</small></section>';
}

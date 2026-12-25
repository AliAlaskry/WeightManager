// Self-reported daily goals. Each goal can award XP once per day.
const goalXp=40,levelXp=200;
function ensureHabitGoals(){
  if(!Array.isArray(state.habitGoals))state.habitGoals=[
    {id:'plan',name:'خططت لوجباتي',xp:20},
    {id:'move',name:'تحركت 5 دقائق أو أكثر',xp:20},
    {id:'review',name:'راجعت يومي',xp:10}
  ];
}
function habitChecks(d){return d?.habitChecks||{}}
function habitXpTotal(){
  return Object.entries(state.days).filter(([k])=>k<=today()).reduce((sum,[,d])=>
    sum+Object.values(habitChecks(d)).reduce((v,c)=>v+Math.max(0,Math.min(100,n(c.xp))),0),0);
}
function toggleHabit(i){
  const g=state.habitGoals[i];if(!g)return;const id=g.id;
  const d=day();if(!d.habitChecks)d.habitChecks={};
  const checked=!!d.habitChecks[id],before=engagementStats().level;
  if(checked)delete d.habitChecks[id];else d.habitChecks[id]={name:g.name,xp:g.xp};
  if(save()){
    render();
    const level=engagementStats().level;
    notice(checked?'تم إلغاء الإنجاز':level>before?'مبروك! وصلت للمستوى '+level:'أحسنت! +'+g.xp+' XP');
  }
}
function habitCard(){
  const checks=habitChecks(day()),goals=state.habitGoals;
  return '<section class="card habitCard"><div class="sectionHead"><div><small>إنجازاتك اليومية</small><h2>أهداف اليوم</h2></div>'+
    btn('تعديل الأهداف','manageHabits()','quiet')+'</div>'+
    (goals.length?goals.map((g,i)=>'<button type="button" class="habitRow '+(checks[g.id]?'checked':'')+
      '" aria-pressed="'+!!checks[g.id]+'" onclick="toggleHabit('+i+')"><span class="habitCheck">'+
      (checks[g.id]?'✓':'+')+'</span><b>'+esc(g.name)+'</b><small>+'+fmt(checks[g.id]?.xp??g.xp)+' XP</small></button>').join(''):
      '<p class="muted">أضف هدفاً يناسب يومك.</p>')+'</section>';
}
function manageHabits(){
  sheet('أهدافك اليومية','<p class="muted">اختر أهدافاً مناسبة وحدد XP لكل هدف. تُحفظ نقاط الإنجازات السابقة كما كانت.</p>'+
    state.habitGoals.map((g,i)=>'<div class="listRow"><div><b>'+esc(g.name)+'</b><small>'+fmt(g.xp)+' XP</small></div>'+
      btn('تعديل','editHabit('+i+')','quiet')+'</div>').join('')+
    btn('+ هدف جديد','editHabit(-1)','primary'));
}
function editHabit(i){
  const g=state.habitGoals[i];
  sheet(g?'تعديل الهدف':'هدف جديد','<form onsubmit="saveHabit(event,'+i+')">'+
    field('name','اسم الهدف',g?.name||'','text','required maxlength="60"')+
    field('xp','نقاط الإنجاز XP',g?.xp||20,'number','required min="5" max="100" step="5"')+
    '<div class="actions"><button>حفظ الهدف</button>'+(g?btn('حذف الهدف','deleteHabit('+i+')','danger'):'')+'</div></form>');
}
function saveHabit(e,i){
  e.preventDefault();const f=new FormData(e.target),name=String(f.get('name')).trim(),xp=Number(f.get('xp'));
  if(!name||!Number.isInteger(xp)||xp<5||xp>100||xp%5!==0){notice('راجع اسم الهدف والنقاط');return}
  if(state.habitGoals.some((g,j)=>j!==i&&g.name===name)){notice('الهدف موجود بالفعل');return}
  if(i<0)state.habitGoals.push({id:uniqueId(),name,xp});else Object.assign(state.habitGoals[i],{name,xp});
  if(save()){render();notice('تم حفظ الهدف')}
}
function deleteHabit(i){
  if(!state.habitGoals[i]||!confirm('حذف الهدف؟ ستبقى نقاط الإنجازات السابقة.'))return;
  state.habitGoals.splice(i,1);if(save()){render();notice('تم حذف الهدف')}
}

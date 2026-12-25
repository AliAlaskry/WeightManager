// Optional, offline comparison of user-shared snapshots. Nothing is uploaded automatically.
const friendPrefix='WMFRIEND1:';
function weekStart(key){
  const d=new Date(key+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+1)%7);return dateKey(d);
}
function validDayKey(k){
  if(typeof k!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(k))return false;
  const d=new Date(k+'T12:00:00');return !isNaN(d)&&dateKey(d)===k;
}
function activeDaysInWeek(week){
  const weight=Object.values(state.days).some(d=>(d.activities||[]).some(a=>!n(a.weight)))?n(latest()):0;
  return Object.entries(state.days).filter(([k,d])=>k>=week&&k<=today()&&weekStart(k)===week&&
    (d.activities||[]).reduce((sum,a)=>sum+activityValues(a,weight).minutes,0)>=5).length;
}
function socialState(){
  if(!state.social)state.social={id:uniqueId(),nickname:'',peers:[]};
  if(!Array.isArray(state.social.peers))state.social.peers=[];
  return state.social;
}
function ownFriendCard(){
  const s=socialState(),week=weekStart(today()),stats=engagementStats();
  return {id:s.id,name:s.nickname,week,asOf:today(),active:activeDaysInWeek(week),streak:stats.streak,level:stats.level};
}
function encodeFriend(card){return friendPrefix+JSON.stringify(card)}
function parseFriend(raw){
  const pos=raw.indexOf(friendPrefix);if(pos<0||raw.length>2000)throw Error();
  const x=JSON.parse(raw.slice(pos+friendPrefix.length).trim());
  if(!x||typeof x.id!=='string'||!/^[a-z0-9]{8,40}$/.test(x.id)||
    typeof x.name!=='string'||!x.name.trim()||x.name.length>24||
    !validDayKey(x.week)||!validDayKey(x.asOf)||weekStart(x.asOf)!==x.week||x.asOf>today()||
    !Number.isInteger(x.active)||x.active<0||x.active>7||
    !Number.isInteger(x.streak)||x.streak<0||x.streak>100000||
    !Number.isInteger(x.level)||x.level<1||x.level>100000)throw Error();
  return {id:x.id,name:x.name.trim(),week:x.week,asOf:x.asOf,active:x.active,streak:x.streak,level:x.level};
}
function saveNickname(e){
  e.preventDefault();const name=new FormData(e.target).get('nickname').trim();
  if(!name||name.length>24)return;socialState().nickname=name;
  if(save()){render();notice('تم حفظ الاسم المستعار')}
}
function previewFriend(){
  const c=ownFriendCard();if(!c.name){notice('اكتب اسماً مستعاراً أولاً');return}
  sheet('مشاركة بطاقة التقدم','<p>ستشارك الاسم المستعار وأيام الحركة هذا الأسبوع والاستمرارية والمستوى وتاريخ التحديث.</p>'+
    '<div class="inboxMessage"><b>'+esc(c.name)+'</b><p>'+fmt(c.active)+' يوم حركة · 🔥 '+fmt(c.streak)+' يوم · مستوى '+fmt(c.level)+'</p></div>'+
    '<p class="muted">لا تتضمن البطاقة الوزن أو الطعام أو السعرات. يمكنك إلغاء المشاركة.</p>'+
    btn('مشاركة البطاقة','shareFriend()','primary'));
}
function shareFriend(){
  const c=ownFriendCard();if(!c.name)return;
  const text=c.name+' · '+fmt(c.active)+' أيام حركة هذا الأسبوع · استمرارية '+fmt(c.streak)+' · مستوى '+fmt(c.level)+'\n'+encodeFriend(c);
  if(save())Native.shareText(text);
}
function importFriend(){
  sheet('إضافة بطاقة صديق','<form onsubmit="saveFriend(event)"><label>الصق بطاقة صديقك<textarea name="card" required maxlength="2000" rows="5"></textarea></label>'+
    '<button>إضافة البطاقة</button></form>');
}
function saveFriend(e){
  e.preventDefault();try{
    const c=parseFriend(String(new FormData(e.target).get('card'))),s=socialState();
    if(c.id===s.id){notice('هذه بطاقتك');return}
    const i=s.peers.findIndex(p=>p.id===c.id);
    if(i>=0&&s.peers[i].asOf>c.asOf){notice('لديك بطاقة أحدث لهذا الصديق');return}
    if(i>=0)s.peers[i]=c;else s.peers.push(c);
    if(save()){render();notice('تم تحديث بطاقات الأصدقاء')}
  }catch{notice('البطاقة غير صالحة أو تاريخها غير متاح')}
}
function removeFriend(i){
  const s=socialState();if(!s.peers[i])return;
  if(!confirm('حذف بطاقة هذا الصديق؟'))return;
  s.peers.splice(i,1);if(save())render();
}
function friendsPage(){
  const s=socialState(),own=ownFriendCard(),current=s.peers.filter(c=>c.week===own.week);
  const rows=[{...own,name:s.nickname||'أنت',own:true},...current].sort((a,b)=>b.active-a.active);
  const list=rows.map(c=>{
    const rank=1+rows.filter(x=>x.active>c.active).length;
    return '<div class="listRow"><div><b>'+fmt(rank)+' · '+esc(c.name)+(c.own?' (أنت)':'')+'</b><small>🔥 '+fmt(c.streak)+
      ' يوم · مستوى '+fmt(c.level)+(c.own?'':' · تحديث '+esc(c.asOf))+'</small></div><b>'+fmt(c.active)+'/٧</b></div>';
  }).join('');
  app.innerHTML='<div class="pageTitle"><h1>تحدي الأصدقاء</h1></div>'+
    '<section class="card"><h2>بطاقتك</h2><form onsubmit="saveNickname(event)">'+
    field('nickname','اسم مستعار',s.nickname,'text','required maxlength="24"')+'<button>حفظ الاسم</button></form>'+
    '<div class="actions">'+btn('مشاركة بطاقتي','previewFriend()','primary')+btn('إضافة بطاقة صديق','importFriend()')+'</div></section>'+
    '<section class="card"><h2>ترتيب الأسبوع</h2><p class="muted">يوم حركة ٥ دقائق أو أكثر يحتسب مرة واحدة. التعادل مسموح.</p>'+
    list+'<small>الترتيب من آخر بطاقات تبادلتموها. البيانات ذاتية ويمكن تحديثها بمشاركة بطاقة جديدة.</small></section>'+
    (s.peers.length?'<section class="card"><h2>البطاقات المحفوظة</h2>'+s.peers.map((c,i)=>
      '<div class="listRow"><div><b>'+esc(c.name)+'</b><small>'+esc(c.asOf)+(c.week!==own.week?' · أسبوع سابق':'')+'</small></div>'+
      btn('حذف','removeFriend('+i+')','quiet')+'</div>').join('')+'</section>':'')+
    '<p class="muted">المشاركة اختيارية وتتم يدوياً. لا توجد حسابات أو مزامنة تلقائية.</p>';
}
function friendsTeaser(){
  return '<section class="card"><div class="sectionHead"><h2>تحدي الأصدقاء</h2>'+btn('فتح','go(\'friends\')','quiet')+
    '</div><p class="muted">قارن أيام الحركة الأسبوعية مع أصدقائك بتبادل بطاقات التقدم.</p></section>';
}

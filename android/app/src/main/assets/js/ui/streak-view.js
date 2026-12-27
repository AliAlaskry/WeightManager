// The fixed streak bar and its details sheet.
const StreakView=(()=>{
  const days=n=>n===2?'يومان':Numbers.whole(n)+(n===1?' يوم':n>2&&n<=10?' أيام':' يوماً');
  /** The same after a preposition: «لمدة يومين». */
  const daysOf=n=>n===2?'يومين':days(n);
  /** 1 نقطة، 3 نقاط، 40 نقطة: only 3 to 10 take the plural. */
  const points=n=>{const v=Math.round(n),last=v%100;return Numbers.whole(v)+(last>=3&&last<=10?' نقاط':' نقطة')};
  const shields=s=>html`<span class="shields" aria-label="دروع ${s.shields} من 2">${[0,1].map(i=>html`<i class="${i<s.shields?'on':''}">${icon('shield')}</i>`)}</span>`;
  function mood(s){
    if(s.sick)return 'محفوظة أثناء وضع المرض';
    if(s.repair)return 'سلسلة '+days(s.repair.count)+' قابلة للاسترجاع';
    if(s.today==='calm')return 'هادئة اليوم، ورقمك محفوظ';
    if(s.today==='logged'||s.today==='within')return 'اليوم اتحسب 👏';
    if(s.balance<0)return 'يوم داخل الهدف يكبّرها';
    return s.count?'سجّل وجبتين لتكبر':'سجّل وجبتين لتبدأ';
  }
  function bar(s){
    return html`<button type="button" class="streak ${s.balance<0||s.sick?'calm':''}" ${Actions.tap('streakDetails')}>
      <span class="flame" aria-hidden="true">🔥</span><b class="count">${Numbers.whole(s.count)}</b>
      <span class="mood"><b>${s.count===1?'يوم استمرارية':'أيام استمرارية'}</b><small>${mood(s)}</small></span>
      ${shields(s)}<span class="xp"><bdi dir="ltr">${s.todayXp?'+':''}${Numbers.whole(s.todayXp)}</bdi><small>نقاط اليوم</small></span></button>`;
  }
  function balance(s){
    const {minBalance,maxBalance}=Streak.rules,share=v=>(v-minBalance)/(maxBalance-minBalance)*100;
    return html`<div class="balance"><div class="between"><b>رصيدك</b><b dir="ltr" class="${s.balance<0?'warn':'good'}">${Numbers.signed(s.balance)}</b></div>
      <div class="scale" aria-hidden="true"><i class="zero" style="right:${share(0)}%"></i><i class="dot" style="right:${share(s.balance)}%"></i></div>
      <small>${s.balance<0?'الرقم ثابت ولن يضيع. أي يوم داخل هدفك يكبّره.':'يغطي الأيام التي تأكل فيها أكثر من هدفك.'}</small></div>`;
  }
  function details(){
    const s=Session.streak,next=Streak.nextMilestone(s.count);
    Overlay.sheet('سلسلتك',html`<div class="hero"><span class="flame">🔥</span><b>${days(s.count)}</b><small>${mood(s)}</small></div>
      ${balance(s)}
      <div class="stats three">${Ui.stat('أفضل سلسلة',days(s.best.count))}${Ui.stat('اليوم كسبت',points(s.todayXp))}${Ui.stat('المحطة القادمة',days(next))}</div>
      <ul class="rules"><li>اليوم يتحسب بتسجيل وجبتين.</li><li>درع جديد كل 7 أيام، ويغطي يوماً فائتاً وحده.</li>
        <li>لو فاتك يوم بلا درع، سجّل اليومين التاليين لترجع سلسلتك.</li></ul>
      ${Ui.button('السجل والإنجازات',Actions.tap('openAwards'),'soft wide')}`);
  }
  Actions.register({streakDetails:details,openAwards:()=>Router.visit('journey','awards')});
  return {bar,balance,days,daysOf,points,mood};
})();

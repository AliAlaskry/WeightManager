// The card that stays until what went over the target is covered, and the ways to cover it.
const RecoveryView=(()=>{
  const state=()=>Session.state,w=Numbers.whole;
  const walkText=s=>'مشي '+(s.pace==='fast'?'سريع':'متوسط')+' '+w(s.minutes)+' دقيقة'+(s.days>1?' يومياً لمدة '+StreakView.daysOf(s.days):' مرة واحدة');
  const cutText=s=>'تقليل '+w(s.cut)+' سعرة '+(s.cutDays>1?'يومياً لمدة '+StreakView.daysOf(s.cutDays):'في يوم واحد');
  const describe=s=>s.id==='cut'?cutText(s):s.id==='half'?walkText(s)+'، ثم '+cutText(s):walkText(s);
  const titles={fast:'ارجع بأسرع وقت',steady:'مشي مريح',half:'نصف بالمشي ونصف بالأكل',cut:'تقليل بسيط من الأكل'};
  const chosen=r=>state().recovery.opened===r.opened?Recovery.solutions(state(),r.left).find(s=>s.id===state().recovery.choice):null;

  function card(){
    const r=Recovery.evaluate(state());
    if(r.cleared)return html`<section class="card recovery done"><b>رجعت لهدفك 👏</b><small>غطيت ${w(r.paid)} سعرة، وانتهى الموضوع.</small></section>`;
    if(!r.left)return '';
    const s=chosen(r),e=Journal.energy(state(),Dates.today()),over=e.remaining<0,limit=s?.cut&&!over?html`<small>حاول تقف اليوم عند ${w(e.target-s.cut)} سعرة.</small>`:'';
    return html`<section class="card recovery"><div class="between"><b>${over?'يوم واحد لا يغيّر رحلتك':'الرجوع للهدف'}</b>${Ui.menu([['تجاهل وكمّل عادي','ignoreRecovery']],'إجراءات الرجوع للهدف')}</div>
      <div class="between"><small>باقي ${w(r.left)} من ${w(r.total)} سعرة</small><small>${r.paid?'غطيت '+w(r.paid):''}</small></div>${Ui.bar(r.paid/r.total)}
      ${s?html`<p>${describe(s)}</p>${limit}`:html`<p class="muted">اختر الطريقة الأسهل عليك. البطاقة تبقى حتى تكتمل.</p>`}
      <div class="row">${s?.minutes?Ui.button('مشيت '+w(s.minutes)+' دقيقة',Actions.tap('recoveryWalk',s.minutes,s.pace),'small'):''}${Ui.button(s?'تغيير الحل':'اختر حلاً',Actions.tap('recoveryOptions'),'small '+(s?'soft':''))}</div></section>`;
  }
  function options(){
    const r=Recovery.evaluate(state()),list=Recovery.solutions(state(),r.left),balance=Session.streak.balance,delay=Recovery.delay(state(),r.left);
    const row=(title,text,action,tag)=>html`<button type="button" class="plain item" ${action}><span class="grow"><b>${title}</b><small>${text}</small></span>${tag?html`<span class="badge">${tag}</span>`:''}</button>`;
    Overlay.sheet('الرجوع للهدف · '+w(r.left)+' سعرة',html`<p class="muted">مرتبة من الأصعب إلى الأسهل. لا تفوّت وجبة، ولا تأكل أقل من احتياجك.</p>
      ${list.map((s,i)=>row(titles[s.id],describe(s),Actions.tap('chooseRecovery',s.id),i?'':'الأصعب'))}
      ${row('كمّل عادي',(delay===1?'هدفك يتأخر حوالي يوم فقط':'هدفك يتأخر حوالي '+StreakView.daysOf(delay))+(balance>=0?'، ورصيد سلسلتك يغطيها.':'، وسلسلتك محفوظة وتنتظر رجوعك للهدف.'),Actions.tap('ignoreRecovery'),'الأسهل')}`);
  }
  Actions.register({recoveryOptions:options,
    chooseRecovery:id=>Changes.document(s=>{Object.assign(s.recovery,{choice:id,opened:Recovery.evaluate(s).opened})},'اتفقنا. البطاقة تتابع معك حتى تكتمل'),
    ignoreRecovery:()=>Changes.document(s=>{const today=Dates.today(),{left}=Recovery.evaluate(s),old=s.recovery.ignored;s.recovery.ignored={date:today,calories:left+(old?.date===today?old.calories:0)}},'تمام، كمّل عادي'),
    recoveryWalk:(minutes,pace)=>ActivityLog.walk(minutes,pace)});
  return {card};
})();

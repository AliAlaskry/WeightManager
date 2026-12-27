// Which screen is open. Screens register themselves; the router knows nothing about their content.
const Router=(()=>{
  const pages=new Map(),view={page:'day',section:'summary',detail:null,date:Dates.today()};
  /** Screens to return to, newest last. Tabs and the section rail start afresh. */
  const history=[];
  let lastToday=Dates.today(),quick=false;
  /** page: {focused: hides the bars, sections:[[id,label,icon]], render(view) -> markup, swipe(step) -> bool, live(view) -> bool} */
  const register=(id,page)=>pages.set(id,page);
  const $=s=>document.querySelector(s);

  function draw(){
    if(quick&&view.page!=='add')return;
    const setup=!Session.configured(),id=Session.status==='broken'?'recovery':setup?'setup':view.page,page=pages.get(id);
    document.body.dataset.page=id;
    $('#streakBar').hidden=$('#nav').hidden=id==='recovery'||setup||!!page.focused;
    const rail=!view.detail&&page.sections||[];
    $('#rail').hidden=!rail.length;document.body.classList.toggle('railed',!!rail.length);
    $('#rail').innerHTML=render(rail.map(([key,label,name])=>html`<button type="button" class="${view.section===key?'active':''}" aria-label="${label}"
      ${new Markup(view.section===key?'aria-current="true"':'')} ${Actions.tap('section',key)}>${icon(name)}<small>${label}</small></button>`));
    if(!$('#streakBar').hidden)$('#streakBar').innerHTML=render(StreakView.bar(Session.streak));
    $('#nav').innerHTML=render(navigation());
    $('#view').innerHTML=render(page.render(view));
  }
  function navigation(){
    const tab=([id,label,name])=>html`<button type="button" class="${view.page===id?'active':''}" ${new Markup(view.page===id?'aria-current="page"':'')} ${Actions.tap('go',id)}>${icon(name)}<span>${label}</span></button>`;
    return [...[['day','يومي','day'],['journey','رحلتي','journey']].map(tab),
      html`<button type="button" class="add" aria-label="تسجيل سريع" ${Actions.tap('quickAdd')}>${icon('plus')}</button>`,
      ...[['foods','الأطعمة','food'],['settings','الإعدادات','settings']].map(tab)];
  }
  function go(page,section,detail=null){
    history.length=0;show(page,section,detail);
  }
  function show(page,section,detail){
    Overlay.close();Selection.cancel();view.page=page;view.detail=detail;
    view.section=section||pages.get(page).sections?.[0][0]||'';
    if(page==='day'&&!detail&&!section)view.date=Dates.today();
    draw();$('#page').scrollTop=0;
  }
  const remember=()=>history.push({page:view.page,section:view.section,detail:view.detail,scroll:$('#page').scrollTop});
  /** Go somewhere for a moment: leaving it returns to this screen. */
  function visit(page,section,detail=null){remember();show(page,section,detail)}
  const open=detail=>{Selection.cancel();remember();view.detail=detail;draw();$('#page').scrollTop=0};
  const section=id=>{Selection.cancel();history.length=0;view.section=id;view.detail=null;draw();$('#page').scrollTop=0};
  function setDate(k){
    if(!Dates.valid(k)||k>Dates.today())return false;
    Selection.cancel();view.date=k;draw();return true;
  }
  /** Leave the current screen for the one it was opened from. */
  function leave(){
    Selection.cancel();
    const from=history.pop();
    if(from){Object.assign(view,{page:from.page,section:from.section,detail:from.detail});draw();$('#page').scrollTop=from.scroll;return true}
    if(view.detail){view.detail=null;draw();$('#page').scrollTop=0;return true}
    return false;
  }
  /** Android back: close the top layer, or report that nothing is left to close. */
  function back(){
    if(Overlay.isOpen()){Overlay.close();return true}
    if(quick){Quick.done('');return true}
    if(Selection.cancel()){Selection.redraw();return true}
    if(leave())return true;
    if(view.page!=='day'){go('day');return true}
    if(view.section!=='summary'){section('summary');return true}
    if(view.date!==Dates.today()){setDate(Dates.today());return true}
    return false;
  }
  /** After midnight an untouched "today" view follows the calendar. */
  function followToday(){
    const now=Dates.today();if(now===lastToday)return false;
    if(view.date===lastToday)view.date=now;
    lastToday=now;return true;
  }
  const swipe=step=>pages.get(view.page)?.swipe?.(step,view)||false;
  /** Screens with figures that move with the clock. */
  const refreshLive=()=>{if(Session.configured()&&pages.get(view.page).live?.(view))draw()};
  Actions.register({go:page=>go(page),section:id=>section(id),open:detail=>open(detail),back:()=>back(),setDate:(k,input)=>setDate(input?.value||k)});
  return {register,draw,go,visit,leave,open,section,refreshLive,setDate,back,swipe,followToday,view,set quick(v){quick=v},get quick(){return quick}};
})();

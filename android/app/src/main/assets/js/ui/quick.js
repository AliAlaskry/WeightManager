// Quick entry: the + button in the app, and the small window opened by the widget.
const Quick=(()=>{
  let finished=false;
  const routes={
    food:()=>AddPage.open(),move:()=>ActivityLog.openMove(),weight:()=>ActivityLog.openMeasure('weight'),
    sleep:()=>Actions.run('openSleep'),water:()=>Actions.run('openWater'),
    'water+':()=>ActivityLog.addWater(0.25),'walk10':()=>Actions.run('quickWalk',[10]),
    modes:()=>Router.visit('settings','','modes')
  };
  /** Entries go to the day on screen; anywhere else that is today. */
  function run(route){
    if(Router.view.page!=='day')Router.view.date=Dates.today();
    routes[route]?.();
  }
  function menu(){
    const shown=Router.view.page==='day'?Router.view.date:Dates.today();
    const entry=(route,label,name)=>html`<button type="button" class="soft tile" ${Actions.tap('route',route)}>${icon(name)}<b>${label}</b></button>`;
    Overlay.sheet('تسجيل سريع'+(shown===Dates.today()?'':' · '+Dates.label(shown)),html`<div class="tiles">${entry('food','أكل','food')}${entry('move','حركة','move')}${entry('water+','كوب ماء','water')}
      ${entry('weight','وزن','weight')}${entry('sleep','نوم','sleep')}${entry('walk10','مشي 10 د','move')}</div>`);
  }
  /** In the widget window every finished entry closes the window. */
  function done(message){if(finished)return;finished=true;Device.finish(message)}
  function start(route){
    Router.quick=true;document.body.classList.add('quick');
    if(!Session.configured()){done('افتح التطبيق لإكمال بياناتك أولاً');return}
    (routes[route]||routes.food)();
    Overlay.onClose=()=>setTimeout(()=>{if(!Overlay.isOpen()&&Router.view.page!=='add')done('')},0);
  }
  Actions.register({quickAdd:menu,route:run});
  return {start,done,has:route=>route in routes};
})();

// One path for every edit: change, save, redraw, tell the user, offer undo.
const Changes=(()=>{
  let undo=null;
  function announce(result,message,undoAction){
    if(!result.ok){Overlay.notice('تعذر الحفظ. صدّر نسخة احتياطية من الإعدادات.');return}
    if(result.milestone)Overlay.celebrate(StreakView.days(result.milestone)+' استمرارية','مبروك، التزامك يستحق الاحتفال');
    const goal=result.earned[0];
    Overlay.notice(goal?'🎯 '+goal.name+' +'+StreakView.points(goal.xp):message,undoAction);
  }
  /** Edit one day. The previous version of the day is kept for an immediate undo. */
  function day(k,edit,message,{weightChanged=false,close=true,onUndo=null}={}){
    Session.reloadIfChanged(); // Entries just made from the widget must not be overwritten.
    const before=state().days[k]?JSON.stringify(state().days[k]):null;
    edit(Session.day(k));
    const result=Session.commit(k,{weightChanged});
    undo={k,before,weightChanged,onUndo};
    if(close)Overlay.close();
    Router.draw();announce(result,message,Actions.tap('undo'));
    if(Router.quick&&(close||!result.ok))Quick.done(result.ok?message:'تعذر الحفظ، حاول من التطبيق');
    return result.ok;
  }
  /** Edit settings, library or goals. `undo` puts back what the edit removed. The message may be a function when it depends on the edit. */
  function document(edit,message,{undo:back=null}={}){
    Session.reloadIfChanged();edit(state());const result=Session.commit();
    Overlay.close();Router.draw();if(back)undo={document:back};announce(result,typeof message==='function'?message():message,back?Actions.tap('undo'):undefined);return result.ok;
  }
  const state=()=>Session.state;
  Actions.register({undo(){
    if(!undo)return;
    if(undo.document){const back=undo.document;undo=null;back(state());const ok=Session.commit().ok;Router.draw();Overlay.notice(ok?'تم التراجع':'تعذر الحفظ');return}
    const {k,before,weightChanged,onUndo}=undo;undo=null;onUndo?.();
    if(before)state().days[k]=JSON.parse(before);else delete state().days[k];
    const ok=Session.commit(k,{weightChanged}).ok;Router.draw();Overlay.notice(ok?'تم التراجع':'تعذر الحفظ');
  }});
  /** An undo prepared before the document was reloaded would drop newer entries. */
  const forgetUndo=()=>{undo=null};
  return {day,document,forgetUndo};
})();

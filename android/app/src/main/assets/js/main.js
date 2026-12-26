// Start-up and the functions Android calls.
Overlay.listen();Fields.listen(document);Actions.listen(document);
Swipe.listen(document.querySelector('#page'),document.querySelector('#view'),step=>Router.swipe(step));
Session.load();

const App={
  goBack:()=>Router.back(),
  receiveBackup:text=>SettingsPage.receiveBackup(text),
  reminderResult(ok){if(ok&&Router.view.detail==='reminder')Router.leave();else Router.draw();Overlay.notice(ok?'تم حفظ التذكير':'الإشعارات غير مسموحة. فعّلها من إعدادات Android.')},
  notice:message=>Overlay.notice(message),
  open(route){if(!Session.configured()){Router.draw();return}Router.go('day');if(Quick.has(route))Actions.run('route',[route])},
  /** The app came back to the front: pick up widget entries and a possible new day. */
  resume(){
    if(Router.quick)return;
    const changed=Session.reloadIfChanged(),newDay=Router.followToday();
    if(!changed&&!newDay)return;
    Changes.forgetUndo();
    if(newDay&&Session.configured())Session.commit();
    Overlay.close();Router.draw();
  }
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)App.resume()});
setInterval(()=>{if(document.hidden||Overlay.isOpen()||Router.quick)return;App.resume();Router.refreshLive()},60000);

const quickRoute=new URLSearchParams(location.search).get('quick');
if(quickRoute)Quick.start(quickRoute);
else{if(Session.configured())Session.commit();Router.draw()}

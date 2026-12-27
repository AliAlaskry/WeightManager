// Scenarios run inside the real page. Helpers ($, tap, menu, type, send, check, tick, day) come from browser-page.js.
module.exports={
  async foodLogging(){
    go('day','food');check($$('.meal').length===4,'four meals');
    tap('addFood',2);type($('.search'),'جبنه قريش');check($$('#results .item').length===1,'spelling variants');type($('.search'),'أكلة جديدة');check($('#results').textContent.includes('لا يوجد'),'empty result');
    tap('addMissingFood','أكلة جديدة');check($('[name=name]').value==='أكلة جديدة','name carried over');type($('[name=cal]'),'150');type($('[name=p]'),'9');send();check($('#portion')&&$('#sheet h2').textContent==='أكلة جديدة','straight to its portion');send();check(day().meals[2].items[0].snapshot.name==='أكلة جديدة','new food logged');tap('undo');tap('addFood',2);
    type($('.search'),'عيش بلدى');$('#results .item').click();check(['230','229'].some(v=>$('#preview').textContent.includes(v)),'preview '+$('#preview').textContent);
    tap('stepPortion','e0',1);check($('[name=quantity]').value==='1.5','step up');tap('stepPortion','e0',-1);type($('[name=quantity]'),'٢');check($('[name=quantity]').value==='2','latin digits');
    $('[name=unit][value=grams]').click();check($('[name=quantity]').value==='100','unit change resets amount');type($('[name=quantity]'),'0');send();check($('#sheet').open,'zero refused');type($('[name=quantity]'),'6000');send();check($('#sheet').open,'too much refused');
    type($('[name=quantity]'),'150');send('1');check($('#sheet').open&&day().meals[2].items[0].g===150,'add another keeps the picker');
    type($('.search'),'بيض');$('#results .item').click();send();check(!$('#sheet').open&&day().meals[2].items.length===2,'second food');
    tap('open','meal:2');tap('editItem',2,0);check($('[name=quantity]').value==='150','edit shows saved amount');type($('[name=quantity]'),'80');send();check(day().meals[2].items[0].g===80,'edited');
    menu('editItem',2,1);tap('swapFood');type($('.search'),'زبادي');$('#results .item').click();send();check(day().meals[2].items.length===2&&day().meals[2].items[1].snapshot.name.includes('زبادي'),'food swapped');
    menu('removeItem',2,1);check(day().meals[2].items.length===1,'removed');tap('undo');check(day().meals[2].items.length===2,'removal undone');
    menu('renameMeal',2);type($('[name=name]'),'');send();check($('#sheet').open,'empty name refused');type($('[name=name]'),'عشاء خفيف');send();check($('h1').textContent==='عشاء خفيف','renamed');
    tap('back');menu('newMeal');type($('[name=name]'),'بعد التمرين');send();check($$('.meal').length===5,'meal added');
    tap('addFood',4);tap('closeSheet');tap('addFood',4);$('#results .item').click();send();tap('open','meal:4');menu('deleteMeal',4);check($$('.meal').length===4,'meal deleted');tap('undo');check($$('.meal').length===5,'meal deletion undone');
    const xp=Session.streak.todayXp;menu('clearFood');check($('#sheet').open,'asks first');tap('clearFoodNow');check(!day().meals.some(m=>m.items.length),'cleared');tap('undo');check(day().meals[0].items.length===2&&Session.streak.todayXp===xp,'undo restores a counted day');
    // A food removed from the library can still be corrected in the log.
    Session.state.foods=Session.state.foods.filter(f=>f.id!=='e0');Session.commit();go('day','food');tap('open','meal:0');tap('editItem',0,1);type($('[name=g]'),'45');send();check(day().meals[0].items[1].g===45,'orphan edited');
  },
  async repeatMeal(){Session.day(Dates.today()).meals[1].items=[];Session.commit();go('day','food');tap('addFood',1);tap('repeatMeal');check(day().meals[1].items.length===1&&day().meals[1].items[0].at.startsWith(Dates.today()),'repeated today')},
  async movement(){
    go('day','move');const n=day().activities.length;tap('quickWalk',15);check(day().activities.length===n+1,'one-tap walk');
    menu('openMove',n);check($('[name=amount]').value==='15','edit walk');$('[name=mode]').value='distance';type($('[name=amount]'),'3');check($('#movePreview').textContent.includes('3.0 كم'),'distance preview');send();check(Math.round(day().activities[n].minutes)===40,'40 minutes');
    tap('openMove');type($('[name=amount]'),'abc');send();check($('.fieldError').textContent||$$('.fieldError').some(e=>e.textContent),'text refused');$('[name=type]').value='cycle';type($('[name=amount]'),'20');check($('[data-walk]').hidden,'walk options hidden');send();check(day().activities.at(-1).type==='cycle','cycling');
    menu('removeMove',n);check(day().activities.length===n+1,'one removed');menu('clearMoves');tap('clearMovesNow');check(!day().activities.length&&$('.empty'),'cleared');tap('undo');check(day().activities.length===n+1,'undone');
  },
  async health(){
    go('day','health');Session.day(Dates.today()).water='';Session.commit();Router.draw();check($('[data-tap=addWater]').disabled,'no negative water');
    for(let i=0;i<8;i++)tap('addWater',0.25);check(day().water===2&&claimed('water'),'water goal');tap('addWater',-0.25);check(!claimed('water'),'goal withdrawn');
    tap('openWater');type($('[name=value]'),'20');send();check($('#sheet').open,'20 litres refused');type($('[name=value]'),'2.3');send();check(day().water===2.3,'exact water');
    tap('setSleep',6);tap('openSleep');type($('[name=value]'),'7.5');send();check(day().sleep===7.5,'exact sleep');
    check($('[data-tap=openMeasure]').textContent==='تعديل','today is recorded');Router.setDate('2026-12-25');check($('[data-tap=openMeasure]').textContent==='سجّل وزن هذا اليوم','a button for that day');Router.setDate(Dates.today());
    tap('openMeasure','weight');type($('[name=value]'),'20');send();check($('#sheet').open,'20 kg refused');type($('[name=value]'),'102,9');send();check(day().weight===102.9,'weight');check(day().plan.weight===102.9,'plan follows');
    tap('undo');check(day().weight===103.4&&day().plan.weight===103.4,'weight undone with its plan');tap('openMeasure','waist');type($('[name=value]'),'108');send();check(day().waist===108,'waist');
    Session.day(Dates.today()).weight='';Session.commit(Dates.today(),{weightChanged:true});Router.draw();check($('[data-tap=openMeasure]').textContent==='سجّل وزن اليوم'&&$('.measure').textContent.includes('قبل 3 أيام'),'invites today: '+$('.measure').textContent);
    check($('.bar.blue'),'water target with its goal');Session.state.goals=[];Session.commit();Router.draw();check(!$('.bar.blue')&&$('[data-tap=openWater]').textContent.trim()==='2.3 لتر','water without a target');tap('addWater',0.25);check(day().water===2.55,'still logged');
  },
  async dayNavigation(){
    const v=Router.view,bar=$('#streakBar').innerHTML;tap('turnDay',-1);await tick(500);check(v.date===Dates.shift(Dates.today(),-1),'arrow back');check($('#streakBar').innerHTML===bar,'streak bar unchanged');
    drag(120);await tick(500);check(v.date===Dates.today(),'drag right goes forward');drag(120);await tick(500);check(v.date===Dates.today(),'no future');drag(-120);await tick(500);check(v.date===Dates.shift(Dates.today(),-1),'drag left goes back');
    drag(-20);await tick(500);check(v.date===Dates.shift(Dates.today(),-1),'small move ignored');drag(-80,200);await tick(500);check(v.date===Dates.shift(Dates.today(),-1),'vertical scroll ignored');
    const input=$('.date input');input.value='2026-12-16';input.dispatchEvent(new Event('change',{bubbles:true}));check(v.date==='2026-12-16','date picker');check(!Router.setDate('2027-01-01')&&!Router.setDate('x'),'future and invalid refused');
    tap('section','food');tap('addFood',3);$('#results .item').click();send();check(Session.state.days['2026-12-16'].meals[3].items.length===1&&!day().meals[3].items.length,'logs on the shown day');
    check(App.goBack()&&v.section==='summary'&&App.goBack()&&v.date===Dates.today(),'back steps');check(App.goBack()===false,'back leaves the app');
    go('foods');check(App.goBack()&&v.page==='day','back to daily');tap('streakDetails');check(App.goBack()&&!$('#sheet').open,'back closes a sheet');
  },
  async summary(){
    check($('.ring b').textContent==='672','remaining '+$('.ring b').textContent);check($('.effect').textContent.includes('أثر اليوم'),'effect line');tap('todayEffect');check($('.saved .active').textContent==='اليوم','opens today');App.goBack();check(Router.view.page==='day','and returns');tap('energyDetails');const t=$('#sheet').textContent;check(t.includes('2,171')||t.includes('2,080'),'explains target');check(t.includes('09:10'),'log order');tap('closeSheet');
    tap('route','food');check($('#sheet').open,'coach action');tap('closeSheet');
    Session.day(Dates.today()).meals[1].items[0].g=3000;Session.commit();Router.draw();check($('.ring.over')&&$('.ring').textContent.includes('فوق'),'over target');check($('.recovery').textContent.includes('لا يغيّر')&&!$('.coach'),'kind words, and one card');check($('.streak').classList.contains('calm')||Session.streak.balance>=0,'calm flame');
  },
  async goals(){
    const row=id=>$$('.goal').find(e=>e.textContent.includes(Goals.find(id).name)),status=id=>Goals.status(Session.state,Goals.find(id),Dates.today());
    tap('go','journey');tap('section','goals');check($$('.goal').length===3,'today first');tap('showGoals','weekly');check($$('.goal').length===3&&$('#view').textContent.includes('باقي 7 أيام'),'week');check(!$('[data-tap=quitGoal][data-args*=weeklyWeight]')&&row('weeklyWeight').matches('.done'),'a reached goal has no surrender');tap('showGoals','monthly');
    tap('quitGoal','monthlyMove');check(row('monthlyMove').matches('.quit')&&row('monthlyMove').textContent.includes('استسلمت · باقي 6 أيام'),'stays, surrendered: '+row('monthlyMove').textContent);check(![...row('monthlyMove').querySelectorAll('button')].some(b=>b.textContent!=='تراجع'),'only taking back');
    tap('resumeGoal','monthlyMove');check(status('monthlyMove')==='active','taken back');tap('showGoals','daily');
    tap('addGoal','daily');check(!$('#sheet').textContent.includes('اشرب'),'offers only what is missing');tap('addGoal','monthly');check($('#sheet .chips .active').textContent==='هذا الشهر','other period');tap('addGoal','daily');tap('pickGoal','plan');check(!$('#sheet').open&&row('plan'),'added');
    tap('addGoal','daily');tap('pickGoal','walk3');tap('addGoal','daily');check($('.tip')&&!$('[data-tap=pickGoal]'),'five a day are enough');tap('closeSheet');tap('quitGoal','walk3');tap('addGoal','daily');check($('[data-tap=pickGoal]'),'surrender frees a place');tap('closeSheet');
    go('day');check($$('.goal.quit').length===1,'visible on the day');tap('goalDetails','walk3');check($('#sheet').textContent.includes('وقته الأصلي'),'explains');tap('resumeGoal','walk3');check(status('walk3')==='active','back from the day page');
    tap('goalDetails','walk3');tap('quitGoal','walk3');Router.setDate('2026-12-25');check(!$('.goal.quit')&&!$('[data-tap=addGoal]'),'past days are only shown');Router.setDate(Dates.today());
    const xp=Session.streak.todayXp;tap('toggleGoal','plan');check(Session.streak.todayXp===xp+5,'XP given');tap('toggleGoal','plan');check(Session.streak.todayXp===xp,'XP taken back');
    tap('streakDetails');check($('#sheet .hero').textContent.includes('10'),'details');tap('openAwards');check(Router.view.section==='awards','to awards');check($('.total').textContent.includes('نقاطك')&&![$('#view'),$('#streakBar')].some(e=>e.textContent.includes('XP')),'one total, in words');
    Session.state.legacyRecord=null;Session.streak.runs.unshift(...Array.from({length:5},()=>({count:3,start:'2026-10-01',end:'2026-10-03',xp:60,shieldsUsed:0})));Router.draw();tap('allRuns');check($$('#sheet .item').length>5,'runs');App.goBack();App.goBack();check(Router.view.page==='day','back to the day it came from');
  },
  async selectOnFocus(){go('day','health');tap('openWater');const el=$('[name=value]');check(document.activeElement===el,'ready to type');el.value='12';el.blur();el.focus();await tick();check(el.selectionStart===0&&el.selectionEnd===2,'old value selected')},
  async milestone(){Session.state.days={};for(const i of [2,1]){const k=Dates.shift(Dates.today(),-i);log(k,2)}Session.commit();check(Session.streak.count===2,'two days');Changes.day(Dates.today(),d=>{for(const j of [0,1])d.meals[j].items=[{id:'e0',g:300,snapshot:{name:'x',cal:300,p:9}}]},'x');check($('.celebration')?.textContent.includes('3 أيام'),'celebrated')},
  async journey(){
    go('journey');check($('.chart polyline')&&$('.saved'),'chart and savings');const result=()=>$('.saved .result').textContent;check(result().includes('المتوقع الآن'),'since the last weight '+result());
    tap('savingsRange','today');check(result().includes('حتى الآن')&&result().includes('بنهاية اليوم'),'today '+result());const before=result();skew+=2*36e5;Router.refreshLive();check(result()!==before,'moves with the clock');
    tap('savingsRange','week');check(result().includes('سعرة في')&&result().includes('لم تُحسب'),'week '+result());tap('savingsRange','start');check(result().includes('بدأت بـ')&&JSON.parse(window.stored).savingsRange==='start','remembered');tap('savingsDetails');check($('#sheet').textContent.includes('7,700'),'explained');tap('closeSheet');
    tap('allReadings');check($$('#sheet .item').length===5,'readings and the start');tap('editStartWeight');type($('[name=value]'),'106');send();check(Session.state.settings.weight===106&&day().weight===103.4,'start corrected');
    Session.state.savingsRange='today';day().meals.forEach(m=>m.items=[]);Session.commit();Router.draw();check(result().includes('لم تسجل'),'no savings without food');go('day');check(!$('.effect'),'nor on the day');go('journey');
    tap('section','calendar');check($$('.calendar button').length===31&&$('.calendar .calm')&&$('.calendar .shield'),'december');check($$('.calendar button').filter(b=>b.disabled).length===5,'future closed');tap('shiftMonth',-1);check($$('.calendar button').length===30,'november');tap('shiftMonth',1);
    tap('openDay','2026-12-17');check(Router.view.page==='day'&&Router.view.date==='2026-12-17','opens the day');tap('turnDay',1);check(App.goBack()&&Router.view.section==='calendar','back to the calendar');go('journey');tap('route','weight');check($('#sheet h2').textContent==='وزن اليوم'&&Router.view.date===Dates.today(),'weight goes to today');tap('closeSheet');await tick(120);tap('go','day');check(Router.view.date===Dates.today(),'tab returns to today');
  },
  async library(){
    go('foods');check($$('.sections .tile').length===15,'sections');type($('.search'),'كشري');check($$('#library .item').length>=1,'search');type($('.search'),'');
    tap('open','category:legumes');check($$('.badge.reference').length>5,'sources');tap('foodInfo');check($('#sheet').textContent.includes('100 جم'),'info');tap('closeSheet');
    tap('editFood','','legumes');type($('[name=name]'),'صنف تجربة');type($('[name=cal]'),'10');type($('[name=p]'),'90');send();check($('#sheet').open,'impossible values');type($('[name=cal]'),'400');send();const f=food('صنف تجربة');check(f?.category==='legumes','added');
    tap('editFood','','legumes');type($('[name=name]'),'صنف تجربه');type($('[name=cal]'),'400');type($('[name=p]'),'9');send();check($('#sheet').open,'same name refused');tap('closeSheet');
    menu('editFood',f.id);type($('[name=name]'),'<b>صنف</b>');type($('[name=cal]'),'410');send();check(!$('#view .item b b')&&$('#view').textContent.includes('<b>صنف</b>'),'names are escaped');
    menu('editUnits',f.id);tap('addUnit');const inputs=$$('.unitRow:last-child input');type(inputs[0],'طبق');type(inputs[1],'250');send();check(Session.state.foods.find(x=>x.id===f.id).units[0].grams===250,'unit');
    menu('editUnits',f.id);tap('addUnit');const again=$$('.unitRow:last-child input');type(again[0],'طبق');type(again[1],'10');send();check($('#sheet').open,'duplicate unit refused');$('.unitRow:last-child [data-tap=removeUnit]').click();send();menu('editUnits',f.id);tap('resetUnits',f.id);check(!Session.state.foods.find(x=>x.id===f.id).units,'units reset');
    menu('deleteFood',f.id);tap('deleteFoodNow',f.id);check(!Session.state.foods.some(x=>x.id===f.id),'deleted');tap('back');
    menu('editCategory','');type($('[name=name]'),'بقوليات');send();check($('#sheet').open,'same section refused');type($('[name=name]'),'قسمي');send();check($$('.sections .tile').length===16,'section added');
    tap('open','category:fruit');const count=Session.state.foods.filter(x=>x.category==='fruit').length;menu('editCategory','fruit');type($('[name=name]'),'فاكهة');send();menu('deleteCategory','fruit');tap('deleteCategoryNow','fruit');check(Session.state.foods.filter(x=>x.category==='uncategorized').length===count,'foods kept');
    tap('open','category:uncategorized');check($$('#view .list .item').length===count,'unsorted section opens');
  },
  async recipe(){
    go('foods');menu('newRecipe');const add=(n,g)=>{type($('[name=food]'),n);type($('[name=grams]'),g);$('.ingredient').requestSubmit()};
    add('شيء غير موجود','5');check(!$('[name=makes]'),'unknown ingredient');add('رز أبيض جاف','200');add('زيت طعام','20');add('زيت طعام','500');tap('removeIngredient',2);
    type($('[name=name]'),'رز البيت');type($('[name=makes]'),'600');check($('#recipePreview').textContent.includes('سعرة'),'live values');const form=$('[name=makes]').form;form.requestSubmit();
    const r=food('رز البيت'),rice=food('رز أبيض جاف'),oil=food('زيت طعام');check(r.cal===Math.round((rice.cal*2+oil.cal*.2)/6),'recipe kcal '+r.cal);check(Catalogue.provenance(r).level==='calculated','calculated badge');
  },
  async modes(){
    go('settings','','modes');const count=Session.streak.count;tap('toggleSick');check(Session.streak.sick&&Session.streak.count===count,'sick keeps the count');check($('.streak .mood').textContent.includes('المرض'),'bar says so');go('day');check($('.coach').textContent.includes('سلامتك'),'coach');tap('route','modes');tap('toggleSick');check(Router.view.page==='day','returns by itself');check(!Session.streak.sick&&!Session.state.streakPauses.length,'same-day end leaves no trace');
    go('settings','','modes');tap('setTrip',2);check(Journal.travelLevel(Session.state,Dates.today())===2,'travelling');go('day');check($('.date').textContent.includes('✈️')&&$('.segmented .active'),'plane by the date');const target=Journal.energy(Session.state,Dates.today()).target;tap('setTravel',0);check(Journal.energy(Session.state,Dates.today()).target<target,'day level');
    go('settings','','modes');tap('setTrip',1);tap('open','modes');tap('endTrip');check(Journal.travelLevel(Session.state,Dates.today())==null&&!Session.state.travelPeriods.length,'trip over');
  },
  async settings(){
    for(const id of ['profile','modes','reminder','widget','data']){go('settings');tap('open',id);check($('#view .card'),id)}
    go('settings','','profile');type($('[name=age]'),'15');$('#view form').requestSubmit();check(Session.state.settings.age===24,'under 18 refused');type($('[name=age]'),'25');type($('[name=rate]'),'0.5');$('[name=sex]').value='';$('#view form').requestSubmit();check(Session.state.settings.age===24,'sex needed');$('[name=sex]').value='male';$('#view form').requestSubmit();check($('#ratePreview')&&Session.state.settings.age===24,'asks from which day');send();check(Session.state.settings.age===25&&day().plan.rate===.5&&Session.state.settings.weight===105,'profile saved');check(!Router.view.detail,'back to the list');
    tap('open','profile');check(!$('[name=weight]')&&!$('[name=waterGoal]')&&$('#view').textContent.includes('103.4 كجم'),'weight is shown, not edited');tap('route','weight');type($('[name=value]'),'103');send();check(day().weight===103&&Router.view.detail==='profile','recorded from here');
    go('settings','','reminder');$('[name=enabled]').checked=true;$('[name=time]').value='20:30';$('#view form').requestSubmit();check(calls.setReminder+''==='true,20,30','reminder '+calls.setReminder);App.reminderResult(false);check($('#toast').textContent.includes('غير مسموحة')&&Router.view.detail==='reminder','refused permission');App.reminderResult(true);check(!Router.view.detail,'saved reminder returns');
    go('settings','','widget');tap('pinWidget');check(calls.pinWidget,'pin');go('settings','','data');tap('exportData');check(JSON.parse(calls.exportJson[0]).days,'export');tap('importData');check(calls.importJson,'import opens');
  },
  async backups(){
    go('settings','','data');Session.state.days[Dates.shift(Dates.today(),-1)].plan.calories=900;tap('recalculate');check($('#sheet').textContent.includes('→'),'difference shown');tap('applyRecalculation');check(Session.state.days[Dates.shift(Dates.today(),-1)].plan.calories>1500,'repaired');tap('recalculate');check($('#sheet').textContent.includes('سليمة'),'then clean');tap('closeSheet');
    App.receiveBackup('nonsense');check($('#toast').textContent.includes('غير صالح'),'bad file');App.receiveBackup('{"settings":{},"foods":[],"days":{"x":null}}');check(!$('#sheet').open,'damaged file');
    const text=window.stored;Changes.day(Dates.today(),d=>{d.water=9},'x');App.receiveBackup(text);tap('closeSheet');check(day().water===9,'cancel keeps data');App.receiveBackup(text);tap('applyImport');check(day().water===1.5,'imported');
    Changes.day(Dates.today(),d=>{d.water=9},'x');window.backup=text;go('settings','','backups');tap('restore','daily-2026-12-25');check(day().water===1.5,'restored');window.backup='';go('settings','','backups');tap('restore','daily-2026-12-25');check(day().water===1.5&&$('#toast').textContent.includes('تعذر'),'empty copy refused');
  },
  async midnight(){Router.go('day');skew+=11*36e5;App.resume();check(Router.view.date==='2026-12-27'&&day().meals.every(m=>!m.items.length),'new day open');check(Session.streak.count===10&&$('.streak .xp').textContent.startsWith('0'),'count kept');Router.setDate('2026-12-20');skew+=864e5;App.resume();check(Router.view.date==='2026-12-20','a chosen day stays')},
  async widgetWhileOpen(){
    const other=JSON.parse(window.stored);other.days[Dates.today()].water=3;window.stored=JSON.stringify(other);tap('section','move');tap('quickWalk',5);check(day().water===3&&JSON.parse(window.stored).days[Dates.today()].water===3,'widget entry survives an app edit');
    const later=JSON.parse(window.stored);later.days[Dates.today()].water=4;window.stored=JSON.stringify(later);App.resume();check(day().water===4,'resume reloads');widgetTaps.push({id:1,date:Dates.today(),at:Dates.today()+'T13:00:00.000',kind:'water'});App.resume();check(day().water===4.25&&!widgetTaps.length,'one-tap entry taken');App.resume();check(day().water===4.25,'only once');
  },
  async saveFails(){window.failing=true;go('day','health');tap('addWater',.25);check($('#toast').textContent.includes('تعذر'),'told');window.failing=false;tap('addWater',.25);check(JSON.parse(window.stored).days[Dates.today()].water===2,'both saved later')},
  async quickAdd(){for(const r of ['food','move','weight','sleep']){tap('quickAdd');tap('route',r);check($('#sheet').open&&$('#sheet form,#sheet .search'),r);tap('closeSheet');await tick(150)}const w=day().water,n=day().activities.length;tap('quickAdd');tap('route','water+');check(day().water===w+.25&&!$('#sheet').open,'cup');tap('quickAdd');tap('route','walk10');check(day().activities.length===n+1,'walk')},
  async appRoutes(){for(const r of ['food','weight','move','sleep']){App.open(r);check($('#sheet').open,r)}App.open('home');check(!$('#sheet').open&&Router.view.page==='day','home')},
  async screenFit(){
    const visit=[['day','summary'],['day','food'],['day','food','meal:0'],['day','move'],['day','health'],['journey','weight'],['journey','goals'],['journey','calendar'],['journey','awards'],['foods'],['foods','','category:mixed'],['foods','','bulk'],['settings'],...['profile','modes','reminder','widget','data','backups'].map(d=>['settings','',d])];
    const basket=()=>{Actions.run('addMany');for(const f of ['e0','x126','f35'])if(!Basket.has(f))Actions.run('pickFood',[f])};
    const sheets=[()=>Actions.run('addMany'),()=>{Actions.run('addFood',[2]);Actions.run('pickSection',['market'])},()=>{basket();Actions.run('openBasket')},()=>Actions.run('whatIf',[500]),()=>Actions.run('proteinSources'),()=>Actions.run('foodInfo',['x126']),()=>Actions.run('editFood',['x126']),()=>{day().meals[1].items[0].g=1500;Session.commit();Actions.run('recoveryOptions')},()=>Actions.run('streakDetails'),()=>Actions.run('addGoal',['weekly']),()=>Actions.run('goalDetails',['move',Dates.today()]),()=>Actions.run('allReadings'),()=>Actions.run('addFood',[2]),()=>Actions.run('pickFood',['e0']),()=>Actions.run('energyDetails',[Dates.today()]),()=>Actions.run('openMove'),()=>Actions.run('savingsDetails'),()=>Actions.run('quickAdd'),()=>Actions.run('editUnits',['e0']),()=>Actions.run('newRecipe'),()=>Actions.run('recalculate')];
    const fit=(root,name)=>{for(const el of root.querySelectorAll('button,input,select,b,p,h1,h2,small')){const r=el.getBoundingClientRect();if(!r.width||el.closest('.chips')||el.matches('.date input'))continue;check(r.left>=-1&&r.right<=innerWidth+1,name+' overflows: '+el.textContent.slice(0,20));if(el.matches('button'))check(r.height>=36&&r.width>=32,name+' small button: '+el.textContent.slice(0,20)+' '+Math.round(r.width)+'x'+Math.round(r.height))}};
    const failures=[],attempt=fn=>{try{fn()}catch(e){failures.push(e.message)}};
    for(const v of visit){go(...v);const name=v.join('/');attempt(()=>fit(document.body,name));
      const rail=$('#rail');if(!rail.hidden){const r=rail.getBoundingClientRect();attempt(()=>check($$('#view .card').every(c=>c.getBoundingClientRect().left>=r.right-1),name+' under the rail'));attempt(()=>check(r.top>=$('#streakBar').getBoundingClientRect().bottom-1&&r.bottom<=$('#nav').getBoundingClientRect().top+1,name+' rail height'))}}
    go('day');for(const [i,open] of sheets.entries()){open();attempt(()=>fit($('#sheet'),'sheet '+i));Overlay.close()}
    check(!failures.length,[...new Set(failures)].slice(0,6).join(' | '));
  },
  async basket(){
    const total=()=>day().meals.flatMap(m=>m.items).length,n=total(),left=()=>$('#basketSummary').textContent;go('day','food');tap('addMany');check(!$('#basketBar button'),'nothing chosen');
    tap('pickMeal',2);type($('.search'),'عيش بلدي');$('#results .item').click();check($('#results .picked')&&$('#basketBar button').textContent.includes('1'),'chosen, sheet stays');type($('.search'),'جلاش باللحمة');$('#results .item').click();type($('.search'),'بطاطس مقلية');$('#results .item').click();$('#results .item').click();check(Basket.count()===2,'tap again removes');$('#results .item').click();
    tap('openBasket');check($$('.basketLine').length===3&&left().includes('المتبقي')&&left().includes('بروتين'),'effect of the whole meal');const before=left();tap('basketStep',1,1);check(left()!==before,'step changes the totals');type($('[name=q1]'),'8');check($('.impact').matches('.slower,.gain')&&left().includes('ستتجاوز'),'says it goes over '+left());check(total()===n,'nothing logged yet');
    check($('[data-tap=applyLighter]'),'offers a lighter way');tap('applyLighter');check(left()!==before&&$$('.basketLine').length===3,'applied');type($('[name=q0]'),'0');send();check($('#sheet').open,'zero refused');type($('[name=q0]'),'1');
    const unit=$('[name=u0]');unit.value='grams';unit.dispatchEvent(new Event('change',{bubbles:true}));check($('[name=q0]').value==='100','unit changed');tap('basketRemove',2);check($$('.basketLine').length===2,'removed');tap('basketMore');check(Basket.count()===2&&$('#results'),'back to choosing');tap('openBasket');
    tap('keepBasket');type($('[name=name]'),'عشايا');send();check(Session.state.savedMeals.length===1&&$$('.basketLine').length===2,'kept, basket open');send();check(!$('#sheet').open&&total()===n+2&&day().meals[2].items.length===2&&!Basket.count(),'logged together');tap('undo');check(total()===n,'one undo for all');
  },
  async plans(){
    const eaten=()=>Journal.energy(Session.state,Dates.today()).eaten,before=eaten();go('day','food');const plan=()=>{tap('addMany');tap('pickMeal',1);for(const name of ['صدور فراخ','رز أبيض']){type($('.search'),name);$('#results .item').click()}tap('openBasket');tap('planBasket')};
    plan();check(Session.state.mealPlans.length===1&&eaten()===before&&$('.plan'),'planned, not counted');tap('openPlan');const id=Session.state.mealPlans[0].id;type($('[name=q0]'),'2');tap('planBasket');check(Session.state.mealPlans.length===1&&Session.state.mealPlans[0].id===id&&Session.state.mealPlans[0].items[0].portion?.quantity===2,'plan edited');
    tap('eatPlan',id);check(eaten()>before&&!Session.state.mealPlans.length&&day().meals[1].items.length===3,'eaten');tap('undo');check(eaten()===before&&Session.state.mealPlans.length===1,'undo brings the plan back');tap('openPlan',id);send();check(!Session.state.mealPlans.length&&eaten()>before,'logged from the review');
    plan();tap('deletePlan');check(!Session.state.mealPlans.length&&!$('.plan'),'cancelled');tap('addMany');type($('.search'),'رز أبيض');$('#results .item').click();tap('openBasket');tap('clearBasket');check(!Basket.count()&&!$('#sheet').open,'emptied');
  },
  async savedMeals(){
    go('day','food');tap('open','meal:0');menu('keepMeal',0);send();const kept=Session.state.savedMeals[0];check(kept.name==='الفطار'&&kept.items.length===2,'kept from a logged meal');menu('keepMeal',0);send();check($('#sheet').open&&Session.state.savedMeals.length===1,'same name refused');tap('closeSheet');tap('back');
    // Its food may be gone from the library by the time it is used.
    Session.state.foods=Session.state.foods.filter(f=>f.id!=='f12');Session.commit();tap('addFood',3);tap('pickSection','kept');tap('logKept',kept.id);check(day().meals[3].items.length===2&&day().meals[3].items[0].at.startsWith(Dates.today()),'one tap');
    tap('addFood',3);tap('pickSection','kept');tap('openKept',kept.id);check($$('.basketLine').length===2,'reviewed first');tap('clearBasket');tap('addFood',3);tap('pickSection','kept');menu('deleteKept',kept.id);check(!Session.state.savedMeals.length&&day().meals[3].items.length===2,'removed, log stays');
  },
  async sections(){
    go('day','food');tap('addFood',2);check($$('#results .item').length<=6&&$$('#results .tiles button').length>=15,'short start, then sections');tap('pickSection','market');check($$('#results .item').length>30&&$('#results h3').textContent.includes('سوبر'),'one section');tap('pickSection','');check($$('#results .tiles button').length>=15,'back');
    type($('.search'),'عيش بلدي');$('#results .item').click();tap('toggleFavourite','e0');check(Session.state.foods.find(f=>f.id==='e0').favourite&&$('.star.on'),'favourite');tap('closeSheet');tap('addFood',2);tap('pickSection','favourites');check($$('#results .item').length===1,'its own section');$('#results .item').click();tap('toggleFavourite','e0');check(!('favourite' in Session.state.foods.find(f=>f.id==='e0')),'taken back');
    tap('closeSheet');tap('addFood',2);tap('pickMode',true);check($('.segmented .active').textContent==='أكثر من صنف','both ways in one place');tap('pickMode',false);$('#results .item').click();check($('#portion')&&$('#preview .impact'),'single food shows its effect too');
    type($('[name=quantity]'),'30');check($('#preview .impact').matches('.slower,.gain'),'warns before logging');
  },
  async bulk(){
    go('foods');menu('open','bulk');const box=$('#bulkText'),count=Session.state.foods.length,eaten=Journal.energy(Session.state,Dates.today()).eaten;document.execCommand=()=>true;tap('copyFormat');check($('#toast').textContent.includes('تم النسخ'),'format copied');tap('reviewBulk');check($('#toast').textContent.includes('اكتب')&&!$('#sheet').open,'empty refused');
    type(box,'جلاش بالسبانخ، 240، 8، قطعة=120، صينية=900\nعيش بلدي، 260، 9\nغلط، 50، 40\nبسكويت البيت، 142، 2، لكل=30');$('[name=bulkSection]').value='mixed';tap('reviewBulk');const t=$('#sheet').textContent;check($$('#sheet .badge.estimate').length===1&&t.includes('←')&&t.includes('سطر 3'),'reviewed '+t);tap('saveBulk');
    const added=food('جلاش بالسبانخ');check(Session.state.foods.length===count+2&&added.category==='mixed'&&added.units.length===2&&food('عيش بلدي').cal===260&&food('بسكويت البيت').cal===473.3,'saved');check(Journal.energy(Session.state,Dates.today()).eaten===eaten,'log unchanged');check($('#bulkText').value.trim()==='غلط، 50، 40','the wrong line waits');
    const select=$('[name=bulkLoad]');select.value='legumes';select.dispatchEvent(new Event('change',{bubbles:true}));check($('#bulkText').value.split('\n').length>10,'section loaded');tap('reviewBulk');check(!$$('#sheet .badge.estimate').length,'reads its own text');tap('closeSheet');type($('#bulkText'),'بليلة خاصة، 100، 3');tap('reviewBulk');tap('saveBulk');check(Router.view.detail!=='bulk'&&food('بليلة خاصة'),'then returns');
    menu('editFood','');type($('[name=name]'),'شيبسي العلبة');type($('[name=cal]'),'160');type($('[name=p]'),'2');type($('[name=per]'),'30');send();const chips=food('شيبسي العلبة');check(chips.cal===533.3&&chips.p===6.67&&chips.units[0].grams===30,'label values per 30 g '+chips.cal);
  },
  async recovery(){
    const over=()=>Recovery.evaluate(Session.state).left;check(!$('.recovery'),'nothing to follow');day().meals[1].items[0].g=1600;Session.commit();Router.draw();const first=over();check(first>200&&$('.recovery').textContent.includes('باقي'),'card '+first);tap('recoveryOptions');check($$('#sheet .item').length===5&&$('#sheet .item').textContent.includes('الأصعب')&&$$('#sheet .item').at(-1).textContent.includes('الأسهل'),'hardest to easiest');
    tap('chooseRecovery','steady');check($('.recovery').textContent.includes('مشي متوسط')&&$('[data-tap=recoveryWalk]'),'chosen');skew+=864e5;App.resume();check($('.recovery')&&over()===first&&$('.recovery').textContent.includes('مشي متوسط'),'still there tomorrow');tap('recoveryWalk');check(over()<first,'walk counts');
    tap('recoveryOptions');tap('chooseRecovery','cut');check($('.recovery').textContent.includes('تقف اليوم عند'),'a limit for today');menu('ignoreRecovery');check(!$('.recovery')&&over()===0,'ignored');check(JSON.parse(window.stored).recovery.ignored,'remembered');
  },
  async protein(){go('day');tap('proteinSources');check($$('#sheet .source').length===3&&$('#sheet').textContent.includes('%'),'sources');const idea=$('#sheet [data-tap=logFood]');check(idea,'ideas');idea.click();check($('#portion'),'straight to its portion');send();check(day().meals.flatMap(m=>m.items).length===4,'logged')},
  async whatIf(){go('journey');tap('whatIf');check($('#whatIf').textContent.includes('حرقك'),'explained');tap('whatIf',1000);const big=$('#whatIf').textContent;check(big.includes('زيادة فعلية')&&big.includes('أكثر'),'gain '+big);type($('[name=over]'),'200');check($('#whatIf').textContent.includes('أبطأ'),'still losing');send();check(!$('#sheet').open,'closed')},
  async rateDate(){
    const plans=()=>Object.fromEntries(Object.entries(Session.state.days).map(([k,d])=>[k,d.plan?.rate])),change=v=>{go('settings','','profile');type($('[name=rate]'),v);$('#view form').requestSubmit()};change('0.5');check($('#sheet').textContent.includes('من أي يوم')&&$('#ratePreview').textContent.includes('كما هي'),'asks');tap('closeSheet');check(Session.state.settings.rate===.3,'closing changes nothing');
    change('0.5');tap('rateStart','2026-12-15');check($('[name=from]').value==='2026-12-15'&&$('#ratePreview').textContent.includes('سابقة'),'warns about past days');type($('[name=from]'),'2026-12-24');send();const p=plans();check(p['2026-12-24']===.5&&p['2026-12-26']===.5&&p['2026-12-23']===.3&&Session.state.settings.rate===.5,'from that day only');
    change('0.4');window.failing=true;send();check($('#toast').textContent.includes('تعذر')&&Session.state.settings.rate===.5,'failure changes nothing');window.failing=false;
  },
  async quickWater(){check(window.finished?.includes('لتر')&&saved().water===1.75,'one tap')},
  async quickWalk(){check(window.finished&&saved().activities.length===2,'one tap')},
  async quickFood(){check($$('.chips button').length===4&&getComputedStyle($('#nav')).display==='none','only the sheet');const n=()=>saved().meals.flatMap(m=>m.items).length,before=n();$('#results .item').click();send('1');await tick();check(window.finished===null&&n()===before+1&&$('#sheet').open,'add another stays open');$('#results .item').click();send();await tick();check(window.finished?.includes('تم تسجيل')&&n()===before+2,'then closes')},
  async quickWeight(){type($('[name=value]'),'102');send();await tick();check(window.finished&&saved().weight===102,'weight')},
  async quickMove(){type($('[name=amount]'),'25');send();await tick();check(window.finished&&saved().activities.length===2,'move')},
  async quickSleep(){type($('[name=value]'),'8');send();await tick();check(window.finished&&saved().sleep===8,'sleep')},
  async quickCancel(){const before=window.stored;tap('closeSheet');for(let i=0;i<40&&window.finished===null;i++)await tick(50);check(window.finished===''&&window.stored===before,'closed, nothing written: '+window.finished)},
  async quickFailure(){check(window.finished?.includes('تعذر'),'says it failed: '+window.finished)},
  async quickNewUser(){check(window.finished?.includes('افتح التطبيق'),'asks to set up')},
  async firstRun(){check($('[name=height]')&&$('#nav').hidden&&$('#streakBar').hidden,'setup');$('#view form').requestSubmit();check(!Session.configured(),'empty refused');for(const [k,v] of [['age','٢٤'],['height',174],['weight',105]])type($('[name='+k+']'),v);$('[name=sex]').value='male';$('#view form').requestSubmit();check($('.ring')&&!$('#nav').hidden,'daily page');App.open('food');$('#results .item').click();send();check(day().meals.some(m=>m.items.length),'first food')},
  async firstRunImport(){tap('importData');App.receiveBackup(window.backup);tap('applyImport');check(Session.streak?.count===10,'moved from another phone')},
  async broken(){check($('#view').textContent.includes('تعذرت')&&$('#nav').hidden,'recovery');tap('exportProblem');check(calls.exportJson[0]==='{"days":','raw copy');tap('retryLoad');App.resume();check(window.stored==='{"days":','file untouched');tap('restore','daily-2026-12-25');check(Session.streak?.count===10&&$('.ring'),'recovered')}
};

const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const elements = {};
const ctx = vm.createContext({
  document: {body:{append(){}},querySelector: k => k==='#moveForm'?null:(elements[k] ?? (elements[k] = {style: {}, innerHTML: '', prepend() {},remove(){}})),
    createElement: () => ({setAttribute() {}, remove() {}})},
  window: {scrollTo() {}}, Native: {read: () => '', write: () => true},
  FormData: class {constructor(data){this.data=data} [Symbol.iterator](){return Object.entries(this.data)[Symbol.iterator]()} get(k){return this.data[k]}},
  setTimeout() {}, clearTimeout() {}, Date, structuredClone, alert: m => {throw Error(m)}, confirm: () => true
});
for (const file of ['foods.js','nutrition-review.js', 'domain.js', 'ui.js', 'metrics.js', 'interaction.js', 'energy-view.js',
  'library.js','portions.js','goal-streak.js','goals.js','streaks.js','engagement.js','weekly.js','bulk.js','reminders.js','validation.js','dashboard.js']) {
  vm.runInContext(fs.readFileSync('android/app/src/main/assets/' + file, 'utf8'), ctx, {filename: file});
  if (file === 'domain.js') ctx.WM = ctx.window.WM;
}
assert.match(elements['#app'].innerHTML, /لنبدأ/);
vm.runInContext("state.settings={weight:105,height:174,age:24,sex:'male',activity:1.2,rate:0.3};go('today')", ctx);
assert.match(elements['#app'].innerHTML, /طاقة اليوم/);
assert.match(elements['#nav'].innerHTML, /onclick="go\('today'\)"/);
vm.runInContext("go('progress')", ctx);
assert.match(elements['#app'].innerHTML, /تفاصيل الحساب/);
assert.equal(vm.runInContext('state.foods.length', ctx), 131);
assert.equal(vm.runInContext("state.foods.find(f=>f.id==='e0').cal",ctx),254);
assert.equal(vm.runInContext("state.foods.find(f=>f.id==='e33').p",ctx),26.15);
assert.match(vm.runInContext("nutritionBasis(state.foods.find(f=>f.id==='e0'))",ctx),/2006/);
assert.equal(vm.runInContext("(()=>{const s={foods:[{...originalNutrition.get('e0'),cal:300}],days:{}};ensureNutrition(s);return s.foods[0].cal})()",ctx),300);
assert.equal(vm.runInContext("(()=>{const s={foods:[{...originalNutrition.get('e0')}],days:{a:{meals:[{items:[{id:'e0',g:100}]}]}}};ensureNutrition(s);return s.days.a.meals[0].items[0].snapshot.cal===260&&s.foods[0].cal===254})()",ctx),true);
assert.equal(vm.runInContext('WM.plan(state.settings).bmr', ctx), 2022.5);
assert.equal(vm.runInContext("movementValues(4.5,'distance','normal',105).minutes",ctx),60);
assert.equal(vm.runInContext("movementValues(60,'time','normal',105).distance",ctx),4.5);
assert.equal(vm.runInContext("dailyNumbers(day()).balance < 0",ctx),true);
assert.equal(vm.runInContext("dailyNumbers(day()).adjusted===dailyNumbers(day()).target+dailyNumbers(day()).exercise",ctx),true);
assert.equal(vm.runInContext("movementValues(4.5,'distance','normal',105).burn > 0",ctx),true);
assert.equal(vm.runInContext('signedEnergy(-500)',ctx),'−500');
assert.equal(vm.runInContext('signedEnergy(200)',ctx),'+200');
assert.equal(vm.runInContext('signedEnergy(0)',ctx),'0');
assert.equal(vm.runInContext('computeEnergy({calories:2300,protein:90},[{burn:400,minutes:30,distance:2}],{bmr:2000,calories:2100,protein:110}).balance',ctx),-500);
assert.equal(vm.runInContext('computeEnergy({calories:2800,protein:90},[{burn:400,minutes:30,distance:2}],{bmr:2000,calories:2100,protein:110}).balance',ctx),0);
assert.match(vm.runInContext("menuButton([['حذف','deleteFood',[1],true]])",ctx), /aria-haspopup="menu"/);
vm.runInContext("day().waist=90;updateMeasures({preventDefault(){},target:{weight:'104.5',waist:''}})",ctx);
assert.equal(vm.runInContext('day().waist',ctx),90);
assert.equal(vm.runInContext('day().weight',ctx),104.5);
vm.runInContext("updateMeasures({preventDefault(){},target:{weight:'104',waist:''}})",ctx);
assert.equal(vm.runInContext('day().weight',ctx),104);
assert.equal(vm.runInContext("Object.keys(state.days).length",ctx),1);
assert.equal(vm.runInContext("state.categories.length",ctx),10);
assert.equal(vm.runInContext("state.foods.every(f=>!!f.category)",ctx),true);
assert.equal(vm.runInContext("builtinCategory.size",ctx),131);
assert.equal(vm.runInContext("state.foods.every(f=>f.category===builtinCategory.get(f.id))",ctx),true);
assert.equal(vm.runInContext("logStatus(day())",ctx),'partial');
vm.runInContext("day().water=1;save()",ctx);
assert.equal(vm.runInContext("logStatus(day())",ctx),'complete');
assert.equal(vm.runInContext("state.engagement.goalRewarded.length",ctx),0);
vm.runInContext("save()",ctx);
assert.equal(vm.runInContext("state.engagement.goalRewarded.length",ctx),0);
vm.runInContext("day().meals[0].items.push({id:'f0',g:100});day().activities.push({type:'walk',amount:10});applyBulk('items',0)",ctx);
assert.equal(vm.runInContext("day().meals[0].items.length",ctx),0);
assert.equal(vm.runInContext("day().activities.length",ctx),1);
vm.runInContext("undoBulk()",ctx);
assert.equal(vm.runInContext("day().meals[0].items.length",ctx),1);
vm.runInContext("applyBulk('moves')",ctx);
assert.equal(vm.runInContext("day().activities.length",ctx),0);
vm.runInContext("undoBulk();applyBulk('snacks')",ctx);
assert.equal(vm.runInContext("day().meals.some(m=>m.name==='سناك')",ctx),false);
vm.runInContext("undoBulk();const oldCategory=state.categories[0].id;state.foods[0].category=oldCategory;deleteCategory(0);ensureCategories()",ctx);
assert.equal(vm.runInContext("state.foods[0].category",ctx),'uncategorized');
assert.equal(vm.runInContext("state.categories.length",ctx),9);
assert.equal(vm.runInContext("goalAssessment(1800,2000,0,1500,false).status",ctx),'pending');
assert.equal(vm.runInContext("goalAssessment(1800,2000,0,1500,true).status",ctx),'achieved');
assert.equal(vm.runInContext("goalAssessment(2100,2000,150,1500,true).status",ctx),'achieved');
assert.equal(vm.runInContext("goalAssessment(2100,2000,0,1500,true).status",ctx),'over');
assert.equal(vm.runInContext("goalAssessment(700,2000,0,1500,true).status",ctx),'review');
vm.runInContext("day().meals=[{name:'غداء',items:[{id:'f0',g:100,snapshot:{cal:1800,p:20}}]}];confirmGoalDay()",ctx);
assert.equal(vm.runInContext("goalStatus(day())",ctx),'achieved');
assert.equal(vm.runInContext("engagementStats().streak",ctx),1);
assert.equal(vm.runInContext("state.engagement.goalRewarded.length",ctx),1);
vm.runInContext("day().meals[0].items[0].g=200;save()",ctx);
assert.equal(vm.runInContext("goalStatus(day())",ctx),'pending');
assert.equal(vm.runInContext("!!day().energyClose",ctx),false);
assert.equal(vm.runInContext("engagementStats().streak",ctx),0);
assert.equal(vm.runInContext("bestStreakStats().days>=0",ctx),true);
assert.equal(vm.runInContext("weeklySummary().closed>=0",ctx),true);
vm.runInContext("go('progress')",ctx);
assert.match(elements['#app'].innerHTML,/تقويم الاستمرارية/);
assert.match(elements['#app'].innerHTML,/openCalendarDay/);
vm.runInContext("go('food')",ctx);
assert.match(elements['#editResults'].innerHTML,/إجراءات القسم/);
vm.runInContext("go('settings')",ctx);
assert.match(elements['#app'].innerHTML,/التذكيرات/);
assert.equal(vm.runInContext("normalizeDigits('١٢٫٥')",ctx),'12.5');
assert.equal(vm.runInContext("normalizeDigits('۱۲٫۵')",ctx),'12.5');
assert.equal(vm.runInContext("unitAmount(state.foods[0],'half',2)",ctx),80);
assert.equal(vm.runInContext("state.foods.every(f=>unitsFor(f).length>=1&&unitsFor(f).every(u=>u.grams>0))",ctx),true);
assert.equal(vm.runInContext("unitAmount(state.foods.find(f=>f.id==='f31'),'piece',1)",ctx),1);
assert.equal(vm.runInContext("unitAmount(state.foods.find(f=>f.id==='f31'),'spoon',1)",ctx),9);
assert.equal(vm.runInContext("unitsFor(state.foods.find(f=>f.id==='f14'))[0].id",ctx),'grams');
assert.equal(vm.runInContext("unitsFor(state.foods.find(f=>f.id==='e16'))[0].id",ctx),'spoon');
assert.equal(vm.runInContext("unitsFor(state.foods.find(f=>f.id==='e36'))[0].id",ctx),'grams');
assert.equal(vm.runInContext("state.foods.every(f=>Number.isFinite(f.cal)&&f.cal>=0&&f.cal<=900&&Number.isFinite(f.p)&&f.p>=0&&f.p<=100)",ctx),true);
assert.equal(vm.runInContext("(()=>{const s={nutritionSchema:1,foods:[{...originalNutrition.get('e68'),cal:660,p:20}],days:{a:{meals:[{items:[{id:'e68',g:100}]}]}}};ensureNutrition(s);return s.foods[0].cal===595&&s.days.a.meals[0].items[0].snapshot.cal===660})()",ctx),true);
assert.equal(vm.runInContext("(()=>{const s=structuredClone(state);s.foods.find(f=>f.id==='f9').cal=999;ensureNutrition(s);return s.foods.find(f=>f.id==='f9').cal})()",ctx),999);
assert.equal(vm.runInContext("unitsFor(state.foods[0]).at(-1).id",ctx),'grams');
const beforeXp=vm.runInContext("engagementStats().todayXp",ctx);
vm.runInContext("claimChallenge(0)",ctx);
assert.equal(vm.runInContext("engagementStats().todayXp",ctx),beforeXp+20);
vm.runInContext("claimChallenge(0);claimChallenge(6)",ctx);
assert.equal(vm.runInContext("engagementStats().todayXp",ctx),beforeXp+60);
assert.equal(vm.runInContext("state.challengeClaims.filter(c=>c.id==='weeklyMove').length",ctx),1);
vm.runInContext("claimChallenge(6)",ctx);
assert.equal(vm.runInContext("engagementStats().todayXp",ctx),beforeXp);
assert.equal(vm.runInContext("challengePeriod('monthly','2026-12-25')",ctx),'m:2026-12');
assert.equal(vm.runInContext(`(()=>{
  const oldDays=state.days,oldClaims=state.challengeClaims;
  try{
    const keys=recentKeys(3);state.days={};state.challengeClaims=[];
    for(const k of keys.slice(0,2)){
      const d=blank();d.meals[0].items=[{id:'f0',g:100,snapshot:{cal:1800,p:10}}];
      d.energyClose={fingerprint:foodFingerprint(d),baseTarget:2100,minimum:1500};state.days[k]=d;
    }
    state.challengeClaims=[{id:'plan',date:keys[0],xp:20},{id:'weeklyMove',date:keys[1],xp:60},
      {id:'old',date:keys[2],xp:100}];
    const s=engagementStats();return s.streak===2&&s.streakXp===160&&s.todayXp===60&&bestStreakStats().xp===160;
  }finally{state.days=oldDays;state.challengeClaims=oldClaims}
})()`,ctx),true);
assert.equal(vm.runInContext(`(()=>{
  const oldDays=state.days,oldClaims=state.challengeClaims,oldPauses=state.streakPauses;
  try{
    state.days={};state.challengeClaims=[];state.streakPauses=[];
    for(const offset of [0,-2,-3,-5]){
      const k=shiftKey(today(),offset),d=blank();
      d.meals[0].items=[{id:'f0',g:100,snapshot:{cal:1800,p:10}}];
      d.energyClose={fingerprint:foodFingerprint(d),baseTarget:2100,minimum:1500};state.days[k]=d;
    }
    const limited=engagementStats().streak===1;
    state.streakPauses=[{start:shiftKey(today(),-1),end:today()}];
    const s=engagementStats();return limited&&s.streak===4&&s.streakXp===160&&s.restDays===1;
  }finally{state.days=oldDays;state.challengeClaims=oldClaims;state.streakPauses=oldPauses}
})()`,ctx),true);
console.log('Android web assets smoke tests passed');

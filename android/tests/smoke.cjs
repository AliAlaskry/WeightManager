const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const elements = {};
const ctx = vm.createContext({
  document: {body:{append(){}},querySelector: k => k==='#moveForm'?null:(elements[k] ?? (elements[k] = {style: {}, innerHTML: '', prepend() {}})),
    createElement: () => ({setAttribute() {}, remove() {}})},
  window: {scrollTo() {}}, Native: {read: () => '', write: () => true},
  FormData: class {constructor(data){this.data=data} [Symbol.iterator](){return Object.entries(this.data)[Symbol.iterator]()} get(k){return this.data[k]}},
  setTimeout() {}, clearTimeout() {}, Date, structuredClone, alert: m => {throw Error(m)}, confirm: () => true
});
for (const file of ['foods.js', 'domain.js', 'ui.js', 'metrics.js', 'interaction.js', 'energy-view.js', 'dashboard.js']) {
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
assert.equal(vm.runInContext('WM.plan(state.settings).bmr', ctx), 2022.5);
assert.equal(vm.runInContext("movementValues(4.5,'distance','normal',105).minutes",ctx),60);
assert.equal(vm.runInContext("movementValues(60,'time','normal',105).distance",ctx),4.5);
assert.equal(vm.runInContext("dailyNumbers(day()).balance < 0",ctx),true);
assert.equal(vm.runInContext("dailyNumbers(day()).adjusted===dailyNumbers(day()).target+dailyNumbers(day()).exercise",ctx),true);
assert.equal(vm.runInContext("movementValues(4.5,'distance','normal',105).burn > 0",ctx),true);
assert.equal(vm.runInContext('signedEnergy(-500)',ctx),'−٥٠٠');
assert.equal(vm.runInContext('signedEnergy(200)',ctx),'+٢٠٠');
assert.equal(vm.runInContext('signedEnergy(0)',ctx),'٠');
assert.equal(vm.runInContext('computeEnergy({calories:2300,protein:90},[{burn:400,minutes:30,distance:2}],{bmr:2000,calories:2100,protein:110}).balance',ctx),-500);
assert.equal(vm.runInContext('computeEnergy({calories:2800,protein:90},[{burn:400,minutes:30,distance:2}],{bmr:2000,calories:2100,protein:110}).balance',ctx),0);
assert.match(vm.runInContext("menuButton([['حذف','deleteFood',[1],true]])",ctx), /aria-haspopup="menu"/);
vm.runInContext("day().waist=90;updateMeasures({preventDefault(){},target:{weight:'104.5',waist:''}})",ctx);
assert.equal(vm.runInContext('day().waist',ctx),90);
assert.equal(vm.runInContext('day().weight',ctx),104.5);
vm.runInContext("updateMeasures({preventDefault(){},target:{weight:'104',waist:''}})",ctx);
assert.equal(vm.runInContext('day().weight',ctx),104);
assert.equal(vm.runInContext("Object.keys(state.days).length",ctx),1);
console.log('Android web assets smoke tests passed');

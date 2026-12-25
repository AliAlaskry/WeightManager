const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const elements = {};
const ctx = vm.createContext({
  document: {querySelector: k => elements[k] ?? (elements[k] = {style: {}, innerHTML: ''})},
  window: {scrollTo() {}}, Native: {read: () => '', write: () => true},
  Date, structuredClone, alert: m => {throw Error(m)}, confirm: () => true
});
for (const file of ['foods.js', 'domain.js', 'ui.js']) {
  vm.runInContext(fs.readFileSync('android/app/src/main/assets/' + file, 'utf8'), ctx, {filename: file});
  if (file === 'domain.js') ctx.WM = ctx.window.WM;
}
assert.match(elements['#app'].innerHTML, /لنبدأ/);
vm.runInContext("state.settings={weight:105,height:174,age:24,sex:'male',activity:1.2,rate:0.3};go('today')", ctx);
assert.match(elements['#app'].innerHTML, /ملخص التغذية/);
vm.runInContext("go('progress')", ctx);
assert.match(elements['#app'].innerHTML, /شرح المؤشرات/);
assert.equal(vm.runInContext('state.foods.length', ctx), 131);
assert.equal(vm.runInContext('WM.plan(state.settings).bmr', ctx), 2022.5);
console.log('Android web assets smoke tests passed');

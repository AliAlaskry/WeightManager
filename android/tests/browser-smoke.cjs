// Runs every scenario in real Chrome at phone size: node android/tests/browser-smoke.cjs [folder for screenshots]
// Set CHROME_BIN when Chrome is not in its usual place.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFile}=require('node:child_process');
const {assets,boot,profile}=require('./harness.cjs'),cases=require('./browser-cases.cjs');
const chrome=process.env.CHROME_BIN||'C:/Program Files/Google/Chrome/Application/chrome.exe',shots=process.argv[2];
const root=fs.mkdtempSync(path.join(os.tmpdir(),'weight-browser-')),url=file=>'file:///'+encodeURI(file.replaceAll('\\','/'));

/** Twelve days with a covered miss, one feast and four weight readings. */
function sample(){
  const app=boot();app.run('Session.load()');
  app.run(`Object.assign(Session.state.settings,${profile});
  [1500,1900,2900,1950,1800,1850,0,2000,1900,2050,2450,1900].forEach((c,i)=>{const k=Dates.shift(Dates.today(),-i),d=Session.day(k);if(c){
    const food=(id,g)=>{const f=Session.state.foods.find(f=>f.id===id);return {id,g,at:k+'T09:10:00.000',snapshot:{name:f.name,cal:f.cal,p:f.p}}};
    d.meals[0].items=[food('f12',200),food('e0',90)];d.meals[1].items=[food('e9',(c-450)/1.61)]}
    d.water=1.5;d.sleep=7;if(i%3===0)d.weight=103.4+i*0.12;if(i%2===0)d.activities.push({type:'walk',mode:'time',amount:20,pace:'normal',weight:104,minutes:20,distance:1.5});Session.commit(k,{weightChanged:!!d.weight})});Session.commit()`);
  return app.device.stored;
}
const data=sample();
/** Fixed clock and a stand-in for the Android bridge that records calls. */
const native=({stored=data,failing=false})=>`<script>
  window.skew=0;{const Real=Date,start=Real.now(),base=new Real('2026-12-26T14:00:00').getTime();Date=class extends Real{constructor(...a){a.length?super(...a):super(Date.now())}static now(){return base+Real.now()-start+skew}}}
  window.stored=${JSON.stringify(stored).replaceAll('<','\\u003c')};window.backup=${JSON.stringify(data).replaceAll('<','\\u003c')};window.finished=null;window.failing=${failing};window.calls={};window.widgetTaps=[];
  window.Native={read:()=>window.stored,widgetEntries:()=>JSON.stringify(widgetTaps),write:(t,included)=>{if(window.failing)return false;window.widgetTaps=widgetTaps.filter(e=>e.id>included);window.stored=t;return true},keepBackup:()=>!window.failing,readBackup:()=>window.backup,
    backups:()=>'[{"slot":"daily-2026-12-25","at":1798200000000},{"slot":"before-update","at":1798100000000}]',reminderSettings:()=>'{"enabled":false,"hour":19,"minute":0}',finish:m=>{window.finished=m}};
  for(const name of ['exportJson','importJson','setReminder','pinWidget'])window.Native[name]=(...a)=>{window.calls[name]=a;return true};</script>`;
const source=fs.readFileSync(path.join(assets,'index.html'),'utf8').replace(/(src|href)="(js|style)/g,(m,a,b)=>a+'="'+url(assets)+'/'+b);
/** The page under test inside a frame of the wanted size; Chrome itself cannot open such a narrow window. */
function page(name,options,script,[width,height]=[360,700]){
  const inner=path.join(root,name+'.html'),outer=path.join(root,name+'-frame.html');
  fs.writeFileSync(inner,source.replace('<!-- Data',()=>native(options)+'<!-- Data').replace('</body>',()=>`<script>${script}</script></body>`));
  fs.writeFileSync(outer,`<body style="margin:0"><pre id="out"></pre><script>onmessage=e=>{document.querySelector('#out').textContent=JSON.stringify(e.data)}</script>
    <iframe src="${url(inner)}${options.quick?'?quick='+encodeURIComponent(options.quick):''}" style="position:absolute;left:0;top:0;border:0;width:${width}px;height:${height}px"></iframe>`);
  return url(outer);
}
const open=(name,args)=>new Promise((ok,no)=>execFile(chrome,['--headless','--disable-gpu','--no-first-run','--disable-extensions','--hide-scrollbars','--user-data-dir='+path.join(root,'p-'+name),...args],
  {encoding:'utf8',timeout:40000,maxBuffer:32*1024*1024},(e,out)=>e?no(e):ok(out)));

const options={quickWater:{quick:'water+'},quickWalk:{quick:'walk10'},quickFood:{quick:'food'},quickFoodPlan:{quick:'food'},quickFoodBack:{quick:'food'},quickWeight:{quick:'weight'},quickMove:{quick:'move'},quickSleep:{quick:'sleep'},quickCancel:{quick:'weight'},
  quickFailure:{quick:'water+',failing:true},quickNewUser:{quick:'food',stored:''},firstRun:{stored:''},firstRunImport:{stored:''},broken:{stored:'{"days":'}};
const sizes={screenFit:[[320,568],[360,700],[412,915],[740,360]]};
const screens={summary:"go('day')",food:"go('day','food')",move:"go('day','move')",health:"go('day','health')",weight:"go('journey')",savedToday:"Session.state.savingsRange='today';go('journey')",goalsPage:"Goals.add(Session.state,'walk3',Dates.today());Goals.quit(Session.state,'walk3',Dates.today());Goals.add(Session.state,'plan',Dates.today());Goals.quit(Session.state,'monthlyMove',Dates.today());go('journey','goals')",calendar:"go('journey','calendar')",
  awards:"go('journey','awards')",foods:"go('foods')",section:"go('foods','','category:legumes')",settings:"go('settings')",modes:"go('settings','','modes')",data:"go('settings','','data')",profile:"go('settings','','profile')",
  travel:"Actions.run('setTrip',[1]);go('day')",streak:"Actions.run('streakDetails')",add:"go('day','food');Actions.run('addFood',[2])",portion:"go('day','food');Actions.run('open',['meal:0']);Actions.run('editItem',[0,1])",quickadd:"Actions.run('quickAdd')",details:"Actions.run('energyDetails',[Dates.today()])",savings:"Actions.run('savingsDetails')",addGoal:"Actions.run('addGoal',['daily'])",
  recovery:"day().meals[1].items[0].g=1400;Session.commit();go('day')",solutions:"day().meals[1].items[0].g=1400;Session.commit();go('day');Actions.run('recoveryOptions')",protein:"go('day');Actions.run('proteinSources')",whatIf:"Actions.run('whatIf',[500])",
  pickSection:"go('day','food');Actions.run('addFood',[2]);Actions.run('pickSection',['sweets'])",
  basket:"go('day','food');Actions.run('addFood',[1]);for(const f of ['e0','x126'])Actions.run('pickFood',[f])",basketOver:"go('day','food');Actions.run('addFood',[1]);for(const f of ['x126','f35','e90','y1'])Actions.run('pickFood',[f]);Actions.run('toggleBasket')",
  plan:"go('day','food');Actions.run('addFood',[1]);for(const f of ['f15','f8'])Actions.run('pickFood',[f]);Actions.run('planBasket')",select:"go('day','food');Actions.run('open',['meal:0']);Actions.run('select',['meal:'+Dates.today()+':0']);Actions.run('toggleSelected',['0'])",meal:"go('day','food');Actions.run('open',['meal:0'])",
  bulk:"go('foods','','bulk');type($('#bulkText'),['جلاش بالسبانخ، 240، 8، قطعة=120','عيش بلدي، رغيف=95','غلط، 50، 40'].join(String.fromCharCode(10)))",
  foodInfo:"go('foods');Actions.run('foodInfo',['x126'])",rate:"go('settings','','profile');$('[name=rate]').value='0.5';$('#view form').requestSubmit()"};
const helpers=fs.readFileSync(path.join(__dirname,'browser-page.js'),'utf8');

(async()=>{
  let failed=0;const used=new Set(),jobs=[];
  for(const [name,test] of Object.entries(cases))for(const size of sizes[name]||[[360,700]])jobs.push(async()=>{
    const id=name+(sizes[name]?'-'+size.join('x'):'');
    const text=await open(id,['--virtual-time-budget=9000','--window-size=1000,1000','--dump-dom',page(id,options[name]||{},`${helpers}runCase(${test.toString().replace(/^async \w+/,'async function')})`,size)]);
    const found=text.match(/<pre id="out">([^<]*)/)?.[1]?.replaceAll('&gt;','>').replaceAll('&amp;','&'),out=found?JSON.parse(found):{result:'no result',used:[]};
    out.used.forEach(a=>used.add(a));if(out.result!=='PASS')failed++;console.log(out.result==='PASS'?'ok  ':'FAIL',id,out.result==='PASS'?'':out.result)});
  if(shots){fs.mkdirSync(shots,{recursive:true});
    for(const [name,script] of Object.entries(screens))jobs.push(()=>open('s-'+name,['--window-size=500,700','--virtual-time-budget=3000','--screenshot='+path.resolve(shots,name+'.png'),page('s-'+name,{},helpers+script+";$('#toast').hidden=true")]))}
  // Four browsers at a time keeps the machine responsive.
  await Promise.all(Array.from({length:4},async()=>{for(let job;job=jobs.shift();)await job().catch(e=>{failed++;console.log('FAIL',e.message.slice(0,300))})}));
  fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:200});
  // Every action the interface offers must have been pressed by some scenario.
  const ui=path.join(assets,'js/ui'),offered=new Set(fs.readdirSync(ui).flatMap(f=>[...fs.readFileSync(path.join(ui,f),'utf8').matchAll(/Actions\.(?:tap|submit|input|change)\('(\w+)'/g)].map(m=>m[1])));
  const untouched=[...offered].filter(a=>!used.has(a));if(untouched.length){failed++;console.log('FAIL never exercised:',untouched.join(', '))}
  if(failed){process.exitCode=1;console.log(failed+' failed');return}console.log('Browser tests passed: '+Object.keys(cases).length+' scenarios, '+offered.size+' actions');
})();

// Stored data: saving, failures, import, old formats, and random use checked against a full rebuild.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {boot,journal,profile}=require('./harness.cjs');
const old=()=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/state-2.10.0.json'),'utf8'));

test('first run: empty, usable, and ready after the profile',()=>{
  const app=boot();assert.equal(app.run('Session.load()'),'ready');assert.equal(app.run('Session.configured()'),false);assert.equal(app.run('Session.commit().ok'),true);
  app.run(`Object.assign(Session.state.settings,${profile});Session.commit()`);assert.equal(app.run('Session.configured()'),true);
  const s=JSON.parse(app.device.stored);assert.equal(s.schema,5);assert.equal(s.goals.length,8);assert.equal(s.foods.length,app.run('Catalogue.foods().length'));assert.equal(s.widgetSummary.target,2100);
});
test('a failed save is reported and keeps the entry in memory for a later save',()=>{
  const app=journal([1900]),before=app.device.stored;app.device.fail=true;app.run('Session.day(Dates.today()).water=1');
  assert.equal(app.run('Session.commit().ok'),false);assert.equal(app.device.stored,before);
  app.device.fail=false;assert.equal(app.run('Session.commit().ok'),true);assert.equal(JSON.parse(app.device.stored).days['2026-12-26'].water,1);
});
test('no update without a safety copy',()=>{
  const app=boot({stored:JSON.stringify(old())});app.device.fail=true;assert.equal(app.run('Session.load()'),'broken');assert.ok(app.run('Session.problem.length')>100);
});
test('damaged or foreign files are refused without harm',()=>{
  const app=journal([1900]),before=app.device.stored;
  for(const bad of ['null','[]','5','{}','{"settings":{},"foods":[],"days":[]}','{"settings":{},"foods":[null],"days":{}}','{"settings":{},"foods":[],"days":{"2026-01-01":null}}',
    '{"settings":{},"foods":[{"id":"a","name":"x","cal":"1","p":2}],"days":{}}','{"settings":{},"foods":[],"days":{"2026-01-01":{"meals":[{"items":[null]}],"activities":[]}}}','{"schema":3,"settings":{},"foods":[],"days":{}}',
    '{"schema":4,"settings":{},"foods":[],"days":{},"categories":[]}','{"schema":4,"settings":{},"foods":[],"days":{},"categories":[],"goals":[{"id":"move"}]}']){
    assert.equal(app.run(`Session.replace(${bad})`),false,bad);assert.equal(app.device.stored,before,bad);
  }
  assert.equal(app.run('Session.streak.count'),1);
});
test('a failed import returns to the previous data',()=>{
  const app=journal([1900,1900]);app.device.fail=true;app.run(`var other=${JSON.stringify(old())}`);
  assert.equal(app.run('Session.replace(other)'),false);assert.equal(app.run('Session.streak.count'),2);assert.equal(app.run('Object.keys(Session.state.days).length'),2);
});
test('export and import give the same results',()=>{
  const app=journal([1900,null,2500,1900,1800]);const text=app.device.stored,other=boot();other.run('Session.load()');
  other.run(`var doc=${text}`);assert.equal(other.run('Session.replace(doc)'),true);assert.deepEqual(JSON.parse(other.device.stored),JSON.parse(text));
});
test('oldest supported shape: no sections, snapshots, claims or numbers as numbers',()=>{
  const app=boot({stored:JSON.stringify({settings:{start:'١٠٠',height:'174',age:'30',sex:'male'},foods:[{id:'f12',name:'فول',cal:110,p:7.6},{id:'mine',name:'صنفي',cal:300,p:5}],
    days:{'2026-12-20':{meals:[{name:'الفطار',items:[{id:'f12',g:'200'},{id:'gone',g:50}]}],activities:[{type:'مشي متوسط',minutes:20}],weight:'99',habitChecks:{water:{xp:10}}}}})});
  assert.equal(app.run('Session.load()'),'ready');assert.equal(app.run('Session.commit().ok'),true);
  assert.equal(app.run('Session.state.settings.weight'),100);assert.equal(app.run("Math.round(Journal.eaten(Session.state.days['2026-12-20']).calories)"),220);
  assert.equal(app.run("Session.state.days['2026-12-20'].meals[0].items[1].snapshot.name"),'صنف محذوف');assert.equal(app.run("Session.state.challengeClaims.filter(c=>c.id==='water').length"),1);
  assert.equal(app.run("Session.state.foods.find(f=>f.id==='mine').category"),'uncategorized');assert.equal(app.run('Session.state.categories.length'),15);
});
test('earlier 2.x pause keeps working as sick mode',()=>{
  const doc=old(),day=Object.keys(doc.days).sort().at(-3);doc.streakPauses=[{start:day,end:null}];
  const app=boot({stored:JSON.stringify(doc),now:'2026-12-30T10:00:00'});app.run('Session.load()');assert.equal(app.run('Session.streak.sick'),true);assert.ok(app.run('Session.streak.count')>0);
});
test('sick mode never lowers the count, whatever was logged',()=>{
  for(const cal of [null,900,1900,3000,5000]){
    const app=journal([1900,1900,cal]),before=app.json('Session.streak');app.run('Session.state.streakPauses.push({start:Dates.today(),end:null});Session.commit()');
    const s=app.json('Session.streak');assert.ok(s.count>=before.count&&s.balance>=before.balance&&s.shields>=before.shields,String(cal));
  }
});
test('backfilling a missed day repairs the chain, deleting a day reopens it',()=>{
  const app=journal([1900,1900,null,null,1900,1900]);const first=app.run('Session.streak.count');
  app.run("eat('2026-12-23',1900);Session.commit('2026-12-23')");assert.ok(app.run('Session.streak.count')>first);
  app.run("eat('2026-12-24',1900);Session.commit('2026-12-24')");assert.equal(app.run('Session.streak.count'),6);
  app.run("eat('2026-12-24',0,0);Session.commit('2026-12-24')");assert.equal(app.run('Session.streak.shields'),0);
});
test('midnight: yesterday closes by itself and today opens',()=>{
  const app=journal([1900,1900]);app.now='2026-12-27T00:00:30';app.run('Session.commit()');
  assert.equal(app.run('Session.streak.count'),2);assert.equal(app.run('Session.streak.today'),'open');assert.equal(app.run('Session.streak.todayXp'),0);assert.equal(app.run('Session.state.widgetSummary.date'),'2026-12-27');
});
test('widget forecast equals what the app shows on each later day',()=>{
  for(const days of [[1900],[1900,1900,null,1900,null],[1900,1900,4500],[1900,1900,1900,null]]){
    const app=journal(days),forecast=app.json('Session.state.widgetSummary.forecast');
    for(const entry of forecast){const later=boot({stored:app.device.stored,now:entry.date+'T09:00:00'});later.run('Session.load()');
      const s=later.json('Session.streak');assert.deepEqual([entry.streak,entry.shields,entry.repair],[s.count,s.shields,s.repair?.count||0],entry.date)}
  }
});
const from211=()=>fs.readFileSync(path.join(__dirname,'fixtures/state-2.11.0.json'),'utf8');
test('update from 2.11.0: records, points and chosen goals stay, the water target becomes fixed',()=>{
  const text=from211(),old=JSON.parse(text),now=Object.keys(old.days).sort().at(-1)+'T22:00:00',app=boot({stored:text,now});
  assert.equal(app.run('Session.load()'),'ready');assert.equal(app.device.backups['before-update'],text);const xp=app.run('Session.streak.totalXp');assert.equal(app.run('Session.commit().ok'),true);
  const s=JSON.parse(app.device.stored);assert.equal(s.schema,5);assert.deepEqual(s.foods.slice(0,old.foods.length).map(f=>f.id==='e42'?{...f,name:'بسلة بالجزر'}:f),old.foods);assert.deepEqual(s.categories.filter(c=>c.id!=='market'),old.categories);
  for(const [k,d] of Object.entries(old.days)){assert.deepEqual(s.days[k].meals,d.meals);assert.deepEqual(s.days[k].activities,d.activities);assert.deepEqual(s.days[k].plan,d.plan);for(const f of ['weight','waist','water','sleep'])assert.equal(s.days[k][f],d[f])}
  assert.deepEqual(s.goals.map(g=>g.id).sort(),[...old.selectedChallenges].sort());assert.ok(s.goals.every(g=>g.start===old.goalsSince&&g.quit===null));
  assert.ok(!('waterGoal' in s.settings)&&!('selectedChallenges' in s));assert.ok(xp>=540);
  for(const c of old.challengeClaims)assert.ok(s.challengeClaims.some(x=>x.id===c.id&&x.period===c.period&&x.xp===c.xp),c.id+c.period);
  const again=boot({stored:app.device.stored,now});again.run('Session.load();Session.commit()');assert.equal(again.device.stored,app.device.stored,'second start changes nothing');
});
test('points earned with a smaller personal water target survive every recalculation',()=>{
  const old=JSON.parse(from211()),k=Object.keys(old.days).sort().at(-1);old.settings.waterGoal=1.5;old.days[k].water=1.5;old.challengeClaims=[{id:'water',period:'d:'+k,date:k,xp:5,auto:true}];
  const app=boot({stored:JSON.stringify(old),now:k+'T22:00:00'});app.run('Session.load();Session.commit();Session.recalculation().apply()');assert.ok(app.run("Session.state.challengeClaims.some(c=>c.id==='water')"));
});
test('widget taps: taken once into their own day, then cleared with the save',()=>{
  const app=journal([1900,1900]);app.run("Session.state.goals=Goals.started(['move'],'2026-12-20');Session.commit()");app.tapWidget('water');app.tapWidget('water');app.tapWidget('walk','2026-12-25T21:15:00.000');app.tapWidget('unknown');
  assert.equal(app.run('Session.reloadIfChanged()'),true);const s=JSON.parse(app.device.stored);assert.equal(s.days['2026-12-26'].water,0.5);
  const walk=s.days['2026-12-25'].activities[0];assert.deepEqual([walk.type,walk.minutes,walk.distance,walk.at,walk.weight],['walk',10,0.75,'2026-12-25T21:15:00.000',105]);
  assert.deepEqual(app.device.entries,[]);assert.equal(app.run('Session.reloadIfChanged()'),false);assert.equal(app.run("Session.state.challengeClaims.some(c=>c.id==='move'&&c.date==='2026-12-25')"),true,'goals see it');
});
test('widget taps: a failed save keeps them, and they are never added twice',()=>{
  const app=journal([1900]);app.tapWidget('water');app.device.fail=true;app.run('Session.reloadIfChanged()');assert.equal(app.device.entries.length,1);assert.equal(app.run('Session.day(Dates.today()).water'),0.25);
  assert.equal(app.run('Session.reloadIfChanged()'),false,'already in memory');app.device.fail=false;app.run('Session.commit()');assert.equal(app.device.entries.length,0);assert.equal(JSON.parse(app.device.stored).days['2026-12-26'].water,0.25);
  app.tapWidget('water');const later=boot({stored:app.device.stored});later.device.entries=app.device.entries;later.run('Session.load()');assert.equal(JSON.parse(later.device.stored).days['2026-12-26'].water,0.5,'cold start takes them');
  const fresh=boot();fresh.tapWidget('water');fresh.run('Session.load()');assert.equal(fresh.device.writes,0,'nothing before setup');
});
test('widget taps: water stops at its limit',()=>{const app=journal([1900]);app.run('Session.day(Dates.today()).water=14.9;Session.commit()');app.tapWidget('water');app.run('Session.reloadIfChanged()');assert.equal(app.run('Session.day(Dates.today()).water'),15)});
test('300 random edits: limits hold and totals always equal a full rebuild',()=>{
  let seed=7;const random=n=>(seed=(seed*1103515245+12345)%2147483648)%n;
  const app=journal(Array(20).fill(1900));
  const edits=[
    k=>`eat('${k}',${800+random(3500)},${random(4)});Session.commit('${k}')`,
    k=>`Session.day('${k}').water=${random(5)/2};Session.commit('${k}')`,
    k=>`Session.day('${k}').sleep=${4+random(6)};Session.commit('${k}')`,
    k=>`Session.day('${k}').weight=${random(3)?95+random(100)/10:"''"};Session.commit('${k}',{weightChanged:true})`,
    k=>`Session.day('${k}').activities=[{type:'${random(2)?'walk':'home'}',amount:${random(60)},mode:'time',pace:'fast',weight:Journal.weightAt(Session.state,'${k}')}];Session.commit('${k}')`,
    k=>`Session.day('${k}').travel=${random(4)||'undefined'}===3?null:${random(3)};Session.commit('${k}')`,
    k=>`Goals.toggle(Session.state,'plan','${k}');Session.commit('${k}')`,
    ()=>{const id=['plan','water','move','weeklyMove','weeklyLog','monthlyMove','sleep'][random(7)];return `Goals.${['add','quit','resume'][random(3)]}(Session.state,'${id}',Dates.today());Session.commit()`},
    ()=>`(p=>{if(p)p.end=Dates.today();else Session.state.streakPauses.push({start:Dates.shift(Dates.today(),-${random(4)}),end:null})})(Session.state.streakPauses.find(p=>!p.end));Session.commit()`
  ];
  for(let i=0;i<300;i++){
    const edit=edits[random(random(6)?8:9)](app.run(`Dates.shift(Dates.today(),-${random(25)})`));app.run(edit);
    const s=app.json('(({count,shields,balance,xp,totalXp,todayXp,best})=>({count,shields,balance,xp,totalXp,todayXp,best}))(Session.streak)');
    assert.ok(s.count>=0&&s.shields>=0&&s.shields<=2&&s.balance>=-500&&s.balance<=1000&&s.xp>=0&&s.xp<=s.totalXp&&s.best.count>=s.count&&s.todayXp>=0,edit+JSON.stringify(s));
    if(i%5===0){const r=app.json('(({before,after})=>({before,after}))(Session.recalculation())');assert.deepEqual(r.after,r.before,'after '+edit)}
  }
});

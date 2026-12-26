// Streak, daily goals, update and recalculation rules.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {boot,journal,profile,assets,scripts}=require('./harness.cjs');

const streak=app=>app.json('(({count,shields,balance,calm,xp,totalXp,todayXp,today,repair,best})=>({count,shields,balance,calm,xp,totalXp,todayXp,today,repair,best}))(Session.streak)');

test('food target follows Mifflin-St Jeor and never drops below the floor',()=>{
  const app=boot();const p=app.json(`Body.plan(${profile})`);
  assert.equal(p.bmr,2022.5);assert.equal(p.calories,2100);
  assert.equal(app.run("Body.plan({weight:50,height:155,age:40,sex:'female',rate:0.5}).calories"),1200);
  assert.ok(app.run("Body.plan({weight:45,height:155,age:40,sex:'female',rate:0.75})"),'a high rate is limited, not rejected');
  assert.equal(app.run("Body.plan({weight:80,height:174,age:24,sex:'male',rate:0.3,target:85}).calories"),2130,'maintenance at target');
});
test('small excess on two days in a row keeps the streak growing',()=>assert.equal(streak(journal([1800,1800,1800,2110,2110,1800,1800])).count,7));
test('a feast is covered by the balance',()=>{const s=streak(journal([1800,1800,1800,2900,1950]));assert.equal(s.count,5);assert.equal(s.balance,250)});
test('a binge holds the number and never resets it',()=>{
  const s=streak(journal([1800,1800,1800,4100]));assert.equal(s.count,3);assert.equal(s.balance,-500);assert.equal(s.today,'calm');
  assert.equal(streak(journal([1800,1800,1800,4100,2050])).count,4,'next day on target grows it');
  assert.equal(streak(journal([1800,1800,1800,4100,2400])).count,3,'another day over the target holds it');
});
test('balance is limited and very low intake adds nothing',()=>{
  assert.equal(streak(journal(Array(10).fill(1700))).balance,1000);
  const s=streak(journal([900,900]));assert.equal(s.balance,0);assert.equal(s.xp,40,'logging XP only');
});
test('shields: one at the start, one every 7 days, two at most',()=>{
  assert.equal(streak(journal([1900])).shields,1);
  assert.equal(streak(journal(Array(7).fill(1900))).shields,2);
  assert.equal(streak(journal(Array(21).fill(1900))).shields,2);
  const s=streak(journal([1900,null,1900]));assert.equal(s.count,2);assert.equal(s.shields,0);
});
test('an uncovered miss can be repaired by the next two days, once per 30 days',()=>{
  const open=streak(journal([1900,1900,null,1900,null,1900]));
  assert.equal(open.count,1);assert.deepEqual(open.repair,{count:3,daysLeft:1});
  assert.equal(streak(journal([1900,1900,null,1900,null,1900,1900])).count,5);
  const again=streak(journal([1900,1900,null,1900,null,1900,1900,null,1900]));
  assert.equal(again.repair,null);assert.equal(again.best.count,5);
});
test('a long absence starts fresh and keeps the record',()=>{
  const s=streak(journal([1900,1900,1900,null,null,null,null,1900]));assert.equal(s.count,1);assert.equal(s.best.count,3);assert.equal(s.shields,1);
});
test('a day still open does not break anything',()=>{const s=streak(journal([1900,1900,null]));assert.equal(s.count,2);assert.equal(s.today,'open');assert.equal(s.shields,1)});
test('one meal is not enough to count the day',()=>{const app=journal([1900]);app.run('eat(Dates.today(),1900,1);Session.commit()');assert.equal(streak(app).count,0)});
test('sick days pause the streak without using shields',()=>{
  const app=journal([1900,1900,null,null,null,1900]);
  app.run("Session.state.streakPauses.push({start:Dates.shift(Dates.today(),-3),end:Dates.today()});Session.commit()");
  const s=streak(app);assert.equal(s.count,3);assert.equal(s.shields,1);
});
test('travel adds burn and walking is not counted twice',()=>{
  const app=journal([1900]);app.run("Session.state.travelPeriods.push({start:Dates.today(),end:null,level:1})");
  const extra=()=>Math.round(app.run('Journal.energy(Session.state,Dates.today()).exercise'));
  assert.equal(extra(),202);
  app.run("Session.day(Dates.today()).activities.push({type:'walk',mode:'time',amount:30,pace:'normal',weight:105})");
  assert.equal(extra(),202,'138 kcal walk is inside the travel estimate');
  app.run("Session.day(Dates.today()).activities.push({type:'home',mode:'time',amount:30,weight:105})");assert.equal(extra(),313);
  app.run('Session.day(Dates.today()).travel=0');assert.equal(extra(),248);
});
test('a new weight never rewrites earlier days',()=>{
  const app=journal([1900,1900,1900]),burn=()=>app.run('Journal.energy(Session.state,Dates.shift(Dates.today(),-1)).burn'),before=burn();
  app.run('Session.day(Dates.today()).weight=90;Session.commit(Dates.today(),{weightChanged:true})');
  assert.equal(burn(),before);assert.ok(app.run('Journal.energy(Session.state,Dates.today()).burn')<before);
});
test('savings count finished logged days since the reading and report gaps',()=>{
  const app=journal([1927,1927,null,1927,1927]);
  app.run('Session.day(Dates.shift(Dates.today(),-4)).weight=105;Session.commit(Dates.shift(Dates.today(),-4),{weightChanged:true})');
  const s=app.json('Savings.since(Session.state,Dates.shift(Dates.today(),-4))');
  assert.equal(s.days,4);assert.equal(s.counted,3);assert.equal(s.calories,1500);assert.ok(Math.abs(s.kg-0.1948)<0.001);
});
test('automatic goals are granted from the log and withdrawn with it',()=>{
  const app=journal([1900]),has=id=>app.run(`Session.state.challengeClaims.some(c=>c.id==='${id}')`),xp=()=>streak(app).todayXp;
  const base=xp();app.run("Session.day(Dates.today()).water=2;Session.commit()");
  assert.ok(has('water'));assert.equal(xp(),base+5);
  app.run("Session.day(Dates.today()).water=1;Session.commit()");assert.ok(!has('water'));assert.equal(xp(),base);
});
test('undoing a manual goal takes its XP back',()=>{
  const app=journal([1900]),base=streak(app).todayXp;app.run("Goals.add(Session.state,'plan',Dates.today())");
  app.run("Goals.toggle(Session.state,'plan',Dates.today());Session.commit()");assert.equal(streak(app).todayXp,base+5);
  app.run("Goals.toggle(Session.state,'plan',Dates.today());Session.commit()");assert.equal(streak(app).todayXp,base);
});
test('widget forecast knows about missed days without opening the app',()=>{
  const f=journal([1900,1900,1900]).json('Session.state.widgetSummary.forecast.map(d=>[d.streak,d.shields,d.repair])');
  assert.deepEqual(f.slice(0,4),[[3,1,0],[3,1,0],[3,0,0],[0,0,3]]);
});
test('unreadable data is never replaced',()=>{
  for(const options of [{readFails:true},{stored:'{"version":2,"days":{"x"'},{stored:'{"foods":5}'}]){
    const app=boot(options);assert.equal(app.run('Session.load()'),'broken');
    assert.equal(app.run('Session.commit().ok'),false);assert.equal(app.device.writes,0);
  }
});
test('widget entries saved in the background are picked up',()=>{
  const app=journal([1900]),other=JSON.parse(app.device.stored);assert.equal(app.run('Session.reloadIfChanged()'),false);
  const key=app.run('Dates.today()');other.days[key].water=1.25;app.device.stored=JSON.stringify(other);
  assert.equal(app.run('Session.reloadIfChanged()'),true);assert.equal(app.run('Session.day(Dates.today()).water'),1.25);
});
test('update from 2.10.0 keeps every record',()=>{
  const text=fs.readFileSync(path.join(__dirname,'fixtures/state-2.10.0.json'),'utf8'),old=JSON.parse(text);
  const app=boot({stored:text,now:'2026-12-25T22:00:00'});assert.equal(app.run('Session.load()'),'ready');assert.equal(app.run('Session.commit().ok'),true);
  const now=JSON.parse(app.device.stored);assert.equal(app.device.backups['before-update'],text);
  for(const [k,d] of Object.entries(old.days)){
    assert.deepEqual(now.days[k].meals,d.meals);assert.deepEqual(now.days[k].activities,d.activities);
    for(const f of ['weight','waist','water','sleep'])assert.equal(now.days[k][f],d[f]);
    if(d.energyClose)assert.equal(now.days[k].plan.calories,d.energyClose.baseTarget);
  }
  const food=id=>now.foods.find(f=>f.id===id);
  assert.equal(food('f27').cal,100,'edited value kept');assert.deepEqual([food('uabc').name,food('uabc').cal],['أكلة أمي',210]);
  assert.equal(food('e91'),undefined,'deleted food stays deleted');assert.ok(!now.categories.some(c=>c.id==='drinks'),'deleted section stays deleted');
  assert.equal(food('e9').cal,161,'untouched estimate upgraded');assert.ok(food('n60'));
  const s=streak(app),before=old.challengeClaims.reduce((t,c)=>t+c.xp,0);
  assert.ok(s.best.count>=old.widgetSummary.best);assert.ok(s.totalXp>=before+40*9,'XP '+s.totalXp);
  for(const c of old.challengeClaims)assert.ok(now.challengeClaims.some(x=>x.id===c.id&&x.period===c.period&&x.xp===c.xp));
  const again=boot({stored:app.device.stored,now:'2026-12-25T22:00:00'});again.run('Session.load();Session.commit()');assert.equal(again.device.stored,app.device.stored,'second start changes nothing');
});
test('recalculation repairs wrong derived numbers and leaves the log alone',()=>{
  const app=journal([1900,1900,1900]);
  app.run("Session.state.days[Dates.shift(Dates.today(),-1)].plan.calories=500;Session.state.challengeClaims.push({id:'water',period:'d:'+Dates.today(),date:Dates.today(),xp:900,auto:true})");
  const meals=app.json('Object.values(Session.state.days).map(d=>d.meals)');
  const r=app.json('(()=>{const r=Session.recalculation();return {b:r.before,a:r.after,ok:r.apply()}})()');
  assert.ok(r.ok);assert.ok(r.b.xp>r.a.xp);assert.equal(streak(app).count,3);assert.ok(app.device.backups['before-recalculation']);
  assert.deepEqual(app.json('Object.values(Session.state.days).map(d=>d.meals)'),meals);
  app.device.fail=true;assert.equal(app.run('Session.recalculation().apply()'),false,'no backup, no change');
});
test('food catalogue is complete and plausible',()=>{
  const app=boot(),foods=app.json('Catalogue.foods().map(f=>({...f,source:Catalogue.provenance(f),units:Catalogue.defaultUnits(f)}))');
  assert.equal(new Set(foods.map(f=>f.id)).size,foods.length);assert.equal(new Set(foods.map(f=>f.name)).size,foods.length);
  const sections=new Set(app.json('foodCategories.map(c=>c[0])'));
  for(const f of foods){
    assert.ok(sections.has(f.category),f.name);
    assert.ok(f.cal>=f.p*4*0.85-1&&f.cal<=f.p*4+(100-f.p)*9,f.name+' '+f.cal+'/'+f.p);
    for(const u of f.units)assert.ok(u.grams>0&&u.grams<=500,f.name+' '+u.label);
  }
  assert.equal(app.json('legacyFoods').every(([id])=>foods.some(f=>f.id===id)),true);
});
test('two years of data stay fast',()=>{
  const app=journal([]);app.run("for(let i=0;i<730;i++){const k=Dates.shift(Dates.today(),-i);eat(k,1900,4);Session.day(k).activities.push({type:'walk',amount:10,mode:'time',pace:'normal',weight:100});Session.day(k).plan=Journal.computePlan(Session.state,k)}");
  const start=performance.now();app.run('Session.commit()');const ms=performance.now()-start;assert.ok(ms<700,ms.toFixed(0)+' ms');
});
test('every script on the page exists',()=>{for(const s of scripts)assert.ok(fs.existsSync(path.join(assets,s)),s)});

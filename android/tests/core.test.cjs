// Pure calculations: numbers, dates, body, movement, foods, goals, savings and suggestions.
const test=require('node:test'),assert=require('node:assert/strict');
const {boot,journal,profile}=require('./harness.cjs');
const app=boot(),is=(code,expected,note)=>assert.deepEqual(app.json(code)??null,expected,note||code);
const near=(value,expected,by=0.01)=>assert.ok(Math.abs(value-expected)<by,value+' ≉ '+expected);

test('numbers: Arabic, Persian and mixed input, 0-9 output',()=>{
  is("Numbers.parse('١٢٫٥')",12.5);is("Numbers.parse('۱۲۳')",123);is("Numbers.parse('12,5')",12.5);is("Numbers.parse('abc')",0);is('Numbers.parse(null)',0);
  is('Numbers.whole(1234.6)','1,235');is('Numbers.signed(-5.4)','−5');is('Numbers.signed(0.2)','0');is('Numbers.signed(1500)','+1,500');is('Numbers.quantity(0.125)','0.13');is('Numbers.decimal(3)','3.0');
});
test('dates: month and year ends, leap day, week starts on Saturday',()=>{
  is("Dates.shift('2026-12-31',1)",'2027-01-01');is("Dates.shift('2028-03-01',-1)",'2028-02-29');is("Dates.valid('2026-02-29')",false);is("Dates.valid('2026-2-9')",false);
  is("Dates.weekStart('2026-12-26')",'2026-12-26');is("Dates.weekStart('2026-12-25')",'2026-12-19');is("Dates.monthEnd('2027-02-10')",'2027-02-28');
  is("Dates.between('2026-01-01','2027-01-01')",365);is("Dates.range('2026-02-27','2026-03-02').length",4);is("Dates.range('2026-02-02','2026-02-01')",[]);
  is("Dates.label('2026-12-26')",'اليوم');is("Dates.label('2026-12-25')",'أمس');assert.match(app.run("Dates.label('2026-12-20')"),/20/);
});
test('body: invalid profiles give no plan, valid ones are bounded',()=>{
  for(const bad of ['{}',"{weight:80,height:170,age:17,sex:'male'}","{weight:80,height:170,age:30,sex:''}","{weight:0,height:170,age:30,sex:'male'}","{weight:80,height:170,age:'30',sex:'male'}"])is(`Body.plan(${bad})`,null);
  is("Body.maxRate(60)",0.6);is('Body.maxRate(140)',0.75);is(`Body.plan(${profile}).protein`,98);near(app.run('Body.bmi(105,1.74*100)'),34.68);
  for(let w=40;w<=250;w+=15)for(const sex of ['male','female'])for(const rate of [0.1,0.5,0.75]){
    const p=app.json(`Body.plan({weight:${w},height:165,age:35,sex:'${sex}',rate:${rate}})`);assert.ok(p.calories>=(sex==='male'?1500:1200)&&p.rate<=w*0.01+1e-9&&p.protein>0,w+sex+rate);
  }
  is("Body.trend([{date:'2026-01-01',weight:100},{date:'2026-01-07',weight:98},{date:'2026-01-08',weight:96}]).map(t=>t.average)",[100,99,97]);
});
test('movement: time, distance, paces, old names and other activities',()=>{
  near(app.run("Movement.measure({type:'walk',mode:'time',amount:10,pace:'normal'},105).burn"),45.94);
  const d=app.json("Movement.measure({type:'walk',mode:'distance',amount:3,pace:'slow'},100)");near(d.minutes,60);near(d.distance,3);near(d.burn,189);
  near(app.run("Movement.measure({type:'cycle',amount:20},80).burn"),84);near(app.run("Movement.measure({type:'مشي سريع',minutes:20},100).burn"),115.5);
  is("Movement.isWalk({type:'مشي خفيف'})",true);is("Movement.isWalk({type:'home'})",false);is("Movement.label('resistance')",'مقاومة');is("Movement.measure({type:'walk',amount:-5},100).burn",0);
  near(app.run("Movement.measure({type:'walk',amount:10,weight:50},105).burn"),21.88,0.01);
});
test('day energy: eaten, target and remaining add up',()=>{
  const a=journal([1900]);a.run("Session.day(Dates.today()).activities.push({type:'walk',mode:'time',amount:20,pace:'normal',weight:105})");
  const e=a.json('Journal.energy(Session.state,Dates.today())');near(e.exercise,91.875);near(e.target,2191.875);near(e.remaining,291.875);near(e.burn,2427+91.875);near(e.net,1900-2518.875);
  is("Journal.energy({days:{},settings:{}},'2026-01-01')",null);
  assert.equal(a.run('Journal.timeline(Session.state,Dates.today()).length'),3);
});
test('weight on a day is the latest earlier reading, else the start',()=>{
  is("Journal.weightAt({settings:{weight:100},days:{'2026-01-05':{weight:98},'2026-01-09':{weight:''},'2026-01-10':{weight:'٩٧'}}},'2026-01-04')",100);
  is("Journal.weightAt({settings:{weight:100},days:{'2026-01-05':{weight:98},'2026-01-10':{weight:'٩٧'}}},'2026-01-09')",98);
  is("Journal.weightAt({settings:{weight:100},days:{'2026-01-10':{weight:'٩٧'}}},'2026-01-12')",97);
});
test('dish recipes and food provenance',()=>{
  is("Catalogue.fromRecipe([{grams:200,food:{cal:365,p:7}},{grams:20,food:{cal:900,p:0}}],600)",{cal:152,p:2.3});
  const level=(id,edit='')=>app.run(`(()=>{const f=Catalogue.foods().find(f=>f.id==='${id}');${edit};return Catalogue.provenance(f).level})()`);
  assert.equal(level('e9'),'calculated');assert.equal(level('e0'),'reference');assert.equal(level('e0','f.cal=1'),'custom');assert.equal(level('e0','f.recipe={}'),'calculated');
  is("Catalogue.defaultUnits({id:'e0',name:'renamed'})",[]);
});
test('every automatic goal: just below stays open, at the target is reached',()=>{
  const a=journal([]);a.run("Session.state.goals=Goals.started(Goals.catalogue.map(g=>g.id),'2026-11-01');var T=Dates.today(),d=Session.day(T)");
  const tried=new Set(),has=id=>{tried.add(id);return a.run(`Goals.sync(Session.state,T);!!Goals.claimOf(Session.state,Goals.find('${id}'),T)`)};
  const flip=(id,below,at)=>{a.run(below);assert.equal(has(id),false,id+' below');a.run(at);assert.equal(has(id),true,id+' at');a.run(below);assert.equal(has(id),false,id+' withdrawn')};
  const walked=n=>`d.activities=[{type:'walk',mode:'time',amount:${n},weight:100}]`,item=(category,cal=0)=>`{id:Session.state.foods.find(f=>f.category==='${category}').id,g:1,snapshot:{cal:${cal},p:0}}`;
  flip('move',walked(4.9),walked(5));flip('move20',walked(19),walked(20));flip('walk3',"d.activities=[{type:'walk',mode:'distance',amount:2.9,weight:100}]","d.activities=[{type:'walk',mode:'distance',amount:3,weight:100}]");
  flip('resistance',"d.activities=[{type:'home',amount:30}]","d.activities=[{type:'resistance',amount:4},{type:'resistance',amount:6}]");
  flip('water','d.water=1.99','d.water=2');flip('sleep','d.sleep=6.5','d.sleep=7');
  flip('protein',"d.meals[0].items=[{id:'e0',g:100,snapshot:{cal:0,p:78}}]","d.meals[0].items=[{id:'e0',g:100,snapshot:{cal:0,p:78.4}}]");
  flip('produce',`d.meals[0].items=[${item('bread')}]`,`d.meals[0].items=[${item('fruit')}]`);flip('legumes',`d.meals[0].items=[${item('fruit')}]`,`d.meals[0].items=[${item('legumes')}]`);
  flip('breakfast',`d.meals[0].items=[];d.meals[1].items=[${item('fruit')}]`,`d.meals[0].items=[${item('fruit')}]`);
  flip('threeMeals',`d.meals[0].items=d.meals[1].items=[${item('fruit')}];d.meals[2].items=[]`,`d.meals[2].items=[${item('fruit')}]`);
  // 26 Dec is a Saturday, so use the finished week and the whole month.
  a.run("d.meals.forEach(m=>m.items=[]);d.activities=[];d.water=d.sleep='';T='2026-12-25'");const days=(n,edit)=>`for(let i=0;i<25;i++){const k=Dates.shift(T,-i),x=Session.day(k);x.meals.forEach(m=>m.items=[]);x.activities=[];x.weight=x.water=x.sleep='';if(i<${n}){${edit}}}`;
  const eat=(cal=1)=>`x.meals[0].items=x.meals[1].items=[{id:'e0',g:100,snapshot:{cal:${cal},p:0}}]`,walk=n=>`x.activities=[{type:'walk',mode:'time',amount:${n},weight:90}]`;
  const counted=(id,n,edit)=>flip(id,days(n-1,edit),days(n,edit));
  counted('weeklyLog',5,eat());counted('weeklyLog7',7,eat());counted('weeklyInside',5,eat(950));flip('weeklyInside',days(7,eat(1500)),days(7,eat(950)));
  counted('weeklyMove',3,walk(9));counted('weeklyMove5',5,walk(9));counted('weeklyMinutes',5,walk(30));counted('weeklyResistance',2,"x.activities=[{type:'resistance',amount:10}]");
  counted('weeklyWeight',1,'x.weight=90');counted('weeklyWater',4,'x.water=2');counted('weeklySleep',5,'x.sleep=7');counted('weeklyProduce',5,`x.meals[0].items=[${item('vegetables')}]`);
  counted('monthlyLog',20,eat());counted('monthlyLog25',25,eat());counted('monthlyInside',18,eat(950));counted('monthlyMove',12,walk(9));counted('monthlyMove20',20,walk(9));
  counted('monthlyMinutes',20,walk(30));counted('monthlyDistance',10,"x.activities=[{type:'walk',mode:'distance',amount:3,weight:90}]");counted('monthlyWeight',4,'x.weight=90');
  assert.deepEqual(a.json('Goals.catalogue.filter(g=>!g.manual).map(g=>g.id)').filter(id=>!tried.has(id)),[],'every goal is covered');
});
test('goals: added ones renew by themselves and never reach back',()=>{
  const a=journal([]),status=(id,k)=>a.run(`Goals.status(Session.state,Goals.find('${id}'),'${k}')`);
  assert.equal(a.run("Goals.add(Session.state,'move20',Dates.today())"),true);assert.equal(a.run("Goals.add(Session.state,'move20',Dates.today())"),false,'once');assert.equal(a.run("Goals.add(Session.state,'nothing',Dates.today())"),false);
  assert.equal(status('move20','2026-12-25'),null);assert.equal(status('move20','2026-12-26'),'active');assert.equal(status('move20','2027-02-01'),'active');
  a.run("Goals.add(Session.state,'monthlyMinutes','2026-12-26')");assert.equal(status('monthlyMinutes','2026-12-02'),'active','the whole period it was added in counts');assert.equal(status('monthlyMinutes','2026-11-30'),null);
  a.run("Session.day('2026-12-25').activities=[{type:'walk',mode:'time',amount:40,weight:100}];Session.commit('2026-12-25')");assert.equal(a.run("Session.state.challengeClaims.some(c=>c.id==='move20')"),false,'no points for a day before it was added');
});
test('goals: a limit per period applies to adding, and surrender frees a place',()=>{
  const a=journal([]);for(const id of ['move20','walk3'])assert.equal(a.run(`Goals.add(Session.state,'${id}',Dates.today())`),true,id);
  assert.equal(a.run("Goals.isFull(Session.state,'daily',Dates.today())"),true);assert.equal(a.run("Goals.add(Session.state,'sleep',Dates.today())"),false);
  a.run("Goals.quit(Session.state,'walk3',Dates.today())");assert.equal(a.run("Goals.add(Session.state,'sleep',Dates.today())"),true);assert.equal(a.run("Goals.resume(Session.state,'walk3',Dates.today())"),true,'taking back is always possible');
});
test('surrender: stays listed until the period ends, then is gone until added again',()=>{
  const a=journal([]),listed=(period,k)=>a.json(`Goals.listed(Session.state,'${period}','${k}').map(g=>g.id)`),status=(id,k)=>a.run(`Goals.status(Session.state,Goals.find('${id}'),'${k}')`);
  assert.equal(a.run("Goals.quit(Session.state,'weeklyMove','2026-12-28')"),true);assert.equal(a.run("Goals.quit(Session.state,'weeklyMove','2026-12-28')"),false);
  assert.equal(status('weeklyMove','2027-01-01'),'quit','last day of the week');assert.ok(listed('weekly','2027-01-01').includes('weeklyMove'));
  assert.equal(status('weeklyMove','2027-01-02'),null);assert.ok(!listed('weekly','2027-01-02').includes('weeklyMove'));assert.equal(a.run("Goals.resume(Session.state,'weeklyMove','2027-01-02')"),false,'too late to take back');
  assert.ok(a.run("Goals.available(Session.state,'weekly','2027-01-02').some(g=>g.id==='weeklyMove')"));assert.equal(a.run("Goals.add(Session.state,'weeklyMove','2027-01-03')"),true);
  assert.deepEqual(['2026-12-30','2027-01-02','2027-02-20'].map(k=>status('weeklyMove',k)),['quit','active','active'],'history is kept');
});
test('surrender taken back: counted from its original time, with everything logged meanwhile',()=>{
  const a=journal([],{now:'2026-12-26T10:00:00'}),walk=k=>a.run(`Session.day('${k}').activities=[{type:'walk',mode:'time',amount:10,weight:100}];Session.commit('${k}')`),claimed=()=>a.run("Session.state.challengeClaims.filter(c=>c.id==='weeklyMove').length");
  walk('2026-12-26');a.now='2026-12-27T10:00:00';a.run("Goals.quit(Session.state,'weeklyMove',Dates.today());Session.commit()");
  walk('2026-12-27');a.now='2026-12-28T10:00:00';walk('2026-12-28');assert.equal(claimed(),0,'nothing while surrendered');
  const start=a.run("Session.state.goals.find(g=>g.id==='weeklyMove').start");
  a.now='2026-12-29T10:00:00';assert.equal(a.run("Goals.resume(Session.state,'weeklyMove',Dates.today())"),true);assert.equal(a.json('Session.commit().earned.map(g=>g.id)').includes('weeklyMove'),true);assert.equal(claimed(),1);
  assert.equal(a.run("Session.state.goals.find(g=>g.id==='weeklyMove').start"),start);assert.equal(a.run("Session.state.challengeClaims.find(c=>c.id==='weeklyMove').date"),'2026-12-28','on the day it was reached');
  assert.equal(a.run('Goals.daysLeft(Goals.find("weeklyMove"),Dates.today())'),4,'the same end');
  assert.equal(a.run("Goals.quit(Session.state,'weeklyMove',Dates.today())"),false,'a reached goal cannot be surrendered');
});
test('manual goals: confirmed only while they apply',()=>{
  const a=journal([1900]);assert.equal(a.run("Goals.toggle(Session.state,'plan',Dates.today())"),null,'not added');a.run("Goals.add(Session.state,'plan',Dates.today())");
  assert.equal(a.run("Goals.toggle(Session.state,'plan',Dates.today()).done"),true);assert.equal(a.run("Goals.quit(Session.state,'plan',Dates.today())"),false);assert.equal(a.run("Goals.toggle(Session.state,'plan',Dates.today()).done"),false);
  a.run("Goals.quit(Session.state,'plan',Dates.today())");assert.equal(a.run("Goals.toggle(Session.state,'plan',Dates.today())"),null,'surrendered');
});
test('goals: not granted while sick, unselected or in the future; old confirmations stay',()=>{
  const a=journal([1900]);const water=()=>a.run("Session.state.challengeClaims.filter(c=>c.id==='water').length");
  a.run("Session.state.streakPauses.push({start:Dates.today(),end:null});Session.day(Dates.today()).water=3;Session.commit()");assert.equal(water(),0);assert.equal(a.run("Goals.toggle(Session.state,'plan',Dates.today())"),null);
  a.run("Session.state.streakPauses=[];Goals.quit(Session.state,'water',Dates.today());Session.commit()");assert.equal(water(),0);
  a.run("Session.state.challengeClaims.push({id:'water',period:'d:'+Dates.today(),date:Dates.today(),xp:10});Session.day(Dates.today()).water=0;Session.commit()");assert.equal(water(),1);
  assert.equal(a.run("Goals.sync(Session.state,Dates.shift(Dates.today(),1)).length"),0);assert.equal(a.run("Goals.toggle(Session.state,'water',Dates.today())"),null);
});
test('savings: nothing before the first finished day, gain shown as gain, comparison between readings',()=>{
  const a=journal([2927,2927,1927]);a.run("Session.day('2026-12-24').weight=105;Session.day('2026-12-26').weight=105.2;Session.commit('2026-12-24',{weightChanged:true})");
  assert.equal(a.run("Savings.since(Session.state,'2026-12-26').counted"),0);assert.equal(a.run("Savings.since(Session.state,'2026-12-24').calories"),-1000);
  const c=a.json('Savings.lastComparison(Session.state)');near(c.expected,0.13);near(c.actual,0.2);assert.equal(c.days,2);
  assert.equal(journal([1900]).run('Savings.lastComparison(Session.state)'),null);
});
test('today\'s effect: the same at any hour, and only food and movement change it',()=>{
  const at=(time,edit)=>{const a=journal([],{now:'2026-12-26T'+time});a.run("Session.day(Dates.today());Session.commit();"+edit);return {...a.json("Savings.report(Session.state,'today')"),impact:a.json('Impact.of(Session.state,Dates.today(),{calories:0,protein:0})')}};
  const empty=at('12:00:00','');assert.equal(empty.live.started,false);assert.equal(empty.counted,0);assert.equal(empty.calories,0,'nothing is claimed before food is logged');
  const big='eat(Dates.today(),2196)';for(const time of ['00:00:00','10:00:00','14:00:00','23:59:00']){const r=at(time,big);near(r.calories,231);near(r.kg,0.03);near(r.kg,-r.impact.netKg,1e-9);near(r.impact.monthlyKg,r.impact.netKg*30,1e-9)}
  near(at('12:00:00',big).live.burned,2427/2);assert.equal(at('12:00:00',big).live.burn,2427);const walk="Session.day(Dates.today()).activities=[{type:'walk',mode:'time',amount:10,pace:'normal',weight:105}]";
  near(at('12:00:00',big+';'+walk).calories,231+45.94);near(at('12:00:00',big+';'+walk).live.burned,2427/2+45.94);
  near(at('12:00:00',big+";Session.state.travelPeriods=[{start:Dates.today(),end:null,level:1}]").live.burned,(2427+202.25)/2);
});
test('savings ranges: today alone, then finished days of a week, since the last weight, since the beginning',()=>{
  const a=journal([1927,1927,1927,1927,null,1927,1927,1927,1927,927],{now:'2026-12-26T00:00:00'}),report=r=>a.json(`Savings.report(Session.state,'${r}')`);
  assert.equal(report('weight').from,'2026-12-17','no reading yet, so from the first logged day');
  a.run("Session.day('2026-12-24').weight=104;Session.commit('2026-12-24',{weightChanged:true});for(const d of Object.values(Session.state.days))d.plan=Session.state.days['2026-12-17'].plan");
  assert.deepEqual(['today','week','weight','start'].map(r=>report(r).from),['2026-12-26','2026-12-19','2026-12-24','2026-12-17']);
  near(report('today').calories,1500);near(report('week').calories,3000);near(report('weight').calories,1000);near(report('start').calories,4000);
  assert.equal(report('week').missing,1);assert.equal(report('start').counted,8);const w=report('weight');assert.equal(w.startWeight,104);near(w.expectedWeight,104-1000/7700,1e-6);assert.equal(report('start').startWeight,105);
  is('Savings.nextKilo(1000)',{whole:0,left:6700,share:1000/7700});assert.equal(app.run('Savings.nextKilo(8000).whole'),1);assert.equal(app.run('Savings.nextKilo(8000).left'),7400);assert.equal(app.run('Savings.nextKilo(-50).left'),7700);
});
test('coach: one fitting suggestion for every situation',()=>{
  const title=(days,edit='')=>{const a=journal(days);a.run(edit+';Session.commit()');return a.run('Coach.next(Session.state,Dates.today(),Session.streak).title')};
  const walk="Session.day(Dates.today()).activities.push({type:'walk',amount:10,weight:105})";
  assert.equal(title([1900,null]),'ابدأ يومك');assert.equal(title([1900],'eat(Dates.today(),500,1)'),'وجبة كمان واليوم يتحسب');assert.equal(title([1900]),'أنت ماشي كويس');
  assert.equal(title([1900],walk),'يوم جميل');assert.equal(title([3500]),'يوم واحد لا يغيّر رحلتك');assert.equal(title([1900,1900,null,null,null,null]),'أهلاً بعودتك');
  assert.equal(title([1900,1900,null,null,null]),'سلسلتك ممكن ترجع');assert.equal(title([1900],'Session.state.streakPauses.push({start:Dates.today(),end:null})'),'سلامتك أولاً');
});
test('pattern: names the heavy meal, speaks only with evidence',()=>{
  assert.equal(journal([1900,3500,1900]).run('Coach.pattern(Session.state,Dates.today())'),null);
  const a=journal([3500,3500,1900]);assert.match(a.run('Coach.pattern(Session.state,Dates.today()).text'),/يمثل 50%/);
  a.run("for(const k of ['2026-12-24','2026-12-25'])Session.day(k).meals.forEach(m=>m.items=[{id:'e0',g:100,snapshot:{cal:875,p:1}}])");assert.match(a.run('Coach.pattern(Session.state,Dates.today()).text'),/موزع/);
});

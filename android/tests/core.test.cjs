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
  const a=journal([]);a.run("Session.state.selectedChallenges=Goals.catalogue.map(g=>g.id);var T=Dates.today(),d=Session.day(T)");
  const has=id=>a.run(`Goals.sync(Session.state,T);!!Goals.claimOf(Session.state,Goals.catalogue.find(g=>g.id==='${id}'),T)`);
  const flip=(id,below,at)=>{a.run(below);assert.equal(has(id),false,id+' below');a.run(at);assert.equal(has(id),true,id+' at');a.run(below);assert.equal(has(id),false,id+' withdrawn')};
  flip('move',"d.activities=[{type:'walk',mode:'time',amount:4.9,weight:100}]","d.activities=[{type:'walk',mode:'time',amount:5,weight:100}]");
  flip('water','d.water=1.99','d.water=2');flip('sleep','d.sleep=6.5','d.sleep=7');
  flip('protein',"d.meals[0].items=[{id:'e0',g:100,snapshot:{cal:0,p:78}}]","d.meals[0].items=[{id:'e0',g:100,snapshot:{cal:0,p:78.4}}]");
  flip('produce',"d.meals[0].items=[{id:'e0',g:1,snapshot:{cal:0,p:0}}]","d.meals[0].items=[{id:Session.state.foods.find(f=>f.category==='fruit').id,g:1,snapshot:{cal:0,p:0}}]");
  // 26 Dec is a Saturday, so use the finished week and the whole month.
  a.run("T='2026-12-25'");const days=(n,edit)=>`for(let i=0;i<25;i++){const k=Dates.shift(T,-i),x=Session.day(k);if(i<${n}){${edit}}else{x.meals.forEach(m=>m.items=[]);x.activities=[];x.weight=''}}`;
  const eat="x.meals[0].items=x.meals[1].items=[{id:'e0',g:1,snapshot:{cal:1,p:0}}]",walk="x.activities=[{type:'walk',amount:9,weight:90}]";
  flip('weeklyLog',days(4,eat),days(5,eat));flip('weeklyMove',days(2,walk),days(3,walk));flip('weeklyWeight',days(0,''),days(1,'x.weight=90'));
  flip('monthlyLog',days(19,eat),days(20,eat));flip('monthlyMove',days(11,walk),days(12,walk));
});
test('goals: not granted while sick, unselected or in the future; old confirmations stay',()=>{
  const a=journal([1900]);const water=()=>a.run("Session.state.challengeClaims.filter(c=>c.id==='water').length");
  a.run("Session.state.streakPauses.push({start:Dates.today(),end:null});Session.day(Dates.today()).water=3;Session.commit()");assert.equal(water(),0);assert.equal(a.run("Goals.toggle(Session.state,'plan',Dates.today())"),null);
  a.run("Session.state.streakPauses=[];Session.state.selectedChallenges=['move'];Session.commit()");assert.equal(water(),0);
  a.run("Session.state.challengeClaims.push({id:'water',period:'d:'+Dates.today(),date:Dates.today(),xp:10});Session.day(Dates.today()).water=0;Session.commit()");assert.equal(water(),1);
  assert.equal(a.run("Goals.sync(Session.state,Dates.shift(Dates.today(),1)).length"),0);assert.equal(a.run("Goals.toggle(Session.state,'water',Dates.today())"),null);
});
test('savings: nothing before the first finished day, gain shown as gain, comparison between readings',()=>{
  const a=journal([2927,2927,1927]);a.run("Session.day('2026-12-24').weight=105;Session.day('2026-12-26').weight=105.2;Session.commit('2026-12-24',{weightChanged:true})");
  assert.equal(a.run("Savings.since(Session.state,'2026-12-26').counted"),0);assert.equal(a.run("Savings.since(Session.state,'2026-12-24').calories"),-1000);
  const c=a.json('Savings.lastComparison(Session.state)');near(c.expected,0.13);near(c.actual,0.2);assert.equal(c.days,2);
  assert.equal(journal([1900]).run('Savings.lastComparison(Session.state)'),null);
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

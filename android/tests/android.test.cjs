// Native code: contracts with the page, the storage SQL, and the widget and reminder decisions.
// The Java part needs JAVA_HOME and ANDROID_HOME (or ANDROID_JAR).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite'),{journal,assets}=require('./harness.cjs');
const main=path.join(__dirname,'../app/src/main'),java=path.join(main,'java/com/weightmanager/app'),read=(...p)=>fs.readFileSync(path.join(...p),'utf8');
const source=name=>read(java,name+'.java'),all=fs.readdirSync(java).map(f=>read(java,f)).join('\n');
const found=(text,pattern)=>[...text.matchAll(pattern)].map(m=>m[1]);

test('every device call of the page has a native method with the same number of arguments',()=>{
  const count=s=>s.trim()?s.split(',').length:0;
  const native=new Map([...all.matchAll(/@JavascriptInterface public \w+ (\w+)\(([^)]*)\)/g)].map(m=>[m[1],count(m[2])]));
  for(const [,name,args] of read(assets,'js/app/device.js').matchAll(/call\('(\w+)'(?:,([^)|]*))?/g)){assert.ok(native.has(name),name);assert.equal(count(args||''),native.get(name),name)}
});
test('every script Android runs exists in the page',()=>{const app=read(assets,'js/main.js');for(const name of found(all,/App\.(\w+)\(/g))assert.match(app,new RegExp('\\b'+name+'[(:]'),name)});
test('widget buttons: each view exists and each route is known to the page',()=>{
  const ids=found(source('WidgetRenderer'),/R\.id\.(\w+)/g),sheet=n=>read(main,'res/layout/widget_'+n+'.xml'),layout=['small','medium','large','actions'].map(sheet).join(''),quick=read(assets,'js/ui/quick.js');for(const id of ids)assert.ok(layout.includes('@+id/'+id+'"'),id);
  for(const n of ['small','medium','large'])for(const id of ['widget_header','widget_remaining','widget_food','widget_water','widget_walk'])assert.ok((sheet(n)+(n==='small'?'':sheet('actions'))).includes('@+id/'+id+'"'),n+' '+id);
  const routes=found(source('WidgetRenderer').match(/ROUTES = \{([^}]*)/)[1],/"([^"]+)"/g);assert.deepEqual(routes,['food','weight','move','sleep']);for(const r of routes)assert.match(quick,new RegExp("[ {,\\n]'?"+r.replace('+','\\+')+"'?:"),r);
  for(const tag of found(layout,/<([A-Z]\w+)/g))assert.ok(['LinearLayout','FrameLayout','TextView','ImageView','ProgressBar'].includes(tag),tag+' is not allowed in a widget');
});
test('widget resources: every reference exists, and night has every colour',()=>{
  const files=dir=>fs.readdirSync(path.join(main,'res',dir)).map(f=>[f.replace('.xml',''),read(main,'res',dir,f)]),every=[...files('layout'),...files('drawable'),...files('xml'),...files('values'),...files('values-v31')].map(f=>f[1]).join('')+read(main,'AndroidManifest.xml');
  const names=(dir,tag)=>files(dir).flatMap(f=>found(f[1],new RegExp('<'+tag+' name="([\\w.]+)"','g'))),known={drawable:files('drawable').map(f=>f[0]),layout:files('layout').map(f=>f[0]),xml:files('xml').map(f=>f[0]),color:names('values','color'),string:names('values','string'),style:names('values','style'),dimen:names('values','dimen')};
  for(const [kind,list] of Object.entries(known)){for(const name of found(every,new RegExp('"?@'+kind+'/([\\w.]+)','g')))assert.ok(list.includes(name),kind+'/'+name);for(const name of found(all,new RegExp('R\\.'+kind+'\\.(\\w+)','g')))assert.ok(list.includes(name)||name==='',kind+'.'+name)}
  assert.deepEqual(names('values-night','color'),known.color);
});
test('widget: every redraw sets the next midnight, and date events redraw it',()=>{
  const widget=source('WeightWidget'),clock=source('WidgetClock'),manifest=read(main,'AndroidManifest.xml').match(/WeightWidget"[\s\S]*?<\/receiver>/)[0];
  assert.match(widget,/length == 0\) return;\s*WidgetClock\.schedule\(context\)/);assert.match(widget,/DATE_EVENTS\.contains\(intent\.getAction\(\)\)\) refresh\(context\)/);assert.match(widget,/onDisabled[^}]*WidgetClock\.cancel/);
  assert.match(clock,/setAndAllowWhileIdle/);assert.match(clock,/WeightWidget\.class\)\.setAction\(NEW_DAY\)/);assert.match(widget,/WidgetClock\.NEW_DAY/);
  for(const action of ['BOOT_COMPLETED','MY_PACKAGE_REPLACED','TIME_SET','TIMEZONE_CHANGED'])assert.ok(manifest.includes('android.intent.action.'+action),action);
  assert.doesNotMatch(read(main,'AndroidManifest.xml'),/EXACT_ALARM/);
});
test('one-tap kinds are the ones the page can apply',()=>{const kinds=found(source('WidgetActionReceiver'),/(?:WATER|WALK) = "(\w+)"/g),page=read(assets,'js/app/widget-entries.js');for(const kind of [...source('WidgetActionReceiver').matchAll(/(WATER|WALK|UNDO) = "(\w+)"/g)].filter(m=>m[1]!=='UNDO').map(m=>m[2]))assert.match(page,new RegExp('\\b'+kind+'\\(day'));
  assert.match(source('WidgetSummary'),/CUP = 0\.25/);assert.match(page,/cup=0\.25/);assert.match(source('WidgetSummary'),/WALK_MINUTES = 10/);assert.match(page,/walkMinutes=10/)});
test('manifest: local only, quick window separate from the app',()=>{
  const m=read(main,'AndroidManifest.xml');assert.doesNotMatch(m,/INTERNET|ACCESS_|READ_|WRITE_/);assert.match(m,/QuickEntryActivity" android:exported="false"/);assert.match(m,/WidgetActionReceiver" android:exported="false"/);assert.match(m,/taskAffinity=""/);
  for(const name of found(m,/android:name="\.(\w+)"/g))assert.ok(fs.existsSync(path.join(java,name+'.java')),name);
});

/** The statements of Store.java, run on real SQLite. */
function storage(){
  const db=new DatabaseSync(':memory:'),text=source('Store'),daily='daily-',copies=text.match(/DAILY_COPIES = (\d+)/)[1],chunk=Number(text.match(/CHUNK = ([\d_]+)/)[1].replaceAll('_',''));
  const sql=start=>{const from=text.indexOf('"'+start);assert.ok(from>0,start);return text.slice(from,text.slice(from).search(/"[,)]|[A-Z] \+ "\)"\)|\)"\);/)+from+1)};
  const join=raw=>raw.replace(/"\s*\+\s*DAILY_COPIES[\s\S]*/,copies+')').replace(/"\s*\+\s*DAILY\s*\+\s*"/g,daily).replace(/"\s*\+\s*"/g,'').replace(/^"|"$/g,'');
  db.exec(join(sql('CREATE TABLE state')));db.exec(join(sql('CREATE TABLE IF NOT EXISTS backup')));
  const copy=(slot,at)=>db.prepare(join(sql('INSERT OR REPLACE INTO backup'))).run(slot,at),prune=()=>db.exec(join(sql('DELETE FROM backup')));
  const write=json=>db.prepare('INSERT OR REPLACE INTO state(id,json) VALUES(1,?)').run(json);
  const load=()=>{let out='';for(let from=1;;from+=chunk){const part=Object.values(db.prepare(`SELECT substr(json,${from},${chunk}) FROM state WHERE id=1`).get()||{})[0];if(!part)return out;assert.ok(Buffer.byteLength(part)<2e6);out+=part}};
  return {db,copy,prune,write,load};
}
test('storage: a document beyond the 2 MB window is read back exactly',()=>{
  const s=storage();assert.equal(s.load(),'');for(const text of ['{}','ع🔥'.repeat(1_500_000),'x'.repeat(200_000),'x'.repeat(200_001)]){s.write(text);assert.ok(s.load()===text,String(text.length))}
});
test('storage: five daily copies are kept, named copies are never pruned',()=>{
  const s=storage();s.copy('before-update',1);assert.equal(s.db.prepare('SELECT count(*) n FROM backup').get().n,0,'nothing to copy before the first save');
  s.write('{"n":0}');s.copy('before-update',1);for(let i=1;i<=9;i++){s.copy('daily-2026-12-0'+i,i);s.prune();s.write(`{"n":${i}}`)}
  const rows=s.db.prepare('SELECT slot,json FROM backup ORDER BY slot').all();assert.deepEqual(rows.map(r=>r.slot),['before-update',...[5,6,7,8,9].map(i=>'daily-2026-12-0'+i)]);assert.equal(rows.at(-1).json,'{"n":8}','copy holds the previous day');
});

test('storage: widget entries leave only with the document that includes them, and ids are never reused',()=>{
  const {db}=storage(),text=source('Store'),sql=start=>text.match(new RegExp('"('+start.replace(/[()*]/g,'\\$&')+'[^"]*)"'))[1];db.exec(sql('CREATE TABLE IF NOT EXISTS entry'));
  const add=kind=>db.prepare(sql('INSERT INTO entry')).run('2026-12-26T10:00:00.000',kind),ids=()=>db.prepare(sql('SELECT id,at,kind FROM entry')).all().map(r=>r.id),drop=id=>db.prepare(sql('DELETE FROM entry')).run(id);
  add('water');add('walk');drop(0);assert.deepEqual(ids(),[1,2]);add('water');drop(2);assert.deepEqual(ids(),[3],'a tap during the save stays');drop(3);add('water');assert.deepEqual(ids(),[4]);
  db.exec('DELETE FROM entry WHERE '+sql('id=(SELECT max'));assert.deepEqual(ids(),[]);
});

const home=process.env.JAVA_HOME,jar=process.env.ANDROID_JAR||process.env.ANDROID_HOME&&path.join(process.env.ANDROID_HOME,'platforms/android-35/android.jar');
test('widget and reminder decisions of the shipped Java code',{skip:home&&jar?false:'JAVA_HOME and ANDROID_HOME are not set'},()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'weight-java-')),bin=name=>path.join(home,'bin',name+(process.platform==='win32'?'.exe':''));
  try{
    const stub=path.join(dir,'R.java'),ids=n=>[...new Set(found(all,new RegExp('R\\.'+n+'\\.(\\w+)','g')))].map((id,i)=>`public static final int ${id}=${i+1};`).join('');
    fs.writeFileSync(stub,`package com.weightmanager.app;final class R{static final class id{${ids('id')}}static final class layout{${ids('layout')}}static final class drawable{${ids('drawable')}}}`);
    // javac on Windows cannot open paths with Arabic letters, so it compiles copies.
    const files=[java,path.join(__dirname,'java/org/json'),path.join(__dirname,'java/com/weightmanager/app')].flatMap(d=>fs.readdirSync(d).map(f=>{const to=path.join(dir,f);fs.copyFileSync(path.join(d,f),to);return to}));
    execFileSync(bin('javac'),['-nowarn','-encoding','UTF-8','-d',dir,'-cp',jar,...files,stub],{stdio:'pipe'});
    const cases=[],add=(name,document,date,expected,entries=[])=>{const file=path.join(dir,'d'+cases.length+'.json');fs.writeFileSync(file,document);fs.writeFileSync(file+'.entries',JSON.stringify(entries));cases.push({name,file,date,expected})};
    const doc=(days,edit='')=>{const a=journal(days);if(edit)a.run(edit+';Session.commit()');return a.device.stored},today='2026-12-26';
    const three=doc([1900,1900,1900]),open=doc([1900,1900,null]);
    add('counted today',three,today,{streak:3,shields:1,remaining:200,due:false,status:/اتحسب/});
    add('next morning',three,'2026-12-27',{streak:3,remaining:2100,due:true,status:/لتكبر/,title:/🔥 سلسلتك 3/});
    const walked=doc([1900],"Session.day(Dates.today()).activities.push({type:'walk',mode:'time',amount:60,pace:'fast',weight:105});Session.day(Dates.today()).water=2");
    add('a new day starts clean without opening the app',walked,'2026-12-27',{remaining:2100,water:0,minutes:0,goals:'0/3',status:/لتكبر/});
    add('a shield covers a missed day',three,'2026-12-28',{streak:3,shields:0,due:true});
    add('chain can be repaired',three,'2026-12-29',{streak:0,repair:3,due:true,status:/لترجع سلسلة 3/,title:/سلسلة 3/});
    add('not opened for a month',three,'2027-01-26',{streak:0,due:true,status:/ابدأ/});
    add('nothing logged yet',open,today,{streak:2,due:true,status:/ابدأ يومك/});
    add('one meal logged',doc([1900,1900,null],'eat(Dates.today(),700,1)'),today,{remaining:1400,due:true,status:/وجبة كمان/});
    add('over the target',doc([1900,3500]),today,{remaining:-1400,due:false,status:/رقمك محفوظ/,left:/فوق هدفك/});
    add('sick',doc([1900,1900,null],'Session.state.streakPauses.push({start:Dates.today(),end:null})'),today,{streak:2,due:false,status:/سلامتك/});
    add('water and goals',doc([1900],'Session.day(Dates.today()).water=2'),today,{water:2,goals:'1/3'});
    const tapped=(kind,date=today)=>({id:1,date,kind,at:date+'T10:00:00.000'});
    add('taps show at once',doc([1900],'Session.day(Dates.today()).water=1'),today,{water:1.5,minutes:10,remaining:246,water_done:'✓ كوب ماء · 1.5 لتر',walk_done:/اليوم 10 د/},[tapped('water'),tapped('walk'),tapped('water'),tapped('water','2026-12-25')]);
    add('taps after midnight',three,'2026-12-27',{water:0.25,remaining:2100},[tapped('water','2026-12-27'),tapped('walk')]);
    add('document of 2.10.0',read(__dirname,'fixtures/state-2.10.0.json'),'2026-12-25',{available:true});
    add('new user','',today,{available:false,due:false,status:/افتح التطبيق/});add('damaged','{"widgetSummary":{',today,{available:false,due:false});
    const lines=execFileSync(bin('java'),['-Dfile.encoding=UTF-8','-cp',dir+path.delimiter+jar,'com.weightmanager.app.WidgetProbe',...cases.flatMap(c=>[c.file,c.date])],{encoding:'utf8'}).trim().split(/\r?\n/);
    cases.forEach(({name,expected},i)=>{
      const [available,streak,shields,repair,remaining,water,minutes,goals,due,status,left,title,water_done,walk_done]=lines[i].split('|');
      const got={available:available==='true',streak:+streak,shields:+shields,repair:+repair,remaining:+remaining,water:+water,minutes:+minutes,goals,water_done,walk_done,due:due==='true',status,left,title};
      for(const [key,value] of Object.entries(expected))value instanceof RegExp?assert.match(got[key],value,name):assert.equal(got[key],value,name+': '+key);
    });
    const at=times=>execFileSync(bin('java'),['-cp',dir+path.delimiter+jar,'com.weightmanager.app.WidgetProbe','next-day',...times],{encoding:'utf8'}).trim().split(/\r?\n/);
    // Egypt moves the clock at midnight in spring: 24 April 2026 starts at 01:00.
    assert.deepEqual(at(['2026-12-26T23:59:59+02:00[Africa/Cairo]','2026-12-27T00:00:05+02:00[Africa/Cairo]','2026-04-23T20:00:00+02:00[Africa/Cairo]','2026-12-31T08:00:00Z']),
      ['2026-12-27T00:00:05+02:00[Africa/Cairo]','2026-12-28T00:00:05+02:00[Africa/Cairo]','2026-04-24T01:00:05+03:00[Africa/Cairo]','2027-01-01T00:00:05Z']);
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

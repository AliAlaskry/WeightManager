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
  const ids=found(source('WidgetRenderer'),/R\.id\.(\w+)/g),layout=read(main,'res/layout/widget.xml'),quick=read(assets,'js/ui/quick.js');for(const id of ids)assert.ok(layout.includes('@+id/'+id+'"'),id);
  const routes=found(source('WidgetRenderer').match(/ROUTES = \{([^}]*)/)[1],/"([^"]+)"/g);assert.equal(routes.length,6);for(const r of routes)assert.match(quick,new RegExp("[ {,\\n]'?"+r.replace('+','\\+')+"'?:"),r);
  for(const tag of found(layout,/<([A-Z]\w+)/g))assert.ok(['LinearLayout','TextView','ProgressBar'].includes(tag),tag+' is not allowed in a widget');
});
test('manifest: local only, quick window separate from the app',()=>{
  const m=read(main,'AndroidManifest.xml');assert.doesNotMatch(m,/INTERNET|ACCESS_|READ_|WRITE_/);assert.match(m,/QuickEntryActivity" android:exported="false"/);assert.match(m,/taskAffinity=""/);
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

const home=process.env.JAVA_HOME,jar=process.env.ANDROID_JAR||process.env.ANDROID_HOME&&path.join(process.env.ANDROID_HOME,'platforms/android-35/android.jar');
test('widget and reminder decisions of the shipped Java code',{skip:home&&jar?false:'JAVA_HOME and ANDROID_HOME are not set'},()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'weight-java-')),bin=name=>path.join(home,'bin',name+(process.platform==='win32'?'.exe':''));
  try{
    const stub=path.join(dir,'R.java'),ids=n=>[...new Set(found(all,new RegExp('R\\.'+n+'\\.(\\w+)','g')))].map((id,i)=>`public static final int ${id}=${i+1};`).join('');
    fs.writeFileSync(stub,`package com.weightmanager.app;final class R{static final class id{${ids('id')}}static final class layout{${ids('layout')}}static final class drawable{${ids('drawable')}}}`);
    // javac on Windows cannot open paths with Arabic letters, so it compiles copies.
    const files=[java,path.join(__dirname,'java/org/json'),path.join(__dirname,'java/com/weightmanager/app')].flatMap(d=>fs.readdirSync(d).map(f=>{const to=path.join(dir,f);fs.copyFileSync(path.join(d,f),to);return to}));
    execFileSync(bin('javac'),['-nowarn','-encoding','UTF-8','-d',dir,'-cp',jar,...files,stub],{stdio:'pipe'});
    const cases=[],add=(name,document,date,expected)=>{const file=path.join(dir,'d'+cases.length+'.json');fs.writeFileSync(file,document);cases.push({name,file,date,expected})};
    const doc=(days,edit='')=>{const a=journal(days);if(edit)a.run(edit+';Session.commit()');return a.device.stored},today='2026-12-26';
    const three=doc([1900,1900,1900]),open=doc([1900,1900,null]);
    add('counted today',three,today,{streak:3,shields:1,remaining:200,due:false,status:/اتحسب/});
    add('next morning',three,'2026-12-27',{streak:3,remaining:2100,xp:0,due:true,status:/لتكبر/,title:/🔥 سلسلتك 3/});
    add('a shield covers a missed day',three,'2026-12-28',{streak:3,shields:0,due:true});
    add('chain can be repaired',three,'2026-12-29',{streak:0,repair:3,due:true,status:/لترجع سلسلة 3/,title:/سلسلة 3/});
    add('not opened for a month',three,'2027-01-26',{streak:0,due:true,status:/ابدأ/});
    add('nothing logged yet',open,today,{streak:2,due:true,status:/ابدأ يومك/});
    add('one meal logged',doc([1900,1900,null],'eat(Dates.today(),700,1)'),today,{remaining:1400,due:true,status:/وجبة كمان/});
    add('over the target',doc([1900,3500]),today,{remaining:-1400,due:false,status:/رقمك محفوظ/,left:/فوق هدفك بـ 1,400/});
    add('sick',doc([1900,1900,null],'Session.state.streakPauses.push({start:Dates.today(),end:null})'),today,{streak:2,due:false,status:/سلامتك/});
    add('water and XP',doc([1900],'Session.day(Dates.today()).water=2'),today,{water:2,xp:45});
    add('document of 2.10.0',read(__dirname,'fixtures/state-2.10.0.json'),'2026-12-25',{available:true});
    add('new user','',today,{available:false,due:false,status:/افتح التطبيق/});add('damaged','{"widgetSummary":{',today,{available:false,due:false});
    const lines=execFileSync(bin('java'),['-Dfile.encoding=UTF-8','-cp',dir+path.delimiter+jar,'com.weightmanager.app.WidgetProbe',...cases.flatMap(c=>[c.file,c.date])],{encoding:'utf8'}).trim().split(/\r?\n/);
    cases.forEach(({name,expected},i)=>{
      const [available,streak,shields,repair,remaining,water,xp,due,status,left,title]=lines[i].split('|');
      const got={available:available==='true',streak:+streak,shields:+shields,repair:+repair,remaining:+remaining,water:+water,xp:+xp,due:due==='true',status,left,title};
      for(const [key,value] of Object.entries(expected))value instanceof RegExp?assert.match(got[key],value,name):assert.equal(got[key],value,name+': '+key);
    });
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

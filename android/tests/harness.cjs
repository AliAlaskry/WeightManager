// Loads the app's own scripts, in page order, into an isolated context with a movable clock.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assets=path.join(__dirname,'../app/src/main/assets');
const scripts=[...fs.readFileSync(path.join(assets,'index.html'),'utf8').matchAll(/script src="([^"]+)"/g)].map(m=>m[1]);

/** options: now (ISO text), stored (document text), readFails */
function boot({now='2026-12-26T14:00:00',stored='',readFails=false}={}){
  const clock={now:new Date(now).getTime()},device={stored,writes:0,backups:{},fail:false,entries:[],lastEntry:0};
  class MovableDate extends Date{constructor(...a){a.length?super(...a):super(clock.now)}static now(){return clock.now}}
  const Native={
    read(){if(readFails)throw Error('unreadable');return device.stored},
    widgetEntries:()=>JSON.stringify(device.entries),
    write(text,included){if(device.fail)return false;device.entries=device.entries.filter(e=>e.id>included);device.stored=text;device.writes++;return true},
    keepBackup(slot){if(device.fail)return false;device.backups[slot]=device.stored;return true},
    readBackup:slot=>device.backups[slot],backups:()=>'[]'
  };
  const context=vm.createContext({window:{Native},structuredClone,Date:MovableDate,console});
  for(const file of scripts.filter(s=>!s.startsWith('js/ui/')&&s!=='js/main.js'))
    vm.runInContext(fs.readFileSync(path.join(assets,file),'utf8'),context,{filename:file});
  /** What a tap on the widget leaves behind. */
  const tapWidget=(kind,at='2026-12-26T13:00:00.000')=>device.entries.push({id:++device.lastEntry,date:at.slice(0,10),at,kind});
  return {device,tapWidget,run:code=>vm.runInContext(code,context),json:code=>JSON.parse(vm.runInContext('JSON.stringify('+code+')',context)),
    set now(iso){clock.now=new Date(iso).getTime()}};
}
const profile="{weight:105,height:174,age:24,sex:'male',rate:0.3,target:85}";
/** App with one entry per past day, ending today. A number is kcal over two meals; null is a missed day. */
function journal(days,options){
  const app=boot(options);app.run('Session.load()');
  app.run(`Object.assign(Session.state.settings,${profile});Session.commit();
    var eat=(k,cal,meals=2)=>{const d=Session.day(k);for(let m=0;m<4;m++)d.meals[m].items=m<meals?[{id:'e0',g:100,snapshot:{name:'x',cal:cal/meals,p:30}}]:[]}`);
  app.run(`${JSON.stringify(days)}.forEach((c,i,all)=>{if(c!=null){const k=Dates.shift(Dates.today(),i-all.length+1);eat(k,c);Session.commit(k)}})`);
  return app;
}
module.exports={boot,journal,profile,assets,scripts};

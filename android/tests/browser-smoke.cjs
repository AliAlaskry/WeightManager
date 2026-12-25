// Optional real-browser integration test. Set CHROME_BIN to a Chromium executable.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const chrome=process.env.CHROME_BIN||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const root=fs.mkdtempSync(path.join(process.cwd(),'.browser-test-'));
try{
  fs.cpSync('android/app/src/main/assets',root,{recursive:true});
  const file=path.join(root,'index.html');
  let html=fs.readFileSync(file,'utf8');
  html=html.replace('<script src="foods.js"></script>',`<script>
    const fixture={version:2,settings:{weight:105,height:174,age:24,sex:'male',activity:1.2,rate:0.3},foods:[],days:{}};
    window.Native={read:()=>JSON.stringify({...fixture,foods:[...base,...extra]}),write:()=>true,reminderSettings:()=>'{"enabled":false,"hour":19,"minute":0}'};
  </script><script src="foods.js"></script>`);
  html=html.replace('</body>',`<script>
    try{
      const check=(v,m)=>{if(!v)throw Error(m)};
      check(document.querySelector('.coachCard'),'coach');
      check(document.querySelectorAll('.habitRow').length>=3,'challenge goals');
      claimChallenge(0);check(document.querySelector('.habitRow.checked'),'goal check');claimChallenge(0);
      manageChallenges();check(document.querySelectorAll('.challengeChoice').length>=9,'catalog');closeSheet();
      startPause();check(pausedOn(today()),'pause');resumePause();check(!pausedOn(today()),'resume');
      go('settings');
      const xp=document.querySelector('input[name=age]');
      xp.value='١٢٣';xp.dispatchEvent(new Event('input',{bubbles:true}));
      check(xp.value==='123'&&!xp.checkValidity(),'numeric validation');
      xp.value='25';xp.dispatchEvent(new Event('input',{bubbles:true}));
      check(xp.checkValidity(),'valid input');
      go('progress');check(document.querySelectorAll('.calDay').length>=28,'calendar');
      go('food');check(document.querySelectorAll('.libraryGroup').length>0,'categories');
      check(document.querySelector('.libraryGroup details'),'foldout');
      toggleLibrary(true);check(document.querySelector('.libraryGroup details[open]'),'expand');
      toggleLibrary(false);check(!document.querySelector('.libraryGroup details[open]'),'collapse');
      editCategory();check(document.querySelector('#sheet').open,'category sheet');closeSheet();
      go('today');day().water=1;day().meals[0].items.push({id:'f0',g:100,snapshot:{name:'اختبار',cal:100,p:10}});
      quickFood();pickFood(0);
      const portion=document.querySelector('#portionForm');
      portion.elements.unit.value='half';changePortionUnit();portion.elements.quantity.value='2';
      portion.dispatchEvent(new Event('input',{bubbles:true}));portion.requestSubmit();
      check(day().meals[0].items.at(-1).g===80,'household conversion');
      day().meals[0].items.pop();editIndex=-1;
      editUnits(0);check(document.querySelectorAll('.unitRow').length>=3,'custom units');
      addUnitRow();check(document.querySelector('.unitRow:last-child'),'custom unit row');closeSheet();
      requestBulk('items',0);check(document.querySelector('#sheet').open,'bulk confirmation');
      applyBulk('items',0);check(day().meals[0].items.length===0,'bulk clear');undoBulk();
      check(day().meals[0].items.length===1,'bulk undo');
      day().meals[0].items[0].snapshot.cal=4000;render();
      check(document.querySelectorAll('.coachOptions button').length===3,'walking suggestions');
      quickWalk(5);check(document.querySelector('#moveForm [name=amount]').value==='5','quick walk');closeSheet();
      openInbox();check(document.querySelector('#sheet').open,'inbox');closeSheet();
      go('progress');check(document.querySelector('.streakHint'),'personal streak');
      go('settings');openReminder();check(document.querySelector('input[type=time]'),'reminders');
      document.body.insertAdjacentHTML('beforeend','<pre id="testResult">PASS</pre>');
    }catch(e){document.body.insertAdjacentHTML('beforeend','<pre id="testResult">FAIL '+e.message+'</pre>')}
  </script></body>`);
  fs.writeFileSync(file,html);
  const output=execFileSync(chrome,['--headless','--disable-gpu','--no-first-run','--disable-extensions','--disable-breakpad','--disable-crash-reporter',
    '--user-data-dir='+path.join(root,'profile'),'--dump-dom','file:///'+file.replaceAll('\\','/')],
    {encoding:'utf8',timeout:45000,stdio:['ignore','pipe','pipe'],maxBuffer:8*1024*1024});
  if(!output.includes('<pre id="testResult">PASS</pre>')){
    const result=output.match(/<pre id="testResult">[^<]*/)?.[0]||'No result';
    throw Error(result);
  }
  console.log('Browser integration smoke tests passed');
}finally{fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:200})}

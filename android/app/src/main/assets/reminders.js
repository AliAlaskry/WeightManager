function reminderConfig(){
  try{return JSON.parse(Native.reminderSettings())}catch{return {enabled:false,hour:19,minute:0}}
}
function reminderCard(){
  const r=reminderConfig();
  return '<section class="card"><div class="sectionHead"><h2>التذكيرات</h2><small>'+(r.enabled?'مفعّلة':'متوقفة')+
    '</small></div><p class="muted">تذكير يومي اختياري عند الحاجة لتسجيل يومك.</p>'+btn('ضبط التذكير','openReminder()')+'</section>';
}
function openReminder(){
  const r=reminderConfig(),time=String(r.hour).padStart(2,'0')+':'+String(r.minute).padStart(2,'0');
  sheet('تذكير اليوم','<form onsubmit="saveReminder(event)"><label class="checkLabel"><input type="checkbox" name="enabled" '+(r.enabled?'checked':'')+
    '> تفعيل التذكير اليومي</label>'+field('time','الوقت التقريبي',time,'time','required')+
    '<p class="muted">يمكن إيقافه في أي وقت. قد يؤخر Android التذكير حسب إعدادات البطارية.</p><button>حفظ التذكير</button></form>');
}
function saveReminder(e){
  e.preventDefault();const f=new FormData(e.target),[h,m]=String(f.get('time')).split(':').map(Number);
  Native.setReminder(f.get('enabled')==='on',h,m);
}
function onReminderResult(ok){
  closeSheet();render();notice(ok?'تم تحديث التذكير':'لم يُسمح بالإشعارات. يمكنك تفعيلها من إعدادات Android.');
}

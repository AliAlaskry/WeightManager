// The only place that talks to the Android bridge.
const Device=(()=>{
  const bridge=()=>window.Native;
  const call=(name,...args)=>bridge()?.[name]?bridge()[name](...args):undefined;
  const json=(text,fallback)=>{try{return JSON.parse(text)??fallback}catch{return fallback}};
  return {
    /** Throws when storage exists but cannot be read, so callers never mistake it for a new user. */
    read:()=>call('read')||'',
    /** Save, and drop the widget entries up to the given id in the same transaction. */
    write:(text,includedEntry=0)=>{try{return call('write',text,includedEntry)!==false}catch{return false}},
    widgetEntries:()=>{try{return json(call('widgetEntries'),[])}catch{return []}},
    keepBackup:slot=>{try{return call('keepBackup',slot)!==false}catch{return false}},
    backups:()=>json(call('backups'),[]),
    readBackup:slot=>call('readBackup',slot)||'',
    exportJson:text=>call('exportJson',text),
    importJson:()=>call('importJson'),
    pinWidget:()=>!!call('pinWidget'),
    reminder:()=>json(call('reminderSettings'),{enabled:false,hour:19,minute:0}),
    setReminder:(on,hour,minute)=>call('setReminder',on,hour,minute),
    /** Close the quick-entry window, optionally with a short system message. */
    finish:message=>call('finish',message||'')
  };
})();

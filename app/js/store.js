/* ObuzGym Offline - store.js
   Il database vive sul telefono: SQLite in memoria (sql.js) salvato in IndexedDB dopo ogni modifica.
   Qui ci sono anche il backup completo, il ripristino e il salvataggio/condivisione dei file. */
"use strict";
const Store=(function(){
 const IDB_NAME="obuzgym",IDB_STORE="files",KEY="db",KEY_SAFE="db_prima_del_ripristino";
 let SQL=null,db=null,chain=Promise.resolve(),useLS=false,lastSaveError=null;
 function b64ToBytes(s){const bin=atob(s),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a}
 function bytesToB64(a){let s="";for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)}
 // ---------------- IndexedDB (con riserva su localStorage se il browser non lo consente)
 function idb(){return new Promise((res,rej)=>{let r;try{r=indexedDB.open(IDB_NAME,1)}catch(e){return rej(e)}
  r.onupgradeneeded=()=>r.result.createObjectStore(IDB_STORE);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error||new Error("IndexedDB non disponibile"))})}
 async function get(key){if(useLS){const v=localStorage.getItem("obuz_"+key);return v?b64ToBytes(v):null}
  const d=await idb();return new Promise((res,rej)=>{const t=d.transaction(IDB_STORE,"readonly").objectStore(IDB_STORE).get(key);t.onsuccess=()=>{d.close();res(t.result?new Uint8Array(t.result):null)};t.onerror=()=>{d.close();rej(t.error)}})}
 async function put(key,bytes){if(useLS){localStorage.setItem("obuz_"+key,bytesToB64(bytes));return}
  const d=await idb();return new Promise((res,rej)=>{const tx=d.transaction(IDB_STORE,"readwrite");tx.objectStore(IDB_STORE).put(bytes,key);
   tx.oncomplete=()=>{d.close();res()};tx.onerror=tx.onabort=()=>{d.close();rej(tx.error||new Error("Scrittura non riuscita"))}})}
 // ---------------- avvio
 async function open(){
  SQL=await initSqlJs({wasmBinary:b64ToBytes(OBUZ_SQL_WASM).buffer});
  try{await idb().then(d=>d.close())}catch(e){useLS=true}
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}
  const saved=await get(KEY);
  db=saved?new SQL.Database(saved):new SQL.Database();
  Engine.init(db);
  if(!saved)await persist();
  return db}
 function persist(){const p=chain.then(async()=>{const bytes=db.export();Engine.attach(db);await put(KEY,bytes);lastSaveError=null});
  chain=p.catch(e=>{lastSaveError=e});return p}
 // ---------------- chiamate al motore locale (sostituisce il server della 3.1)
 async function call(method,url,body){let out;
  try{out=Engine.call(method,url,body)}
  catch(e){if(e instanceof Engine.ApiError)throw new Error(e.message);console.error(e);throw new Error("Errore interno: "+(e&&e.message||e))}
  if(out.write){try{await persist()}catch(e){console.error(e);throw new Error("ATTENZIONE: modifica non salvata in memoria sul telefono ("+(e&&e.message||e)+")")}}
  return out.result===undefined?null:JSON.parse(JSON.stringify(out.result))}
 // ---------------- file: salva o condividi (WhatsApp, AirDrop, Drive...)
 async function shareFile(bytes,name,type,title){const file=new File([bytes],name,{type});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title});return "shared"}}
  catch(e){if(e&&e.name==="AbortError")return "aborted"}
  const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);return "downloaded"}
 function pickFile(){return new Promise(res=>{const i=document.createElement("input");i.type="file";i.style.display="none";
  i.onchange=()=>{const f=i.files&&i.files[0];i.remove();res(f||null)};document.body.appendChild(i);i.click()})}
 const readBytes=f=>f.arrayBuffer().then(b=>new Uint8Array(b));
 const readText=f=>f.text();
 // ---------------- backup completo e ripristino
 const safeName=s=>String(s||"").normalize("NFKD").replace(/[^\w-]+/g,"_").replace(/^_+|_+$/g,"")||"ObuzGym";
 async function backup(){Engine.markBackup();await persist();const me=Engine.call("GET","/api/me").result;
  const bytes=db.export();Engine.attach(db);
  return shareFile(bytes,`ObuzGym_backup_${safeName(me&&me.name)}_${new Date().toISOString().slice(0,10)}.obuzgym`,"application/octet-stream","Backup ObuzGym")}
 function inspect(bytes){// apre un backup SENZA toccare i dati attuali e ne riassume il contenuto
  const head=new TextDecoder().decode(bytes.subarray(0,15));if(head!=="SQLite format 3")throw new Error("Il file non è un backup di ObuzGym");
  let t;try{t=new SQL.Database(bytes)}catch(e){throw new Error("Il file di backup è danneggiato")}
  const err=Engine.validate(t);if(err){t.close();throw new Error(err)}
  const v=s=>{const r=t.exec(s);return r.length?r[0].values[0][0]:null};
  const info={name:v("SELECT name FROM users WHERE id=1"),sessions:v("SELECT COUNT(*) FROM sessions WHERE status='done'"),plans:v("SELECT COUNT(*) FROM plans WHERE superseded_by IS NULL"),
   sets:v("SELECT COUNT(*) FROM set_logs"),last:v("SELECT MAX(date) FROM sessions WHERE status='done'"),backup:v("SELECT value FROM meta WHERE key='last_backup'"),
   from:v("SELECT value FROM meta WHERE key='created_from'")};t.close();return info}
 async function restore(bytes){inspect(bytes);
  try{await put(KEY_SAFE,db.export());Engine.attach(db)}catch(e){}       // copia di sicurezza dei dati sostituiti
  const nd=new SQL.Database(bytes);Engine.init(nd);const old=db;db=nd;Engine.attach(db);Engine.markBackup();try{old.close()}catch(e){}
  await persist()}
 return {open,call,persist,backup,inspect,restore,shareFile,pickFile,readBytes,readText,safeName,get lastSaveError(){return lastSaveError},get usingLocalStorage(){return useLS}};
})();

/* ObuzGym Offline - engine.js
   Il "server" della 3.1 trasformato in un motore locale: stessa logica dei moduli Python
   (schede, versioni, esercizi, allenamenti, storico, progressi, record, recap, profilo),
   stesse risposte, ma tutto gira sul telefono con un database SQLite locale.
   Nessuna rete, nessun account. Un solo utente: id 1. */
"use strict";
(function(root){
const VERSION="4.0";
const UID=1;
const MUSCLES=["Petto","Dorsali","Trapezio","Spalle","Bicipiti","Tricipiti","Avambracci","Collo","Addome","Lombari","Glutei","Quadricipiti","Femorali","Polpacci"];
const FUND=["Panca piana","Squat","Curl bicipiti barra","Stacco","Trazioni"];
const EQUIPMENT=["Bilanciere","Manubri","Macchina","Cavi","Corpo libero","Kettlebell","Elastici","Altro"];

// ============================================================ core
class ApiError extends Error{constructor(status,msg){super(msg);this.status=status}}
const pad=n=>String(n).padStart(2,"0");
function now(){const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`}
function today(){return now().slice(0,10)}
const falsy=v=>v===null||v===undefined||v===false||v===0||v===""||(Array.isArray(v)&&!v.length);
function norm(s){return (falsy(s)?"":String(s)).split(/\s+/).filter(Boolean).join(" ")}
const NUM_RX=/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
function num(v,kind="float",lo=null,hi=null,none=true,label="Valore"){
 if(v===null||v===undefined||(typeof v==="string"&&v.trim()==="")){if(none)return null;throw new ApiError(400,label+" mancante")}
 if(typeof v==="boolean"||!(typeof v==="number"||typeof v==="string"))throw new ApiError(400,label+" non valido");
 let n;
 if(typeof v==="number")n=v;
 else{const s=v.trim().replace(/,/g,".");if(/^[+-]?(inf|infinity|nan)$/i.test(s))n=NaN;else if(!NUM_RX.test(s))throw new ApiError(400,label+" non valido: inserisci un numero");else n=Number(s)}
 if(!isFinite(n))throw new ApiError(400,label+" non valido: inserisci un numero");
 if(kind==="int"){if(!Number.isInteger(n))throw new ApiError(400,label+" deve essere un numero intero")}
 if((lo!==null&&n<lo)||(hi!==null&&n>hi)){
  if(lo!==null&&hi!==null)throw new ApiError(400,`${label} fuori dai limiti: ammesso da ${fnum(lo)} a ${fnum(hi)}`);
  throw new ApiError(400,`${label} fuori dai limiti: ${lo!==null?"minimo":"massimo"} ${fnum(lo!==null?lo:hi)}`)}
 return n}
function pyG(x){let s=x.toPrecision(6);if(/e/.test(s)){const m=s.match(/^(-?[\d.]+)e([+-])(\d+)$/);let a=m[1];if(a.includes("."))a=a.replace(/0+$/,"").replace(/\.$/,"");return a+"e"+m[2]+m[3].padStart(2,"0")}
 if(s.includes("."))s=s.replace(/0+$/,"").replace(/\.$/,"");return s}
function fnum(x){if(x===null||x===undefined)return "";x=Number(x);return Number.isInteger(x)?String(x):pyG(x).replace(".",",")}
// arrotondamento identico a round() di Python: valore decimale esatto, meta' al numero pari
function pround(x,nd=0){if(!Number.isFinite(x))return x;const neg=x<0,s=Math.abs(x).toFixed(Math.min(100,nd+40)),[ip,fp]=s.split(".");
 const keep=ip+fp.slice(0,nd),rest=fp.slice(nd);let k=BigInt(keep);const half="5".padEnd(rest.length,"0");
 if(rest>half||(rest===half&&k%2n===1n))k+=1n;let t=k.toString().padStart(nd+1,"0");if(nd)t=t.slice(0,t.length-nd)+"."+t.slice(t.length-nd);const r=Number(t);return neg?-r:r}
function aggIntent(values){const v=new Set([...values].map(x=>x||"same"));if(v.has("up")&&!v.has("down"))return "up";if(v.has("down")&&!v.has("up"))return "down";return "same"}
const lc=s=>String(s).toLowerCase();
const cmpStr=(a,b)=>a<b?-1:a>b?1:0;
function sortBy(arr,key){return arr.map((v,i)=>[key(v),i,v]).sort((A,B)=>{const a=A[0],b=B[0];for(let k=0;k<a.length;k++){if(a[k]<b[k])return -1;if(a[k]>b[k])return 1}return A[1]-B[1]}).map(x=>x[2])}
function stable(o){if(Array.isArray(o))return "["+o.map(stable).join(",")+"]";if(o&&typeof o==="object")return "{"+Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+stable(o[k])).join(",")+"}";return JSON.stringify(o===undefined?null:o)}
const maxOf=(a,d)=>a.length?a.reduce((m,x)=>x>m?x:m):d;

// ============================================================ database
let DB=null;
function bindv(a){return (a||[]).map(v=>v===undefined?null:v===true?1:v===false?0:v)}
const C={
 all(sql,a){const st=DB.prepare(sql);try{st.bind(bindv(a));const out=[];while(st.step())out.push(st.getAsObject());return out}finally{st.free()}},
 one(sql,a){return C.all(sql,a)[0]||null},
 val(sql,a){const r=C.one(sql,a);return r?r[Object.keys(r)[0]]:null},
 run(sql,a){DB.run(sql,bindv(a));const rowcount=DB.getRowsModified();const lastrowid=DB.exec("SELECT last_insert_rowid()")[0].values[0][0];return {lastrowid,rowcount}},
};
const qm=n=>Array(n).fill("?").join(",");
function newTag(){const ch="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";for(;;){let t="OBG-";for(let i=0;i<6;i++)t+=ch[rnd(ch.length)];if(!C.one("SELECT 1 FROM plans WHERE unique_tag=?",[t]))return t}}
function rnd(n){if(root.crypto&&root.crypto.getRandomValues){const a=new Uint32Array(1);root.crypto.getRandomValues(a);return a[0]%n}return Math.floor(Math.random()*n)}

// ============================================================ identity (F4)
function nameKey(s){s=(falsy(s)?"":String(s)).normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();return s.replace(/[^0-9a-z]+/g," ").split(" ").filter(Boolean).join(" ")}
const MAX_DEPTH=20;
function rootMap(ids){ids=[...new Set([...ids].filter(i=>i!==null&&i!==undefined))];const out=new Map(ids.map(i=>[i,i]));if(!ids.length)return out;
 const parent=new Map();let todo=new Set(ids);
 for(let d=0;d<MAX_DEPTH;d++){const t=[...todo].filter(i=>!parent.has(i));if(!t.length)break;const nxt=new Set();
  for(let k=0;k<t.length;k+=500){const ch=t.slice(k,k+500);for(const r of C.all(`SELECT id, canonical_id FROM exercises WHERE id IN (${qm(ch.length)})`,ch)){parent.set(r.id,r.canonical_id);if(r.canonical_id!==null)nxt.add(r.canonical_id)}}
  todo=nxt}
 for(const i of ids){let cur=i;const seen=new Set();while(parent.get(cur)!==null&&parent.get(cur)!==undefined&&!seen.has(cur)&&seen.size<MAX_DEPTH){seen.add(cur);cur=parent.get(cur)}out.set(i,cur)}
 return out}
const rootOf=id=>rootMap([id]).get(id);
function groupIds(exid){if(exid===null||exid===undefined)return [];const r=rootOf(exid);const row=C.one("SELECT user_id FROM exercises WHERE id=?",[r]);if(!row)return [exid];
 const ids=C.all("SELECT id FROM exercises WHERE user_id=?",[row.user_id]).map(x=>x.id);const rm=rootMap(ids);return ids.filter(i=>rm.get(i)===r).sort((a,b)=>a-b)}

// ============================================================ muscles (3.1 D)
const _P=[
 [["panca piana","bench press","panca piana bilanciere","panca bilanciere","flat bench press","distensioni su panca piana"],[["Petto",70],["Tricipiti",20],["Spalle",10]]],
 [["panca inclinata","incline bench press","panca inclinata bilanciere","panca inclinata manubri"],[["Petto",60],["Spalle",25],["Tricipiti",15]]],
 [["panca declinata","decline bench press"],[["Petto",75],["Tricipiti",25]]],
 [["distensioni con manubri","distensioni manubri","panca piana manubri","dumbbell press"],[["Petto",70],["Tricipiti",15],["Spalle",15]]],
 [["croci","croci manubri","croci cavi","croci ai cavi","croci cavo","croci cavo alto","croci cavo basso","chest fly","pectoral machine","pec deck"],[["Petto",90],["Spalle",10]]],
 [["piegamenti","push up","push ups","pushup","flessioni"],[["Petto",65],["Tricipiti",25],["Spalle",10]]],
 [["dip","dips","parallele","dip alle parallele"],[["Tricipiti",50],["Petto",40],["Spalle",10]]],
 [["trazioni","pull up","pullup","pull ups","trazioni alla sbarra","trazioni prone"],[["Dorsali",80],["Bicipiti",20]]],
 [["lat machine","lat pulldown","lat machine avanti"],[["Dorsali",75],["Bicipiti",25]]],
 [["rematore bilanciere","barbell row","bent over row","rematore con bilanciere"],[["Dorsali",65],["Trapezio",20],["Bicipiti",15]]],
 [["rematore manubrio","rematore con manubrio","rematore manubri","dumbbell row"],[["Dorsali",70],["Bicipiti",15],["Trapezio",15]]],
 [["pulley","pulley basso","seated row","rematore ai cavi"],[["Dorsali",65],["Trapezio",20],["Bicipiti",15]]],
 [["pullover","pull over"],[["Dorsali",60],["Petto",40]]],
 [["hyperextension","hyperextensions","iperestensioni"],[["Lombari",60],["Glutei",25],["Femorali",15]]],
 [["military press","lento avanti","overhead press","shoulder press bilanciere","lento avanti bilanciere","shoulder press","lento avanti manubri"],[["Spalle",70],["Tricipiti",20],["Trapezio",10]]],
 [["alzate laterali","lateral raise","alzate laterali manubri","lateral raises"],[["Spalle",90],["Trapezio",10]]],
 [["alzate posteriori","face pull","reverse fly","alzate a 90"],[["Spalle",70],["Trapezio",30]]],
 [["scrollate","shrug","shrugs"],[["Trapezio",90],["Avambracci",10]]],
 [["curl bilanciere","curl bicipiti barra","barbell curl","curl con bilanciere","curl barra"],[["Bicipiti",85],["Avambracci",15]]],
 [["curl manubri","curl con manubri","dumbbell curl"],[["Bicipiti",85],["Avambracci",15]]],
 [["curl a martello","hammer curl","curl martello"],[["Bicipiti",60],["Avambracci",40]]],
 [["french press","skull crusher","skull crushers"],[["Tricipiti",100]]],
 [["pushdown","push down","pushdown corda","tricipiti ai cavi","pushdown ai cavi"],[["Tricipiti",100]]],
 [["squat","back squat","squat bilanciere","barbell squat"],[["Quadricipiti",60],["Glutei",30],["Lombari",10]]],
 [["front squat"],[["Quadricipiti",75],["Glutei",15],["Addome",10]]],
 [["leg press","pressa","pressa 45"],[["Quadricipiti",70],["Glutei",30]]],
 [["affondi","lunges","affondi manubri","affondi bulgari","bulgarian split squat"],[["Quadricipiti",55],["Glutei",45]]],
 [["leg extension","leg extensions"],[["Quadricipiti",100]]],
 [["stacco","stacco da terra","deadlift","stacco classico"],[["Glutei",35],["Femorali",35],["Lombari",30]]],
 [["stacco rumeno","romanian deadlift","rdl"],[["Femorali",60],["Glutei",30],["Lombari",10]]],
 [["leg curl","leg curl sdraiato","leg curl seduto"],[["Femorali",100]]],
 [["hip thrust","ponte glutei bilanciere"],[["Glutei",80],["Femorali",20]]],
 [["calf","calf raise","calf in piedi","calf seduto","polpacci in piedi","standing calf raise"],[["Polpacci",100]]],
 [["crunch","crunch a terra"],[["Addome",100]]],
 [["plank"],[["Addome",80],["Lombari",20]]]];
const DEFAULTS=new Map();for(const [keys,v] of _P)for(const k of keys)DEFAULTS.set(k,v);
const M={
 proposal(name,muscle){const p=DEFAULTS.get(nameKey(name));if(!p)return null;if(muscle&&p[0][0]!==muscle)return null;return p.length>1?p.map(x=>[x[0],x[1]]):null},
 cleanSplit(split,muscle){if(split===null||split===undefined||split===""||(Array.isArray(split)&&!split.length))return null;
  if(typeof split==="string"){try{split=JSON.parse(split)}catch(e){throw new ApiError(400,"Ripartizione muscolare non valida")}}
  if(!Array.isArray(split)||!(split.length>=1&&split.length<=3))throw new ApiError(400,"Da 1 a 3 muscoli per esercizio");
  const out=[],seen=new Set();
  for(const row of split){if(!Array.isArray(row)||row.length!==2)throw new ApiError(400,"Ripartizione muscolare non valida");
   const [m,v]=row;if(!MUSCLES.includes(m))throw new ApiError(400,"Muscolo non valido: "+m);if(seen.has(m))throw new ApiError(400,"Lo stesso muscolo compare due volte");
   if(typeof v!=="number"||!Number.isInteger(v)||!(v>=1&&v<=100))throw new ApiError(400,"Percentuale non valida per "+m);seen.add(m);out.push([m,v])}
  if(out[0][0]!==muscle)throw new ApiError(400,`Il primo muscolo della ripartizione deve essere il muscolo principale (${muscle})`);
  if(out.reduce((a,x)=>a+x[1],0)!==100)throw new ApiError(400,"Le percentuali dei muscoli devono fare 100%");
  return out.length>1?out:null},
 parse(raw,muscle){if(raw){try{const s=JSON.parse(raw);if(s&&s.length&&s[0][0]===muscle&&s.reduce((a,x)=>a+x[1],0)===100)return s.map(x=>[x[0],Math.trunc(x[1])])}catch(e){}}return [[muscle,100]]},
 shares(row){const o={};for(const [m,v] of M.parse(row.muscles,row.muscle))o[m]=v/100;return o},
 toJson(split){return split&&split.length?JSON.stringify(split):null},
};

// ============================================================ history
function volume(x){if(!x.done)return 0;const b=x.bw_kg||0;let v=((x.kg||0)+b)*(x.reps||0);for(const d of (x.drops||[]))v+=((d.kg||0)+b)*(d.reps||0);return v}
function loadLogs(where,args){
 const rows=C.all("SELECT l.*, s.date, s.user_id, s.plan_id, s.day_idx FROM set_logs l JOIN sessions s ON s.id=l.session_id WHERE "+where+" ORDER BY s.date, s.id, l.set_no, l.id",args);
 if(rows.length){const ids=rows.map(r=>r.id),drops=new Map();
  for(let i=0;i<ids.length;i+=500){const ch=ids.slice(i,i+500);for(const d of C.all(`SELECT * FROM drop_logs WHERE set_log_id IN (${qm(ch.length)}) ORDER BY drop_no`,ch)){if(!drops.has(d.set_log_id))drops.set(d.set_log_id,[]);drops.get(d.set_log_id).push({kg:d.kg,reps:d.reps})}}
  const roots=rootMap(rows.map(r=>r.exercise_id));
  for(const r of rows){r.drops=drops.get(r.id)||[];r.orig_exercise_id=r.exercise_id;r.exercise_id=roots.has(r.exercise_id)?roots.get(r.exercise_id):r.exercise_id}}
 return rows}

// ============================================================ exercises (F4, 3.1 D-H)
const SYNONYMS=[["panca piana","bench press","panca piana bilanciere","panca bilanciere","distensioni su panca piana","flat bench press"],["panca inclinata","incline bench press","panca inclinata bilanciere"],
 ["squat","back squat","squat bilanciere","barbell squat"],["stacco","stacco da terra","deadlift","stacco classico"],["stacco rumeno","romanian deadlift","rdl"],
 ["trazioni","pull up","pullup","pull ups","trazioni alla sbarra","trazioni prone"],["lat machine","lat pulldown","lat machine avanti"],["rematore bilanciere","barbell row","bent over row","rematore con bilanciere"],
 ["military press","lento avanti","overhead press","shoulder press bilanciere","lento avanti bilanciere"],["curl bilanciere","curl bicipiti barra","barbell curl","curl con bilanciere","curl barra"],
 ["dip","dips","parallele","dip alle parallele"],["alzate laterali","lateral raise","alzate laterali manubri","lateral raises"],["leg press","pressa","pressa 45"],["affondi","lunges","affondi manubri"],
 ["hip thrust","ponte glutei bilanciere"],["french press","skull crusher","skull crushers"],["pushdown","push down","pushdown corda","tricipiti ai cavi"],["calf raise","calf in piedi","polpacci in piedi","standing calf raise"]];
const _SYN=new Map();SYNONYMS.forEach((g,i)=>g.forEach(k=>_SYN.set(k,i)));
// difflib.SequenceMatcher(None,a,b).ratio() (stringhe brevi: nessun elemento "popolare")
function seqRatio(a,b){const b2j=new Map();for(let j=0;j<b.length;j++){if(!b2j.has(b[j]))b2j.set(b[j],[]);b2j.get(b[j]).push(j)}
 function flm(alo,ahi,blo,bhi){let bi=alo,bj=blo,bs=0,j2len=new Map();
  for(let i=alo;i<ahi;i++){const nj=new Map();for(const j of (b2j.get(a[i])||[])){if(j<blo)continue;if(j>=bhi)break;const k=(j2len.get(j-1)||0)+1;nj.set(j,k);if(k>bs){bi=i-k+1;bj=j-k+1;bs=k}}j2len=nj}
  while(bi>alo&&bj>blo&&a[bi-1]===b[bj-1]){bi--;bj--;bs++}
  while(bi+bs<ahi&&bj+bs<bhi&&a[bi+bs]===b[bj+bs])bs++;
  return [bi,bj,bs]}
 const q=[[0,a.length,0,b.length]];let m=0;
 while(q.length){const [alo,ahi,blo,bhi]=q.pop();const [i,j,k]=flm(alo,ahi,blo,bhi);if(k){m+=k;if(alo<i&&blo<j)q.push([alo,i,blo,j]);if(i+k<ahi&&j+k<bhi)q.push([i+k,ahi,j+k,bhi])}}
 const t=a.length+b.length;return t?2*m/t:1}
function exLog(exid,target,action,details){C.run("INSERT INTO exercise_links(user_id,exercise_id,target_id,action,details,created_at) VALUES(?,?,?,?,?,?)",[UID,exid,target,action,details&&Object.keys(details).length?JSON.stringify(details):null,now()])}
function getOrCreateEx(name,muscle,fund,split=null,adopt=false){name=norm(name);const key=nameKey(name);
 const r=C.one("SELECT id, muscle, muscles, deleted_at FROM exercises WHERE user_id=? AND (name_lc=? OR name_key=?) ORDER BY (name_lc=?) DESC, (deleted_at IS NULL) DESC, (canonical_id IS NULL) DESC, id LIMIT 1",[UID,lc(name),key,lc(name)]);
 if(r){if(r.deleted_at){C.run("UPDATE exercises SET deleted_at=NULL WHERE id=?",[r.id]);exLog(r.id,null,"restore",{motivo:"usato in una scheda"})}
  if(adopt)return r.id;let raw;
  if(split!==null&&split!==undefined)raw=M.toJson(split);else if(r.muscles&&M.parse(r.muscles,muscle)[0][0]===muscle&&r.muscle===muscle)raw=r.muscles;else raw=null;
  C.run("UPDATE exercises SET muscle=?, fundamental=?, muscles=? WHERE id=?",[muscle,fund,raw,r.id]);return r.id}
 if(split===null||split===undefined)split=M.proposal(name,muscle);
 return C.run("INSERT INTO exercises(user_id,name,name_lc,muscle,fundamental,name_key,muscles) VALUES(?,?,?,?,?,?,?)",[UID,name,lc(name),muscle,fund,key,M.toJson(split)]).lastrowid}
function ownEx(exid){const r=C.one("SELECT * FROM exercises WHERE id=? AND user_id=?",[Math.trunc(Number(exid)),UID]);if(!r)throw new ApiError(404,"Esercizio non trovato");return r}
const _key=e=>e.name_key||nameKey(e.name);
function similarity(a,b){const ka=_key(a),kb=_key(b);if(ka===kb)return ["Stesso nome scritto in modo diverso",3];
 if(_SYN.has(ka)&&_SYN.get(ka)===_SYN.get(kb))return ["Sinonimo conosciuto",2];
 const ta=new Set(ka.split(" ").filter(Boolean)),tb=new Set(kb.split(" ").filter(Boolean)),same=a.muscle===b.muscle;
 if(same&&seqRatio(ka,kb)>=0.85)return ["Nome molto simile",1];
 const inter=[...ta].filter(x=>tb.has(x)).length;const sub=(x,y)=>[...x].every(z=>y.has(z));
 if(same&&inter>=2&&(sub(ta,tb)||sub(tb,ta)))return ["Un nome contiene l'altro",1];return null}
function suggestions(limit=12){const exs=C.all("SELECT * FROM exercises WHERE user_id=? AND deleted_at IS NULL",[UID]);const roots=rootMap(exs.map(e=>e.id));
 const pr=exs.filter(e=>roots.get(e.id)===e.id);const ign=new Set(C.all("SELECT a_id, b_id FROM exercise_pair_ignored WHERE user_id=?",[UID]).map(r=>r.a_id+":"+r.b_id));let out=[];
 for(let i=0;i<pr.length;i++)for(const b of pr.slice(i+1)){const a=pr[i];if(ign.has(Math.min(a.id,b.id)+":"+Math.max(a.id,b.id)))continue;const s=similarity(a,b);
  if(s)out.push({a:{id:a.id,name:a.name,muscle:a.muscle,fundamental:a.fundamental},b:{id:b.id,name:b.name,muscle:b.muscle,fundamental:b.fundamental},reason:s[0],strength:s[1]})}
 out=sortBy(out,x=>[-x.strength,lc(x.a.name)]);return out.slice(0,limit)}
function exSimilarRows(name,muscle){name=norm(name);if(name.length<3)return [];const probe={name,name_key:nameKey(name),muscle};
 const exs=C.all("SELECT * FROM exercises WHERE user_id=?",[UID]);const roots=rootMap(exs.map(e=>e.id));let out=[];
 for(const e of exs)if(e.deleted_at&&_key(e)===probe.name_key)return [{id:e.id,name:e.name,muscle:e.muscle,fundamental:e.fundamental,reason:"Esercizio eliminato con questo nome",strength:4,is_alias:false,deleted:true}];
 for(const e of exs){if(e.deleted_at)continue;if(e.name_lc===lc(name))return [];
  let s=probe.muscle?similarity(probe,e):null;
  if(!s&&_key(e)===probe.name_key)s=["Stesso nome scritto in modo diverso",3];
  if(!s&&_SYN.has(probe.name_key)&&_SYN.get(probe.name_key)===_SYN.get(_key(e)))s=["Sinonimo conosciuto",2];
  if(s)out.push({id:e.id,name:e.name,muscle:e.muscle,fundamental:e.fundamental,reason:s[0],strength:s[1],is_alias:roots.get(e.id)!==e.id})}
 out=sortBy(out,x=>[-x.strength,lc(x.name)]);return out.slice(0,3)}

const R=[];   // tabella delle API locali
function route(method,pattern,fn,write=false){R.push({method,rx:new RegExp("^"+pattern+"$"),fn,write})}

route("GET","/api/exercises",()=>C.all("SELECT id,name,muscle,fundamental,canonical_id,equipment,muscles FROM exercises WHERE user_id=? AND deleted_at IS NULL ORDER BY name_lc",[UID]).map(r=>{const d={id:r.id,name:r.name,muscle:r.muscle,fundamental:r.fundamental,canonical_id:r.canonical_id,equipment:r.equipment};d.split=M.parse(r.muscles,r.muscle);return d}));
route("GET","/api/exercises/catalog",()=>{
 const allx=C.all("SELECT * FROM exercises WHERE user_id=? ORDER BY name_lc",[UID]);const exs=allx.filter(e=>!e.deleted_at),deleted=allx.filter(e=>e.deleted_at);
 const roots=rootMap(allx.map(e=>e.id));const stats=new Map();const st=k=>{if(!stats.has(k))stats.set(k,{sets:0,sessions:new Set(),last:null,best:null});return stats.get(k)};
 for(const x of loadLogs("s.user_id=? AND s.status='done'",[UID]))for(const key of ["o:"+x.orig_exercise_id,"g:"+x.exercise_id]){const s=st(key);s.sessions.add(x.session_id);s.last=maxOf([s.last||"",x.date]);
  if(x.done){s.sets++;const load=(x.kg||0)+(x.bw_kg||0);s.best=s.best===null?load:Math.max(s.best,load)}}
 const pack=k=>{const s=st(k);return {sets:s.sets,sessions:s.sessions.size,last:s.last,best:s.best}};
 const byRoot=new Map();for(const e of exs)if(roots.get(e.id)!==e.id){const r=roots.get(e.id);if(!byRoot.has(r))byRoot.set(r,[]);byRoot.get(r).push(e)}
 const out=[];for(const e of exs){if(roots.get(e.id)!==e.id)continue;
  out.push({id:e.id,name:e.name,muscle:e.muscle,fundamental:e.fundamental,split:M.parse(e.muscles,e.muscle),equipment:e.equipment,own:pack("o:"+e.id),group:pack("g:"+e.id),
   aliases:(byRoot.get(e.id)||[]).filter(a=>!a.deleted_at).map(a=>({id:a.id,name:a.name,muscle:a.muscle,fundamental:a.fundamental,linked_at:a.linked_at,direct:a.canonical_id===e.id,stats:pack("o:"+a.id)}))})}
 const gone=deleted.map(e=>({id:e.id,name:e.name,muscle:e.muscle,deleted_at:e.deleted_at,stats:pack("o:"+e.id)}));
 return {exercises:out,deleted:gone,suggestions:suggestions(),muscles:MUSCLES,fundamentals:FUND,equipment:EQUIPMENT}});
route("GET","/api/exercises/(\\d+)/history",(ctx,exid)=>{
 const e=ownEx(exid),rt=ownEx(rootOf(e.id)),grp=groupIds(rt.id);
 const names=new Map(C.all("SELECT id, name FROM exercises WHERE user_id=?",[UID]).map(r=>[r.id,r.name])),plans=new Map(C.all("SELECT id, name FROM plans WHERE owner_id=?",[UID]).map(r=>[r.id,r.name]));
 const rows=loadLogs(`s.user_id=? AND s.status='done' AND l.exercise_id IN (${qm(grp.length)})`,[UID,...grp]);
 const sess=new Map();for(const x of rows){const k=x.date+"\u0000"+x.session_id+"\u0000"+x.orig_exercise_id;if(!sess.has(k))sess.set(k,{date:x.date,sid:x.session_id,orig:x.orig_exercise_id,sets:[]});sess.get(k).sets.push(x)}
 // ordinamento come Python: chiave (data, sessione) decrescente, a parita' l'ordine di inserimento rovesciato
 const ents=[...sess.values()].map((v,i)=>[v,i]).sort((A,B)=>{const a=A[0],b=B[0];if(a.date!==b.date)return a.date<b.date?1:-1;if(a.sid!==b.sid)return b.sid-a.sid;return A[1]-B[1]}).map(x=>x[0]).slice(0,200);
 const out=ents.map(({date,sid,orig,sets})=>{const bw=sets.some(x=>x.bw_kg!==null);const parts=[];
  for(const x of sets){if(!x.done){parts.push("✕");continue}let t=(bw?(x.kg?"+"+fnum(x.kg):"CL"):fnum(x.kg))+"×"+String(x.reps||0);for(const d of x.drops)t+="↘"+fnum(d.kg)+"×"+String(d.reps||0);parts.push(t)}
  const bests=sets.filter(x=>x.done).map(x=>(x.kg||0)+(x.bw_kg||0));
  return {date,session_id:sid,exercise_id:orig,name:names.get(orig)||"?",plan:plans.get(sets[0].plan_id)||"",text:parts.join(" "),best:maxOf(bests.length?bests:[0]),done:sets.filter(x=>x.done).length,skipped:sets.filter(x=>!x.done).length}});
 return {root:{id:rt.id,name:rt.name,muscle:rt.muscle,fundamental:rt.fundamental,equipment:rt.equipment},members:grp.map(i=>({id:i,name:names.get(i)||"?"})),history:out}});
route("PUT","/api/exercises/(\\d+)",(ctx,exid)=>{const b=ctx.b,e=ownEx(exid);
 const muscle="muscle" in b?b.muscle:e.muscle;const fund=("fundamental" in b?b.fundamental:e.fundamental)||null;const eq=norm(("equipment" in b?b.equipment:e.equipment)||"")||null;
 if(!MUSCLES.includes(muscle))throw new ApiError(400,"Muscolo non valido");if(fund!==null&&!FUND.includes(fund))throw new ApiError(400,"Fondamentale non valido");if(eq!==null&&!EQUIPMENT.includes(eq))throw new ApiError(400,"Attrezzatura non valida");
 let raw;if("split" in b)raw=M.toJson(M.cleanSplit(b.split,muscle));else if(muscle===e.muscle)raw=e.muscles;else raw=null;
 C.run("UPDATE exercises SET muscle=?, fundamental=?, equipment=?, muscles=? WHERE id=?",[muscle,fund,eq,raw,e.id]);return {ok:true,split:M.parse(raw,muscle)}},true);
route("POST","/api/exercises/(\\d+)/delete",(ctx,exid)=>{const e=ownEx(exid);if(e.deleted_at)throw new ApiError(400,"Esercizio gia' eliminato");
 const members=groupIds(e.id).filter(i=>i!==e.id);
 const alive=members.length&&rootOf(e.id)===e.id?C.all(`SELECT id FROM exercises WHERE id IN (${qm(members.length)}) AND deleted_at IS NULL`,members).map(r=>r.id):[];
 const choice=ctx.b.aliases;
 if(alive.length&&!["delete","split"].includes(choice)){const names=C.all(`SELECT name FROM exercises WHERE id IN (${qm(alive.length)})`,alive).map(r=>r.name);throw new ApiError(409,`Ha esercizi collegati: ${names.join(", ")}. Scegli se eliminare anche quelli o separarli.`)}
 const ts=now(),gone=[e.id];
 if(alive.length&&choice==="delete")gone.push(...alive);
 else if(alive.length&&choice==="split")for(const i of alive){C.run("UPDATE exercises SET canonical_id=NULL, linked_at=NULL WHERE id=?",[i]);exLog(i,e.id,"split",{motivo:"principale eliminato"})}
 for(const i of gone){C.run("UPDATE exercises SET deleted_at=? WHERE id=?",[ts,i]);exLog(i,null,"delete")}
 return {ok:true,deleted:gone.length}},true);
route("POST","/api/exercises/(\\d+)/restore",(ctx,exid)=>{const e=ownEx(exid);if(!e.deleted_at)throw new ApiError(400,"L'esercizio non e' eliminato");
 const taken=C.one("SELECT name FROM exercises WHERE user_id=? AND id<>? AND deleted_at IS NULL AND name_key=?",[UID,e.id,e.name_key||nameKey(e.name)]);
 if(taken)throw new ApiError(409,`Esiste gia' un esercizio attivo con questo nome (${taken.name}): uniscili invece di ripristinare`);
 C.run("UPDATE exercises SET deleted_at=NULL WHERE id=?",[e.id]);exLog(e.id,null,"restore");return {ok:true}},true);
route("POST","/api/exercises/(\\d+)/merge",(ctx,exid)=>{const src=ownEx(exid);
 if(src.canonical_id!==null){const par=ownEx(src.canonical_id);throw new ApiError(400,`'${src.name}' e' gia' collegato a '${par.name}': prima separalo`)}
 const tgt=ownEx(ctx.b.target_id||0),rt=ownEx(rootOf(tgt.id));if(rt.id===src.id)throw new ApiError(400,"Sono gia' lo stesso esercizio");
 if(src.fundamental&&rt.fundamental&&src.fundamental!==rt.fundamental)throw new ApiError(400,`Fondamentali diversi (${src.fundamental} / ${rt.fundamental}): non possono essere lo stesso esercizio`);
 const details={};if(src.fundamental&&!rt.fundamental){C.run("UPDATE exercises SET fundamental=? WHERE id=?",[src.fundamental,rt.id]);details.fundamental_copied=src.fundamental}
 C.run("UPDATE exercises SET canonical_id=?, linked_at=? WHERE id=?",[rt.id,now(),src.id]);
 C.run("DELETE FROM exercise_pair_ignored WHERE user_id=? AND a_id=? AND b_id=?",[UID,Math.min(src.id,rt.id),Math.max(src.id,rt.id)]);
 exLog(src.id,rt.id,"merge",details);return {ok:true,root_id:rt.id,root_name:rt.name,group:groupIds(rt.id)}},true);
route("POST","/api/exercises/(\\d+)/split",(ctx,exid)=>{const e=ownEx(exid);if(e.canonical_id===null)throw new ApiError(400,`'${e.name}' non e' collegato a nessun esercizio`);
 const parent=ownEx(e.canonical_id),rt=ownEx(rootOf(parent.id));C.run("UPDATE exercises SET canonical_id=NULL, linked_at=NULL WHERE id=?",[e.id]);
 const last=C.one("SELECT details FROM exercise_links WHERE user_id=? AND exercise_id=? AND action='merge' ORDER BY id DESC LIMIT 1",[UID,e.id]);let restored=null;
 if(last&&last.details){const cp=JSON.parse(last.details).fundamental_copied;
  if(cp&&rt.fundamental===cp){const g=groupIds(rt.id);const others=C.all(`SELECT fundamental FROM exercises WHERE id IN (${qm(g.length)}) AND id<>?`,[...g,rt.id]);
   if(!others.some(r=>r.fundamental===cp)){C.run("UPDATE exercises SET fundamental=NULL WHERE id=?",[rt.id]);restored=cp}}}
 exLog(e.id,parent.id,"split",restored?{fundamental_removed_from_root:restored}:null);return {ok:true}},true);
route("POST","/api/exercises/suggestions/ignore",ctx=>{const a=ownEx(ctx.b.a||0),b=ownEx(ctx.b.b||0);if(a.id===b.id)throw new ApiError(400,"Stesso esercizio");
 C.run("INSERT OR IGNORE INTO exercise_pair_ignored(user_id,a_id,b_id,created_at) VALUES(?,?,?,?)",[UID,Math.min(a.id,b.id),Math.max(a.id,b.id),now()]);exLog(a.id,b.id,"ignore");return {ok:true}},true);
route("GET","/api/exercises/similar",ctx=>exSimilarRows(ctx.q.name,ctx.q.muscle));
route("GET","/api/muscles/proposal",ctx=>{const name=norm(ctx.q.name),muscle=ctx.q.muscle;
 const r=C.one("SELECT muscle, muscles FROM exercises WHERE user_id=? AND name_key=? AND deleted_at IS NULL ORDER BY id LIMIT 1",[UID,nameKey(name)]);
 if(r)return {split:M.parse(r.muscles,r.muscle),source:"esercizio"};const p=M.proposal(name);return {split:p||(MUSCLES.includes(muscle)?[[muscle,100]]:null),source:p?"proposta":null}});

// ============================================================ plans
function meName(){const u=C.one("SELECT name FROM users WHERE id=?",[UID]);return u?u.name:"?"}
function planRow(pid){const p=C.one("SELECT p.* FROM plans p WHERE p.id=? AND p.owner_id=?",[pid,UID]);if(!p)throw new ApiError(404,"Scheda non trovata");p.author=p.author||meName();return p}
const dayRows=pid=>C.all("SELECT * FROM plan_days WHERE plan_id=? ORDER BY idx",[pid]);
const dayLabel=d=>norm(d.name)||`Allenamento ${d.idx+1}`;
function planItems(pid,day=null){let q="SELECT pi.*, d.idx day_idx, e.name, e.muscle, e.fundamental, e.muscles, e.deleted_at FROM plan_items pi JOIN plan_days d ON d.id=pi.day_id JOIN exercises e ON e.id=pi.exercise_id WHERE d.plan_id=? AND COALESCE(pi.archived,0)=0";const a=[pid];
 if(day!==null){q+=" AND d.idx=?";a.push(day)}
 return C.all(q+" ORDER BY d.idx, pi.pos, pi.id",a).map(r=>({id:r.id,day_idx:r.day_idx,exercise_id:r.exercise_id,name:r.name,muscle:r.muscle,fundamental:r.fundamental,sets:r.sets,reps:r.reps,rest:r.rest_s,iso:r.iso_s,neg:r.neg_s,drop:r.drop_count,
  dropReps:r.drop_reps?JSON.parse(r.drop_reps):[],bw:!!r.is_bodyweight,failure:!!r.failure,group:r.superset,split:M.parse(r.muscles,r.muscle),deleted:!!r.deleted_at}))}
function planSummary(p){const days=dayRows(p.id);
 const muscles=C.all("SELECT DISTINCT e.muscle FROM plan_items pi JOIN plan_days d ON d.id=pi.day_id JOIN exercises e ON e.id=pi.exercise_id WHERE d.plan_id=? AND COALESCE(pi.archived,0)=0",[p.id]).map(r=>r.muscle);
 const parent=p.parent_id?C.one("SELECT unique_tag FROM plans WHERE id=?",[p.parent_id]):null;const succ=C.one("SELECT unique_tag FROM plans WHERE id=?",[p.superseded_by||0]);
 return {id:p.id,name:p.name,author:p.author||meName(),tag:p.unique_tag,days:days.length,dayNames:days.map(dayLabel),muscles,active:!!p.is_active,old:!!p.is_old,superseded:!!p.superseded_by,
  superseded_tag:succ?succ.unique_tag:null,parent_tag:parent?parent.unique_tag:(p.origin_tag||null),derived_from_edit:!!p.parent_id,lineage:p.lineage_id||p.id,created_at:p.created_at,
  version:p.version_no||1,imported:!!p.imported_at,imported_at:p.imported_at}}
function cleanPlan(b){const name=norm(b.name);if(!name)throw new ApiError(400,"Dai un nome alla scheda");
 const days=b.days||[];if(!Array.isArray(days)||!(days.length>=1&&days.length<=7))throw new ApiError(400,"Da 1 a 7 allenamenti");
 const out={name:name.slice(0,80),days:[]};
 days.forEach((d,di)=>{const items=(d&&d.items)||[];const lab=norm(d&&d.name)||`Allenamento ${di+1}`;if(!items.length)throw new ApiError(400,lab+" non ha esercizi");const clean=[];
  for(const it of items){const n=norm(it.name);if(!n)throw new ApiError(400,`Un esercizio di ${lab} non ha nome`);
   const reps=num(it.reps,"int",1,200,false,"Ripetizioni");const drop=!falsy(it.drop)?num(it.drop,"int",1,6,true,"Cali dropset"):null;let dreps=[];
   if(drop){const lst=[...(it.dropReps||[])].slice(0,drop);while(lst.length<drop)lst.push(reps);dreps=lst.map(x=>num(x,"int",0,200,true,"Ripetizioni calo")||reps)}
   const c={id:Number.isInteger(it.id)?it.id:null,name:n.slice(0,80),muscle:MUSCLES.includes(it.muscle)?it.muscle:MUSCLES[0],fundamental:FUND.includes(it.fundamental)?it.fundamental:null,
    sets:num(it.sets,"int",1,20,false,"Serie"),reps,rest:num(it.rest,"int",0,1800,true,"Recupero"),iso:!falsy(it.iso)?num(it.iso,"int",1,600,true,"Secondi isometria"):null,
    neg:!falsy(it.neg)?num(it.neg,"int",1,600,true,"Secondi negativa"):null,drop,dropReps:dreps,bw:!!it.bw&&!falsy(it.bw),failure:!!it.failure&&!falsy(it.failure),group:norm(it.group).slice(0,3)||null};
   const sp=it.split;c.split=(sp===null||sp===undefined||sp===""||(Array.isArray(sp)&&!sp.length))?null:(M.cleanSplit(sp,c.muscle)||[[c.muscle,100]]);clean.push(c)}
  const counts={};for(const it of clean)if(it.group)counts[it.group]=(counts[it.group]||0)+1;
  const first={};for(const it of clean){const g=it.group;if(g&&counts[g]<2){it.group=null;continue}if(g){if(!(g in first))first[g]=it;const f=first[g];if(f.rest===null&&it.rest!==null)f.rest=it.rest}}
  for(const it of clean)if(it.group){it.sets=first[it.group].sets;it.rest=first[it.group].rest}
  out.days.push({name:norm(d.name).slice(0,40)||null,items:clean})});
 return out}
function comparable(p){return stable({name:p.name,days:p.days.map(d=>({name:d.name,items:d.items.map(it=>{const o={};for(const k in it)if(k!=="id"&&k!=="split")o[k]=it[k];return o})}))})}
function planStruct(pid){const p=C.one("SELECT name FROM plans WHERE id=?",[pid]);const items=planItems(pid);
 return {name:p.name,days:dayRows(pid).map(d=>({name:norm(d.name)||null,items:items.filter(i=>i.day_idx===d.idx).map(i=>({id:i.id,name:i.name,muscle:i.muscle,fundamental:i.fundamental,sets:i.sets,reps:i.reps,rest:i.rest,iso:i.iso,neg:i.neg,drop:i.drop,dropReps:i.drop?i.dropReps:[],bw:i.bw,failure:i.failure,group:i.group,split:i.split}))}))}}
const splitArg=it=>{const sp=it.split;if(sp===null||sp===undefined)return null;return sp.length>1?sp:[]};
function applySplits(st){for(const d of st.days)for(const it of d.items)if(it.split!==null&&it.split!==undefined)getOrCreateEx(it.name,it.muscle,it.fundamental,splitArg(it))}
function insertPlan(st,{author=null,originTag=null,parent=null,lineage=null,adopt=false,imported=false}={}){
 const pid=C.run("INSERT INTO plans(owner_id,author,origin_tag,name,is_active,is_old,created_at,unique_tag,parent_id,imported_at) VALUES(?,?,?,?,0,0,?,?,?,?)",[UID,author,originTag,st.name,now(),newTag(),parent,imported?now():null]).lastrowid;
 C.run("UPDATE plans SET lineage_id=? WHERE id=?",[lineage||pid,pid]);C.run("UPDATE plans SET family_uuid=uuid WHERE id=? AND family_uuid IS NULL",[pid]);
 const mapping=new Map();
 st.days.forEach((d,di)=>{const dayId=C.run("INSERT INTO plan_days(plan_id,idx,name) VALUES(?,?,?)",[pid,di,d.name]).lastrowid;
  d.items.forEach((it,pos)=>{const ex=getOrCreateEx(it.name,it.muscle,it.fundamental,splitArg(it),adopt);
   const iid=C.run("INSERT INTO plan_items(day_id,pos,exercise_id,sets,reps,iso_s,neg_s,drop_count,drop_reps,is_bodyweight,superset,archived,failure,rest_s) VALUES(?,?,?,?,?,?,?,?,?,?,?,0,?,?)",
    [dayId,pos,ex,it.sets,it.reps,it.iso,it.neg,it.drop,it.drop?JSON.stringify(it.dropReps):null,it.bw?1:0,it.group,it.failure?1:0,it.rest]).lastrowid;
   if(it.id)mapping.set(it.id,iid)})});
 return [pid,mapping]}
function setActive(pid){C.run("UPDATE plans SET is_active=0 WHERE owner_id=?",[UID]);C.run("UPDATE plans SET is_active=1, activated_at=? WHERE id=? AND owner_id=?",[now(),pid,UID])}
const lineageIds=p=>C.all("SELECT id FROM plans WHERE lineage_id=?",[p.lineage_id||p.id]).map(r=>r.id);

route("GET","/api/myplans",()=>C.all("SELECT p.* FROM plans p WHERE p.owner_id=? ORDER BY p.created_at DESC, p.id DESC",[UID]).map(planSummary));
route("GET","/api/plans/(\\d+)",(ctx,pid)=>{const p=planRow(+pid),s=planSummary(p),items=planItems(p.id);s.dayItems=Array.from({length:s.days},(_,d)=>items.filter(i=>i.day_idx===d));s.mine=true;return s});
route("POST","/api/plans",ctx=>{const st=cleanPlan(ctx.b);const [pid]=insertPlan(st);if(ctx.b.activate)setActive(pid);return {id:pid,tag:C.val("SELECT unique_tag FROM plans WHERE id=?",[pid])}},true);
route("PUT","/api/plans/(\\d+)",(ctx,pid)=>{const p=planRow(+pid);
 if(p.superseded_by)throw new ApiError(400,"Questa è una versione precedente: modifica la versione più recente");if(p.is_old)throw new ApiError(400,"Ripristina la scheda prima di modificarla");
 const st=cleanPlan(ctx.b);
 if(comparable(st)===comparable(cleanPlan(planStruct(p.id)))){applySplits(st);return {id:p.id,tag:p.unique_tag,changed:false}}
 const [newId,mapping]=insertPlan(st,{originTag:p.origin_tag,parent:p.id,lineage:p.lineage_id||p.id});
 C.run("UPDATE plans SET superseded_by=?, is_active=0 WHERE id=?",[newId,p.id]);
 C.run("UPDATE plans SET version_no=?, family_uuid=? WHERE id=?",[(p.version_no||1)+1,p.family_uuid||p.uuid,newId]);
 for(const [o,n] of mapping)C.run("UPDATE plan_items SET prev_item_id=? WHERE id=?",[o,n]);
 if(p.is_active)setActive(newId);
 for(const s of C.all("SELECT id, day_idx FROM sessions WHERE plan_id=? AND user_id=? AND status='in_progress'",[p.id,UID])){
  C.run("UPDATE sessions SET plan_id=? WHERE id=?",[newId,s.id]);for(const [o,n] of mapping)C.run("UPDATE session_items SET source_item_id=? WHERE session_id=? AND source_item_id=?",[n,s.id,o]);snapshot(s.id,newId,s.day_idx)}
 return {id:newId,tag:C.val("SELECT unique_tag FROM plans WHERE id=?",[newId]),changed:true}},true);
function ownEditable(pid){const p=planRow(+pid);if(p.superseded_by)throw new ApiError(400,"Questa è una versione precedente");return p}
route("POST","/api/plans/(\\d+)/activate",(ctx,pid)=>{const p=ownEditable(pid);if(p.is_old)throw new ApiError(400,"Ripristina la scheda prima di attivarla");setActive(p.id);return {ok:true}},true);
route("POST","/api/plans/(\\d+)/stop",(ctx,pid)=>{const p=ownEditable(pid);C.run("UPDATE plans SET is_active=0 WHERE id=?",[p.id]);return {ok:true}},true);
route("POST","/api/plans/(\\d+)/old",(ctx,pid)=>{const p=ownEditable(pid);if(p.is_active)throw new ApiError(400,"Ferma la scheda prima di spostarla tra le schede vecchie");
 if(C.one("SELECT 1 FROM sessions WHERE plan_id=? AND status='in_progress'",[p.id]))throw new ApiError(400,"C'è un allenamento in corso con questa scheda");C.run("UPDATE plans SET is_old=1 WHERE id=?",[p.id]);return {ok:true}},true);
route("POST","/api/plans/(\\d+)/restore",(ctx,pid)=>{const p=ownEditable(pid);C.run("UPDATE plans SET is_old=0 WHERE id=?",[p.id]);return {ok:true}},true);
route("GET","/api/plans/(\\d+)/grid",(ctx,pid)=>{const p=planRow(+pid),s=planSummary(p),lin=lineageIds(p),items=planItems(p.id);
 const sessions=C.all(`SELECT id, date, day_idx, plan_id FROM sessions WHERE user_id=? AND status='done' AND plan_id IN (${qm(lin.length)}) ORDER BY date, id`,[UID,...lin]);
 const logs=new Map(),glogs=new Map();const push=(m,a,b,x)=>{if(!m.has(a))m.set(a,new Map());const n=m.get(a);if(!n.has(b))n.set(b,[]);n.get(b).push(x)};
 if(sessions.length){const ids=sessions.map(x=>x.id);for(const x of loadLogs(`l.session_id IN (${qm(ids.length)})`,ids)){push(logs,x.session_id,x.orig_exercise_id,x);push(glogs,x.session_id,x.exercise_id,x)}}
 const get=(m,a,b)=>{const n=m.get(a);return n?n.get(b):undefined};
 const roots=rootMap(items.map(i=>i.exercise_id));const grid=[];
 for(const d of dayRows(p.id)){const di=d.idx,dItems=items.filter(i=>i.day_idx===di),dSess=sessions.filter(x=>x.day_idx===di),cells={};
  for(const it of dItems){let prev=null;const row={};
   for(const se of dSess){let sets=get(logs,se.id,it.exercise_id);if(!sets||!sets.length)sets=get(glogs,se.id,roots.get(it.exercise_id));if(!sets||!sets.length)continue;
    const done=sets.filter(x=>x.done);const top=done.length?maxOf(done.map(x=>x.kg||0)):null;
    const color=prev===null||top===null||Math.abs(top-prev)<1e-9?"":(top>prev?"up":"dn");if(top!==null)prev=top;
    const parts=sets.map(x=>{if(!x.done)return "✕";let t=it.bw&&x.kg?"+"+fnum(x.kg):(it.bw?"CL":fnum(x.kg));t+="×"+String(x.reps||0);for(const dd of x.drops)t+="↘"+fnum(dd.kg)+"×"+String(dd.reps||0);return t});
    row[String(se.id)]={text:parts.join(" "),color,max:top,volume:pround(sets.reduce((a,x)=>a+volume(x),0),1),sets:sets.map(x=>({kg:x.kg,reps:x.reps,done:!!x.done,drops:x.drops}))}}
   cells[String(it.id)]=row}
  grid.push({idx:di,name:dayLabel(d),items:dItems,sessions:dSess.map(x=>({id:x.id,date:x.date,old_version:x.plan_id!==p.id})),cells})}
 const last=sessions.length?sessions[sessions.length-1].day_idx:-1;
 Object.assign(s,{grid,next_day:((last+1)%Math.max(1,s.days)),versions:lin.length});return s});

// ---------------- 4.0: esportazione e importazione delle schede (sostituisce archivio, amici e gruppi)
const FILE_KIND="obuzgym-scheda";
route("GET","/api/plans/(\\d+)/export",(ctx,pid)=>{const p=planRow(+pid),st=planStruct(p.id);
 for(const d of st.days)for(const it of d.items)delete it.id;
 return {kind:FILE_KIND,format:1,app:"ObuzGym "+VERSION,exported_at:now(),exported_by:meName(),author:p.author||meName(),tag:p.unique_tag,version:p.version_no||1,plan:st}});
function readPlanFile(data){if(typeof data==="string"){try{data=JSON.parse(data)}catch(e){throw new ApiError(400,"Il file non è una scheda ObuzGym")}}
 if(!data||typeof data!=="object"||data.kind!==FILE_KIND||!data.plan)throw new ApiError(400,"Il file non è una scheda ObuzGym");
 if(data.format>1)throw new ApiError(400,"Scheda creata con una versione più recente di ObuzGym: aggiorna l'app");
 const raw=data.plan;const st=cleanPlan({name:raw.name,days:(raw.days||[]).map(d=>({name:d&&d.name,items:((d&&d.items)||[]).map(it=>Object.assign({},it,{id:null}))}))});
 return {st,author:norm(data.author).slice(0,40)||null,tag:/^OBG-[A-Z0-9]{6}$/.test(String(data.tag||""))?data.tag:null,exported_by:norm(data.exported_by).slice(0,40)||null}}
function copyPreview(st){const out={known:[],new:[],similar:[],reps_change:[]},seen=new Set();
 for(const d of st.days)for(const it of d.items){const k=lc(norm(it.name));if(seen.has(k))continue;seen.add(k);
  const r=C.one("SELECT id FROM exercises WHERE user_id=? AND (name_lc=? OR name_key=?) ORDER BY (deleted_at IS NULL) DESC LIMIT 1",[UID,k,nameKey(it.name)]);
  const pf=r?prefillFor(r.id,-1):{sets:[]};
  if(pf.sets.length){const top=maxOf(pf.sets.map(x=>x.kg||0));const reps=pf.sets.map(x=>x.reps).filter(Boolean);
   let lastReps=null;if(reps.length){const cnt=new Map();for(const v of reps)cnt.set(v,(cnt.get(v)||0)+1);let best=-1;for(const v of [...cnt.keys()].sort((a,b)=>a-b))if(cnt.get(v)>best){best=cnt.get(v);lastReps=v}}
   const row={name:it.name,kg:top,reps:lastReps,date:pf.date,target:`${it.sets}x${it.reps}`};out.known.push(row);
   if(lastReps&&!it.failure&&Math.abs(lastReps-it.reps)>=3)out.reps_change.push(row)}
  else{out.new.push({name:it.name});const sim=exSimilarRows(it.name,it.muscle);if(sim.length&&!sim[0].deleted)out.similar.push({name:it.name,like:sim[0].name,reason:sim[0].reason})}}
 return out}
route("POST","/api/plans/import/preview",ctx=>{const f=readPlanFile(ctx.b.data);
 return {name:f.st.name,author:f.author,exported_by:f.exported_by,tag:f.tag,days:f.st.days.map((d,i)=>({name:d.name||`Allenamento ${i+1}`,items:d.items})),summary:copyPreview(f.st)}});
route("POST","/api/plans/import",ctx=>{const f=readPlanFile(ctx.b.data);const before=copyPreview(f.st);
 const [pid]=insertPlan(f.st,{author:f.author,originTag:f.tag,adopt:true,imported:true});if(ctx.b.activate)setActive(pid);
 return {id:pid,tag:C.val("SELECT unique_tag FROM plans WHERE id=?",[pid]),summary:before}},true);

// ============================================================ versions (F5)
const MAX_CHAIN=60;
const familyRows=p=>C.all("SELECT p.* FROM plans p WHERE p.lineage_id=? ORDER BY COALESCE(p.version_no,1), p.id",[p.lineage_id||p.id]).map(r=>{r.author=r.author||meName();return r});
const _target=it=>`${it.sets}×${it.failure?"sfin.":it.reps}`;
function _desc(it){const b=[_target(it)];if(it.rest)b.push(`rec ${it.rest} s`);if(it.drop)b.push(`dropset ${it.drop} cali`);if(it.iso)b.push(`iso ${it.iso} s`);if(it.neg)b.push(`neg ${it.neg} s`);if(it.bw)b.push("corpo libero");if(it.group)b.push("superserie "+it.group);return b.join(", ")}
const _sec=v=>v?`${v} s`:"nessuno";
function itemChanges(a,b){const name=b.name,out=[];
 if(a.exercise_id!==b.exercise_id&&a.name!==b.name)out.push(`${a.name} sostituito con ${b.name}`);
 if(a.sets!==b.sets||a.reps!==b.reps||a.failure!==b.failure)out.push(`${name}: ${_target(a)} → ${_target(b)}`);
 if((a.rest||0)!==(b.rest||0))out.push(`${name}: recupero ${_sec(a.rest)} → ${_sec(b.rest)}`);
 if((a.drop||0)!==(b.drop||0)||(a.drop&&stable(a.dropReps)!==stable(b.dropReps))){const fa=a.drop?`${a.drop} cali (${a.dropReps.join("/")})`:"no",fb=b.drop?`${b.drop} cali (${b.dropReps.join("/")})`:"no";out.push(`${name}: dropset ${fa} → ${fb}`)}
 if((a.iso||0)!==(b.iso||0))out.push(`${name}: isometria ${_sec(a.iso)} → ${_sec(b.iso)}`);
 if((a.neg||0)!==(b.neg||0))out.push(`${name}: negativa ${_sec(a.neg)} → ${_sec(b.neg)}`);
 if(a.bw!==b.bw)out.push(`${name}: corpo libero ${b.bw?"attivato":"tolto"}`);
 if(!!a.group!==!!b.group)out.push(`${name}: ${b.group?"messo in superserie":"tolto dalla superserie"}`);return out}
function comparePlans(aId,bId){const pa=C.one("SELECT * FROM plans WHERE id=?",[aId]),pb=C.one("SELECT * FROM plans WHERE id=?",[bId]);
 const da=new Map(dayRows(aId).map(d=>[d.idx,dayLabel(d)])),db=new Map(dayRows(bId).map(d=>[d.idx,dayLabel(d)]));const ia=planItems(aId),ib=planItems(bId);const byA=new Map(ia.map(i=>[i.id,i]));
 const prev=new Map(C.all("SELECT pi.id, pi.prev_item_id FROM plan_items pi JOIN plan_days d ON d.id=pi.day_id WHERE d.plan_id IN (SELECT id FROM plans WHERE lineage_id=?)",[pb.lineage_id||pb.id]).map(r=>[r.id,r.prev_item_id]));
 const match=new Map();const used=()=>new Set(match.values());
 for(const it of ib){let cur=prev.get(it.id),n=0;while(cur&&!byA.has(cur)&&n<MAX_CHAIN){cur=prev.get(cur);n++}if(byA.has(cur)&&!used().has(cur))match.set(it.id,cur)}
 const roots=rootMap([...ia,...ib].map(i=>i.exercise_id));
 for(const sameDay of [true,false])for(const it of ib){if(match.has(it.id))continue;for(const o of ia){if(used().has(o.id))continue;if(roots.get(o.exercise_id)===roots.get(it.exercise_id)&&(!sameDay||o.day_idx===it.day_idx)){match.set(it.id,o.id);break}}}
 const changes=[];const add=(kind,day,text)=>changes.push({kind,day,text});
 if(norm(pa.name)!==norm(pb.name))add("name",null,`Nome scheda: ${pa.name} → ${pb.name}`);
 for(const idx of [...new Set([...da.keys(),...db.keys()])].sort((x,y)=>x-y)){
  if(!db.has(idx))add("day_removed",da.get(idx),"Rimosso allenamento "+da.get(idx));
  else if(!da.has(idx)){const nm=ib.filter(i=>i.day_idx===idx).map(i=>i.name);add("day_added",db.get(idx),`Aggiunto allenamento ${db.get(idx)}: ${nm.join(", ")||"nessun esercizio"}`)}
  else if(da.get(idx)!==db.get(idx))add("day_renamed",db.get(idx),`Allenamento ${idx+1} rinominato: ${da.get(idx)} → ${db.get(idx)}`)}
 for(const it of ib){const dname=db.get(it.day_idx)||"";
  if(!match.has(it.id)){if(!da.has(it.day_idx))continue;add("added",dname,`Aggiunto ${it.name} (${_desc(it)}) in ${dname}`);continue}
  const o=byA.get(match.get(it.id));if(o.day_idx!==it.day_idx)add("moved",dname,`${it.name} spostato da ${da.get(o.day_idx)||"?"} a ${dname}`);
  for(const t of itemChanges(o,it))add("changed",dname,t)}
 const mA=used();for(const o of ia)if(!mA.has(o.id)&&db.has(o.day_idx))add("removed",da.get(o.day_idx)||"",`Rimosso ${o.name} da ${da.get(o.day_idx)||""}`);
 for(const idx of [...da.keys()].filter(k=>db.has(k)).sort((x,y)=>x-y)){
  const seqB=ib.filter(i=>i.day_idx===idx&&match.has(i.id)&&byA.get(match.get(i.id)).day_idx===idx).map(i=>match.get(i.id));
  const sB=new Set(seqB);const seqA=ia.filter(o=>o.day_idx===idx&&sB.has(o.id)).map(o=>o.id);
  if(stable(seqA)!==stable(seqB))add("order",db.get(idx),"Cambiato l'ordine degli esercizi in "+db.get(idx))}
 return changes}
function vinfo(r){const ses=C.val("SELECT COUNT(*) FROM sessions WHERE plan_id=? AND user_id=? AND status='done'",[r.id,UID]);
 return {id:r.id,tag:r.unique_tag,version:r.version_no||1,name:r.name,author:r.author||"?",created_at:r.created_at,current:!r.superseded_by,active:!!r.is_active,old:!!r.is_old,mine:true,sessions:ses,parent_id:r.parent_id}}
route("GET","/api/plans/(\\d+)/versions",(ctx,pid)=>{const p=planRow(+pid),fam=familyRows(p);
 const out=fam.map(r=>{const v=vinfo(r);const par=fam.find(x=>x.id===r.parent_id);v.changes_from_previous=par?comparePlans(par.id,r.id).length:null;return v});
 return {family:p.family_uuid||p.uuid,selected:p.id,versions:out}});
route("GET","/api/plans/compare",ctx=>{let a,b;a=parseInt(ctx.q.a,10);b=parseInt(ctx.q.b,10);if(!Number.isInteger(a)||!Number.isInteger(b)||!/^\s*[+-]?\d+\s*$/.test(ctx.q.a||"")||!/^\s*[+-]?\d+\s*$/.test(ctx.q.b||""))throw new ApiError(400,"Indica le due versioni da confrontare");
 let pa=planRow(a),pb=planRow(b);if((pa.lineage_id||pa.id)!==(pb.lineage_id||pb.id))throw new ApiError(400,"Le due schede non sono versioni della stessa famiglia");
 if((pa.version_no||1)>(pb.version_no||1))[pa,pb]=[pb,pa];const ch=comparePlans(pa.id,pb.id);
 return {a:vinfo(pa),b:vinfo(pb),changes:ch,summary:ch.length?`${ch.length} modifiche`:"Nessuna differenza di struttura"}});

// ============================================================ users: profilo e peso corporeo
function bwAt(date){let r=C.one("SELECT kg FROM bodyweight WHERE user_id=? AND date<=? ORDER BY date DESC LIMIT 1",[UID,date]);if(!r)r=C.one("SELECT kg FROM bodyweight WHERE user_id=? ORDER BY date LIMIT 1",[UID]);return r?r.kg:0}
function profileOf(u){let born=null;if(u.birth_date&&/^\d{4}-\d{2}-\d{2}$/.test(u.birth_date))born=u.birth_date;const td=today();
 const age=born?(+td.slice(0,4)-+born.slice(0,4)-(td.slice(5)<born.slice(5)?1:0)):null;
 return {name:u.name,birth_date:u.birth_date,sex:u.sex,avatar:u.avatar||"auto",age,today:td}}
function mePayload(){const u=C.one("SELECT * FROM users WHERE id=?",[UID]);if(!u)return null;const bw=C.one("SELECT kg FROM bodyweight WHERE user_id=? ORDER BY date DESC LIMIT 1",[UID]);
 return {id:UID,name:u.name,bodyweight:bw?bw.kg:null,version:VERSION,profile:profileOf(u),last_backup:C.val("SELECT value FROM meta WHERE key='last_backup'")||null}}
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00Z");return !isNaN(d)&&d.toISOString().slice(0,10)===s}
function saveProfile(b){let birth=b.birth_date||null;
 if(birth){if(!validDate(String(birth)))throw new ApiError(400,"Data di nascita non valida");if(birth<"1900-01-01"||birth>today())throw new ApiError(400,"Data di nascita non valida")}
 const sex=b.sex||null,avatar=b.avatar||"auto";if(![null,"m","f"].includes(sex)||!["auto","m","f"].includes(avatar))throw new ApiError(400,"Dati profilo non validi");
 C.run("UPDATE users SET birth_date=?, sex=?, avatar=? WHERE id=?",[birth,sex,avatar,UID]);
 if("name" in b){const name=norm(b.name);if(!(name.length>=2&&name.length<=30))throw new ApiError(400,"Il nome deve avere da 2 a 30 caratteri");C.run("UPDATE users SET name=? WHERE id=?",[name,UID])}}
route("GET","/api/me",()=>mePayload());
route("POST","/api/setup",ctx=>{if(C.one("SELECT 1 FROM users"))throw new ApiError(409,"Profilo già presente");const b=ctx.b,name=norm(b.name);
 if(!(name.length>=2&&name.length<=30))throw new ApiError(400,"Il nome deve avere da 2 a 30 caratteri");const kg=num(b.bodyweight,"float",20,400,false,"Peso corporeo");
 C.run("INSERT INTO users(id,name,avatar,created_at) VALUES(?,?, 'auto', ?)",[UID,name,now()]);C.run("INSERT INTO bodyweight(user_id,date,kg) VALUES(?,?,?)",[UID,today(),kg]);saveProfile(b);return mePayload()},true);
route("GET","/api/profile",()=>profileOf(C.one("SELECT * FROM users WHERE id=?",[UID])));
route("PUT","/api/profile",ctx=>{saveProfile(ctx.b);return {ok:true}},true);
route("GET","/api/bodyweight",()=>C.all("SELECT date,kg FROM bodyweight WHERE user_id=? ORDER BY date DESC",[UID]));
route("POST","/api/bodyweight",ctx=>{const kg=num(ctx.b.kg,"float",20,400,false,"Peso");C.run("INSERT INTO bodyweight(user_id,date,kg) VALUES(?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET kg=excluded.kg",[UID,today(),kg]);return {ok:true}},true);

// ============================================================ workouts
function snapshot(sid,pid,day){const existing=new Map(C.all("SELECT * FROM session_items WHERE session_id=?",[sid]).map(r=>[r.source_item_id,r]));const plan=planItems(pid,day);const ids=new Set();
 plan.forEach((it,pos)=>{ids.add(it.id);const vals=[it.exercise_id,it.name,it.muscle,it.fundamental,it.reps,it.iso,it.neg,it.drop,it.drop?JSON.stringify(it.dropReps):null,it.bw?1:0,it.group,it.failure?1:0,it.rest];
  if(existing.has(it.id)){const si=existing.get(it.id);const mx=C.val("SELECT COALESCE(MAX(set_no),0) n FROM set_logs WHERE session_item_id=?",[si.id]);
   C.run("UPDATE session_items SET exercise_id=?,name=?,muscle=?,fundamental=?,reps=?,iso_s=?,neg_s=?,drop_count=?,drop_reps=?,is_bodyweight=?,superset=?,failure=?,rest_s=?,sets=?,pos=? WHERE id=?",[...vals,Math.max(it.sets,mx),pos,si.id])}
  else C.run("INSERT INTO session_items(session_id,pos,source_item_id,exercise_id,name,muscle,fundamental,reps,iso_s,neg_s,drop_count,drop_reps,is_bodyweight,superset,failure,rest_s,sets,next_load) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'same')",[sid,pos,it.id,...vals,it.sets])});
 for(const [src,si] of existing)if(!ids.has(src)){if(C.one("SELECT 1 FROM set_logs WHERE session_item_id=?",[si.id]))C.run("UPDATE session_items SET pos=? WHERE id=?",[1000+(si.pos||0),si.id]);else C.run("DELETE FROM session_items WHERE id=?",[si.id])}}
function prefillFor(exid,exclude){let grp=groupIds(exid);if(!grp.length)grp=[exid];
 const r=C.one(`SELECT s.id, l.exercise_id FROM sessions s JOIN set_logs l ON l.session_id=s.id WHERE s.user_id=? AND s.status='done' AND s.id<>? AND l.exercise_id IN (${qm(grp.length)}) AND l.done=1 ORDER BY s.date DESC, s.id DESC, (l.exercise_id=?) DESC LIMIT 1`,[UID,exclude,...grp,exid]);
 if(!r)return {sets:[],intent:null,date:null};const rows=loadLogs("l.session_id=? AND l.exercise_id=?",[r.id,r.exercise_id]);const date=rows.length?rows[0].date:null;
 return {sets:rows.filter(x=>x.done).map(x=>({kg:x.kg,reps:x.reps,drops:x.drops})),intent:aggIntent(rows.map(x=>x.next_load)),date}}
function sessionPayload(sid){const s=C.one("SELECT s.*, p.name plan_name FROM sessions s JOIN plans p ON p.id=s.plan_id WHERE s.id=? AND s.user_id=?",[sid,UID]);if(!s)throw new ApiError(404,"Allenamento non trovato");
 if(s.status==="in_progress")snapshot(sid,s.plan_id,s.day_idx);const d=C.one("SELECT * FROM plan_days WHERE plan_id=? AND idx=?",[s.plan_id,s.day_idx]);
 const items=C.all("SELECT * FROM session_items WHERE session_id=? ORDER BY pos, id",[sid]).map(r=>({id:r.id,exercise_id:r.exercise_id,name:r.name,muscle:r.muscle,fundamental:r.fundamental,sets:r.sets,reps:r.reps,rest:r.rest_s,iso:r.iso_s,neg:r.neg_s,drop:r.drop_count,
  dropReps:r.drop_reps?JSON.parse(r.drop_reps):[],bw:!!r.is_bodyweight,failure:!!r.failure,group:r.superset,intent:r.next_load||"same"}));
 const gone=new Set(C.all("SELECT id FROM exercises WHERE user_id=? AND deleted_at IS NOT NULL",[UID]).map(r=>r.id));for(const it of items)it.deleted=gone.has(it.exercise_id);
 const logs={};for(const x of loadLogs("l.session_id=?",[sid]))if(x.session_item_id){(logs[String(x.session_item_id)]=logs[String(x.session_item_id)]||{})[String(x.set_no)]={kg:x.kg,reps:x.reps,done:x.done,drops:x.drops}}
 const prefill={};for(const i of items)prefill[String(i.id)]=prefillFor(i.exercise_id,sid);
 return {session:{id:s.id,plan_id:s.plan_id,plan_name:s.plan_name,day_idx:s.day_idx,day_name:d?dayLabel(d):`Allenamento ${s.day_idx+1}`,date:s.date,status:s.status},items,logs,prefill}}
route("GET","/api/sessions/active",()=>{const r=C.one("SELECT id FROM sessions WHERE user_id=? AND status='in_progress' ORDER BY id DESC LIMIT 1",[UID]);return r?sessionPayload(r.id):null},true);
route("POST","/api/sessions",ctx=>{if(C.one("SELECT 1 FROM sessions WHERE user_id=? AND status='in_progress'",[UID]))throw new ApiError(409,"Hai già un allenamento in corso");
 const p=planRow(num(ctx.b.plan_id,"int",null,null,false));if(!p.is_active)throw new ApiError(400,"Riattiva la scheda per allenarti");const day=num(ctx.b.day_idx,"int",0,6,false);
 if(!C.one("SELECT 1 FROM plan_days WHERE plan_id=? AND idx=?",[p.id,day]))throw new ApiError(400,"Allenamento non valido");
 const sid=C.run("INSERT INTO sessions(user_id,plan_id,day_idx,date,started_at,status) VALUES(?,?,?,?,?,'in_progress')",[UID,p.id,day,today(),now()]).lastrowid;return sessionPayload(sid)},true);
function liveSession(sid){const s=C.one("SELECT * FROM sessions WHERE id=? AND user_id=? AND status='in_progress'",[+sid,UID]);if(!s)throw new ApiError(404,"Allenamento non in corso");return s}
route("PUT","/api/sessions/(\\d+)/set",(ctx,sid)=>{const b=ctx.b,s=liveSession(sid);const si=C.one("SELECT * FROM session_items WHERE id=? AND session_id=?",[num(b.session_item_id,"int",null,null,false),s.id]);if(!si)throw new ApiError(400,"Esercizio non valido");
 const no=num(b.set_no,"int",1,si.sets,false,"Serie");let done=b.done;const row=C.one("SELECT id FROM set_logs WHERE session_id=? AND session_item_id=? AND set_no=?",[s.id,si.id,no]);
 if(done===null||done===undefined){if(row){C.run("DELETE FROM drop_logs WHERE set_log_id=?",[row.id]);C.run("DELETE FROM set_logs WHERE id=?",[row.id])}return {ok:true}}
 done=done&&!falsy(done)?1:0;const kg=num(b.kg,"float",0,1000,true,"Peso"),reps=num(b.reps,"int",0,1000,true,"Ripetizioni");const drops=(b.drops||[]).slice(0,si.drop_count||0);
 if(done){if(!si.is_bodyweight&&kg===null)throw new ApiError(400,"Inserisci i kg");if(!reps)throw new ApiError(400,"Inserisci le ripetizioni fatte");
  if(drops.length!==(si.drop_count||0)||drops.some(d=>d.reps===""||d.reps===null||d.reps===undefined||(!si.is_bodyweight&&(d.kg===""||d.kg===null||d.kg===undefined))))throw new ApiError(400,"Completa peso e ripetizioni dei cali")}
 const bw=si.is_bodyweight?bwAt(s.date):null,intent=si.next_load||"same";let lid;
 if(row){lid=row.id;C.run("UPDATE set_logs SET kg=?, reps=?, done=?, bw_kg=?, next_load=?, failure=?, updated_at=? WHERE id=?",[kg,reps,done,bw,intent,si.failure||0,now(),lid]);C.run("DELETE FROM drop_logs WHERE set_log_id=?",[lid])}
 else lid=C.run("INSERT INTO set_logs(session_id,session_item_id,exercise_id,set_no,kg,reps,done,bw_kg,next_load,failure,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",[s.id,si.id,si.exercise_id,no,kg,reps,done,bw,intent,si.failure||0,now()]).lastrowid;
 drops.forEach((d,i)=>C.run("INSERT INTO drop_logs(set_log_id,drop_no,kg,reps) VALUES(?,?,?,?)",[lid,i+1,num(d.kg,"float",0,1000,true,"Peso calo"),num(d.reps,"int",0,1000,true,"Ripetizioni calo")]));
 return {ok:true}},true);
route("PUT","/api/sessions/(\\d+)/intent",(ctx,sid)=>{const s=liveSession(sid),v=ctx.b.next_load;if(!["up","same","down"].includes(v))throw new ApiError(400,"Indicazione non valida");
 const iid=num(ctx.b.session_item_id,"int",null,null,false);if(!C.run("UPDATE session_items SET next_load=? WHERE id=? AND session_id=?",[v,iid,s.id]).rowcount)throw new ApiError(400,"Esercizio non valido");
 C.run("UPDATE set_logs SET next_load=? WHERE session_item_id=?",[v,iid]);return {ok:true}},true);
route("POST","/api/sessions/(\\d+)/finish",(ctx,sid)=>{const s=liveSession(sid);const n=C.val("SELECT COUNT(*) n FROM set_logs WHERE session_id=?",[s.id]);
 if(n)C.run("UPDATE sessions SET status='done', finished_at=? WHERE id=?",[now(),s.id]);else{C.run("DELETE FROM session_items WHERE session_id=?",[s.id]);C.run("DELETE FROM sessions WHERE id=?",[s.id])}
 return {saved:!!n,plan_id:s.plan_id}},true);

// ============================================================ stats e record personali (F6)
route("GET","/api/progress",()=>{const ex=new Map(C.all("SELECT id,name FROM exercises WHERE user_id=?",[UID]).map(r=>[r.id,r]));let top=null;const cnt=new Map();
 for(const x of loadLogs("s.user_id=? AND s.status='done' AND l.done=1",[UID])){const load=(x.kg||0)+(x.bw_kg||0),name=ex.has(x.exercise_id)?ex.get(x.exercise_id).name:"?";if(top===null||load>top[0])top=[load,name];cnt.set(name,(cnt.get(name)||0)+1)}
 let most=null;for(const [k,v] of cnt)if(most===null||v>most[1])most=[k,v];
 return {top:top?{kg:top[0],name:top[1]}:null,most:most?{name:most[0],n:most[1]}:null}});
const RECENT_DAYS=30;
function addDays(iso,n){const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const dayDiff=(a,b)=>Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000);
route("GET","/api/records",()=>{const me=meName();const ex=new Map(C.all("SELECT id, name, fundamental FROM exercises WHERE user_id=?",[UID]).map(r=>[r.id,r]));const since=addDays(today(),-(RECENT_DAYS-1));
 let kg=0,reps=0,done=0,skipped=0;const sessions=new Set(),dates=[],best=new Map();let ballast=null;const before=new Map(),within=new Map();
 for(const x of loadLogs("s.user_id=? AND s.status='done'",[UID])){sessions.add(x.session_id);dates.push(x.date);if(!x.done){skipped++;continue}done++;kg+=volume(x);reps+=(x.reps||0)+x.drops.reduce((a,d)=>a+(d.reps||0),0);
  const e=ex.get(x.exercise_id),f=e?e.fundamental:null;let val=null;
  if(f==="Trazioni"){val=x.reps||0;const z=x.kg||0;if(z>0&&(ballast===null||z>ballast[0]||(z===ballast[0]&&(x.reps||0)>ballast[1])))ballast=[z,x.reps||0,x.date]}
  else if(f&&(x.reps||0)>=1)val=x.kg||0;
  if(val!==null&&(!best.has(f)||val>best.get(f)[0]||(val===best.get(f)[0]&&f!=="Trazioni"&&(x.reps||0)>best.get(f)[2])))best.set(f,[val,x.date,x.reps||0]);
  const bw=x.bw_kg!==null,key=x.exercise_id+"|"+(bw?"rip":"kg"),metric=bw?(x.reps||0):(x.kg||0),side=x.date>=since?within:before;
  if(metric>(side.has(key)?side.get(key)[0]:-1))side.set(key,[metric,x.date])}
 let recent=[];for(const [key,[nw,date]] of within){const old=before.get(key);if(old&&nw>old[0]){const [exid,unit]=key.split("|");const e=ex.get(+exid);recent.push({exercise:e?e.name:"?",unit,old:old[0],new:nw,date})}}
 recent=recent.map((r,i)=>[r,i]).sort((A,B)=>{const a=A[0],b=B[0];if(a.date!==b.date)return a.date<b.date?1:-1;const x=lc(a.exercise),y=lc(b.exercise);if(x!==y)return x<y?1:-1;return A[1]-B[1]}).map(z=>z[0]);
 const personal={name:me,kg_total:pround(kg,1),reps_total:reps,avg_kg_rep:reps?pround(kg/reps,1):0,sessions:sessions.size,sets_done:done,sets_skipped:skipped,
  first_date:dates.length?dates.reduce((m,x)=>x<m?x:m):null,last_date:dates.length?maxOf(dates):null,
  maxes:FUND.map(f=>({fundamental:f,unit:f==="Trazioni"?"rip":"kg",value:best.has(f)?best.get(f)[0]:null,date:best.has(f)?best.get(f)[1]:null,reps:best.has(f)&&f!=="Trazioni"?best.get(f)[2]:null})),
  pullups_ballast:ballast?{kg:ballast[0],reps:ballast[1],date:ballast[2]}:null,recent:recent.slice(0,20),recent_days:RECENT_DAYS};
 const maxes={};for(const f of FUND)maxes[f]=best.has(f)?[{name:me,value:best.get(f)[0],me:true}]:[];
 return {general:[{name:me,kg:pround(kg,1),reps,me:true}],maxes,personal,private:true}});

// ============================================================ recap e analisi
function analysis(opts){const td=today(),mode=String(opts.mode===undefined?"7":opts.mode);let planIds=null,start,end;
 const cur=C.one("SELECT * FROM plans WHERE owner_id=? AND is_active=1",[UID]);
 if(mode==="custom"){if(!validDate(String(opts.start||""))||!validDate(String(opts.end||"")))throw new ApiError(400,"Date non valide");start=opts.start;end=opts.end}
 else if(mode==="plan"){if(!cur)throw new ApiError(400,"Nessuna scheda attiva");planIds=lineageIds(cur);const first=C.val("SELECT MIN(COALESCE(activated_at,created_at)) m FROM plans WHERE lineage_id=?",[cur.lineage_id||cur.id]);
  start=(first||td).slice(0,10);if(!validDate(start))throw new ApiError(400,"Date non valide");end=td}
 else if(["7","14","30"].includes(mode)){end=td;start=addDays(end,-(+mode-1))}
 else throw new ApiError(400,"Periodo non valido");
 const n=dayDiff(start,end)+1;if(n<1||n>3660||end>td)throw new ApiError(400,"Intervallo non valido");const ps=addDays(start,-n),pe=addDays(start,-1);
 const exinfo=new Map(C.all("SELECT id,name,muscle,fundamental,muscles FROM exercises WHERE user_id=?",[UID]).map(r=>[r.id,r]));
 function collect(a,z){let where="s.user_id=? AND s.status='done' AND s.date BETWEEN ? AND ?";const args=[UID,a,z];if(planIds&&planIds.length){where+=` AND s.plan_id IN (${qm(planIds.length)})`;args.push(...planIds)}
  const sess=C.val("SELECT COUNT(*) n FROM sessions s WHERE "+where,args);const rows=loadLogs(where,args);
  const out={sessions:sess,done:0,skipped:0,volume:0,muscles:{},days:{},failure_done:0,failure_skipped:0,failure_volume:0,failure_reps:0,intents:{up:0,same:0,down:0},notes:[],ex:new Map()};
  const perEx=new Map();
  for(const r of rows){const e=exinfo.get(r.exercise_id)||{name:"?",muscle:"?",fundamental:null,muscles:null};const pk=r.session_id+"|"+r.exercise_id;if(!perEx.has(pk))perEx.set(pk,{sid:r.session_id,exid:r.exercise_id,vals:[]});perEx.get(pk).vals.push(r.next_load);
   if(!r.done){out.skipped++;out.failure_skipped+=r.failure?1:0;continue}
   const v=volume(r),load=(r.kg||0)+(r.bw_kg||0),reps=r.reps||0;out.done++;out.volume+=v;out.days[r.date]=(out.days[r.date]||0)+v;
   if(r.failure){out.failure_done++;out.failure_volume+=v;out.failure_reps+=reps}
   for(const [mus,q] of Object.entries(M.shares(e))){const m=out.muscles[mus]||(out.muscles[mus]={volume:0,sets:0,exercises:{}});m.volume+=v*q;m.sets++;m.exercises[e.name]=(m.exercises[e.name]||0)+v*q}
   const key=r.exercise_id+":"+(r.failure?1:0);if(!out.ex.has(key))out.ex.set(key,{name:e.name,failure:!!r.failure,volume:0,loads:new Map(),down:false,single:null,pull:0,days:{}});const x=out.ex.get(key);
   x.volume+=v;x.loads.set(load,Math.max(reps,x.loads.has(load)?x.loads.get(load):0));x.down=x.down||r.next_load==="down";const dd=x.days[r.date]||(x.days[r.date]=[0,0]);dd[0]=Math.max(dd[0],load);dd[1]+=v;
   if(e.fundamental==="Trazioni")x.pull=Math.max(x.pull,reps);else if(e.fundamental&&reps>=1)x.single=Math.max(x.single||0,r.kg||0)}
  const lastNote=new Map();for(const g of [...perEx.values()].sort((a,b)=>a.sid-b.sid||a.exid-b.exid)){const it=aggIntent(g.vals);out.intents[it]++;lastNote.set(g.exid,it)}
  for(const [exid,it] of lastNote)if(it==="up"||it==="down")out.notes.push([(exinfo.get(exid)||{name:"?"}).name,it]);return out}
 const x=collect(start,end),y=collect(ps,pe);const up=[],down=[],changes=[];
 for(const [k,e] of x.ex){const p=y.ex.get(k);if(!p)continue;const label=e.name+(e.failure?" (a sfinimento)":"");const common=[...e.loads.keys()].filter(l=>p.loads.has(l));
  const better=common.filter(l=>e.loads.get(l)>p.loads.get(l)).map(l=>[e.loads.get(l)-p.loads.get(l),l]),worse=common.filter(l=>e.loads.get(l)<p.loads.get(l)).map(l=>[p.loads.get(l)-e.loads.get(l),l]);
  const tmax=a=>a.reduce((m,t)=>(t[0]>m[0]||(t[0]===m[0]&&t[1]>m[1]))?t:m);
  const eMax=maxOf([...e.loads.keys()]),pMax=maxOf([...p.loads.keys()]);
  if(better.length){const l=tmax(better)[1];up.push(`${label}: ${fnum(l)} kg × ${p.loads.get(l)} → ${e.loads.get(l)} rip. a pari carico.`)}
  else if(worse.length){const l=tmax(worse)[1];let t=`${label}: ${fnum(l)} kg × ${p.loads.get(l)} → ${e.loads.get(l)} rip. a pari carico.`;if(p.down)t+=" Avevi indicato di diminuire il carico.";down.push(t)}
  else if(eMax>pMax&&e.loads.get(eMax)>=p.loads.get(pMax))up.push(`${label}: carico massimo ${fnum(pMax)} → ${fnum(eMax)} kg con almeno le stesse ripetizioni.`);
  if(e.single!==null&&p.single!==null&&e.single>p.single)up.push(`${label}: carico massimo ${fnum(p.single)} → ${fnum(e.single)} kg.`);
  if(e.pull>p.pull&&p.pull>0)up.push(`${label}: miglior serie ${p.pull} → ${e.pull} ripetizioni.`);
  if(Math.abs(e.volume-p.volume)>1e-9){let t=`${label}: volume ${fnum(pround(p.volume))} → ${fnum(pround(e.volume))} kg.`;if(e.volume<p.volume&&p.down)t+=" Nel periodo precedente avevi indicato di ridurre il carico: il calo può essere intenzionale.";changes.push(t)}}
 let planned=[],types=null,pname=null;
 if(cur){planned=C.all("SELECT DISTINCT e.muscle FROM plan_items i JOIN plan_days d ON d.id=i.day_id JOIN exercises e ON e.id=i.exercise_id WHERE d.plan_id=? AND COALESCE(i.archived,0)=0",[cur.id]).map(r=>r.muscle);types=dayRows(cur.id).length;pname=cur.name}
 const gap=planned.filter(m=>!(m in x.muscles));
 let exercises=[...x.ex.values()].map(e=>({name:e.name+(e.failure?" · a sfinimento":""),volume:e.volume,days:e.days}));exercises=sortBy(exercises,e=>[lc(e.name)]);
 const delta=y.volume&&x.sessions?(x.volume/y.volume-1)*100:null;
 let summary=`${x.sessions} allenamenti conclusi, ${x.done} serie fatte e ${x.skipped} non fatte nel periodo.`;
 if(delta!==null)summary+=` Volume ${delta>=0?"+":""}${delta.toFixed(1)}% rispetto al periodo precedente.`;else if(!y.sessions)summary+=" Nessun allenamento nel periodo precedente: confronto non disponibile.";else if(!x.sessions)summary+=" Nessun allenamento nel periodo selezionato.";
 delete x.ex;delete y.ex;
 return {created:now(),mode,start,end,previous_start:ps,previous_end:pe,current:x,previous:y,summary,up:up.slice(0,8),down:down.slice(0,8),changes:changes.slice(0,10),gap,types,plan_name:pname,delta,exercises}}
route("GET","/api/analysis",ctx=>analysis(ctx.q));
route("POST","/api/analysis",ctx=>{const r=analysis(ctx.b);C.run("INSERT INTO obuz_recaps(user_id,created_at,payload) VALUES(?,?,?)",[UID,r.created,JSON.stringify(r)]);return r},true);
route("GET","/api/recaps",()=>C.all("SELECT * FROM obuz_recaps WHERE user_id=? ORDER BY id DESC",[UID]).map(r=>{const p=JSON.parse(r.payload);return {id:r.id,created:r.created_at,start:p.start||null,end:p.end||null}}));
route("GET","/api/recaps/(\\d+)",(ctx,rid)=>{const r=C.one("SELECT payload FROM obuz_recaps WHERE id=? AND user_id=?",[+rid,UID]);if(!r)throw new ApiError(404,"Recap non trovato");return JSON.parse(r.payload)});

// ============================================================ dispatcher
function call(method,url,body){const i=url.indexOf("?"),path=i<0?url:url.slice(0,i),q={};
 if(i>=0)for(const [k,v] of new URLSearchParams(url.slice(i+1)))if(!(k in q)&&v!=="")q[k]=v;
 for(const r of R){if(r.method!==method)continue;const m=path.match(r.rx);if(!m)continue;
  if(body!==undefined&&body!==null&&(typeof body!=="object"||Array.isArray(body)))throw new ApiError(400,"Richiesta non valida");
  const ctx={b:body||{},q};
  if(!r.write)return {result:r.fn(ctx,...m.slice(1)),write:false};
  const tc=()=>DB.exec("SELECT total_changes()")[0].values[0][0],t0=tc();
  DB.run("BEGIN");
  try{const result=r.fn(ctx,...m.slice(1));DB.run("COMMIT");return {result,write:tc()!==t0}}
  catch(e){try{DB.run("ROLLBACK")}catch(x){}throw e}}
 throw new ApiError(404,"Non trovato")}

const Engine={VERSION,UID,MUSCLES,FUND,ApiError,call,
 attach(db){DB=db},
 init(db){DB=db;for(const s of OBUZ_SCHEMA_REF())DB.run(s);
  const put=(k,v)=>DB.run("INSERT OR IGNORE INTO meta(key,value) VALUES(?,?)",[k,v]);put("app","ObuzGym");put("kind","offline");put("schema_version",String(1));put("last_backup","");
  DB.run("INSERT OR REPLACE INTO meta(key,value) VALUES('app_version',?)",[VERSION])},
 hasProfile(){return !!C.one("SELECT 1 FROM users WHERE id=?",[UID])},
 markBackup(){DB.run("INSERT OR REPLACE INTO meta(key,value) VALUES('last_backup',?)",[now()])},
 validate(db){// controlla un database ricevuto da un backup prima di usarlo
  const one=(s)=>{try{const r=db.exec(s);return r.length?r[0].values[0][0]:null}catch(e){return null}};
  if(one("PRAGMA integrity_check")!=="ok")return "Il file di backup è danneggiato";
  if(one("SELECT value FROM meta WHERE key='app'")!=="ObuzGym"||one("SELECT value FROM meta WHERE key='kind'")!=="offline")return "Il file non è un backup di ObuzGym";
  if(+one("SELECT value FROM meta WHERE key='schema_version'")>1)return "Backup creato con una versione più recente di ObuzGym: aggiorna l'app";
  for(const t of ["users","exercises","plans","plan_days","plan_items","sessions","session_items","set_logs","drop_logs","bodyweight"])if(one(`SELECT COUNT(*) FROM ${t}`)===null)return "Il backup è incompleto";
  if(!one("SELECT COUNT(*) FROM users WHERE id=1"))return "Il backup non contiene un profilo";return null},
 _internal:{C,nameKey,seqRatio,pround,fnum,num,cleanPlan,comparable,copyPreview,M}};
function OBUZ_SCHEMA_REF(){return (typeof OBUZ_SCHEMA!=="undefined")?OBUZ_SCHEMA:root.OBUZ_SCHEMA}
if(typeof module!=="undefined")module.exports=Engine;else root.Engine=Engine;
})(typeof window!=="undefined"?window:globalThis);

/* ObuzGym Offline - profile.js
   Primo avvio, profilo, peso corporeo, backup completo e ripristino. */
"use strict";
function profileFields(p){return `<label>Data di nascita (facoltativa)</label><input id="pfBorn" type="date" min="1900-01-01" value="${esc(p.birth_date||"")}">
 <label>Sesso (facoltativo)</label><select id="pfSex"><option value="">Preferisco non indicarlo</option><option value="m" ${p.sex==="m"?"selected":""}>Uomo</option><option value="f" ${p.sex==="f"?"selected":""}>Donna</option></select>
 <input type="hidden" id="pfAv" value="${esc(p.avatar||"auto")}">`}
const profileInput=()=>({birth_date:$("#pfBorn").value||null,sex:$("#pfSex").value||null,avatar:$("#pfAv").value});
async function doSetup(){try{ME=await api("POST","/api/setup",{name:$("#n").value,bodyweight:$("#bw").value,...profileInput()});toast("Benvenuto "+ME.name+"!");go("home")}catch(e){toast(e.message)}}
async function saveProfile(){try{await api("PUT","/api/profile",{name:$("#pfName").value,...profileInput()});ME=await api("GET","/api/me");toast("Profilo aggiornato");go("profile",null,true)}catch(e){toast(e.message)}}
async function addBw(){try{await api("POST","/api/bodyweight",{kg:$("#bw").value});toast("Peso salvato");ME=await api("GET","/api/me");go("profile",null,true)}catch(e){toast(e.message)}}
async function backupNow(){try{const r=await Store.backup();ME=await api("GET","/api/me");
  toast(r==="aborted"?"Backup annullato":r==="shared"?"Backup pronto: salvalo su Drive, email o PC":"Backup scaricato: tienilo fuori dal telefono");if(V==="home"||V==="profile")go(V,null,true)}
 catch(e){toast("Backup non riuscito: "+e.message)}}
async function restorePick(first){const f=await Store.pickFile();if(!f)return;let bytes,info;
 try{bytes=await Store.readBytes(f);info=Store.inspect(bytes)}catch(e){return toast(e.message)}
 const desc=`<b>${esc(info.name)}</b><div class="mut" style="margin-top:6px">${info.sessions} allenamenti · ${info.sets} serie · ${info.plans} schede${info.last?` · ultimo allenamento ${fd(info.last)}/${info.last.slice(0,4)}`:""}${info.from?`<br>Origine: ${esc(info.from)}`:""}</div>`;
 const msg=first?`Ripristinare questo backup?<div style="margin-top:8px">${desc}</div>`:
  `Sostituire <b>tutti i dati di questo telefono</b> con questo backup?<div style="margin-top:8px">${desc}</div><div class="mut" style="margin-top:8px">I dati attuali vengono sostituiti. Se ti servono, salva prima un backup.</div>`;
 if(!await ask(msg,[{t:first?"Ripristina":"Sostituisci i dati",cls:first?"":"red",v:1},{t:"Annulla",cls:"sec",v:0}]))return;
 try{await Store.restore(bytes);clearRest();W=null;D=null;ME=await api("GET","/api/me");toast("Backup ripristinato: ciao "+ME.name+"!");go("home")}catch(e){toast(e.message)}}

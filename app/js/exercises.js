/* ObuzGym - exercises.js (Foundation F4)
   "I miei esercizi": catalogo personale, collegamenti (sinonimi) reversibili, suggerimenti,
   storico unificato. Si aggancia alla Home e all'editor senza modificarne i file.
   3.1: ripartizione muscolare in Modifica (D), elimina / ripristina esercizi (H). */
"use strict";
(function(){
const EQ=["Bilanciere","Manubri","Macchina","Cavi","Corpo libero","Kettlebell","Elastici","Altro"];
const EXU={q:"",sel:null,edit:null,cat:null};window.EXU=EXU;
const stat=s=>s&&s.sets?`${s.sets} serie · ${s.sessions} allenamenti · ultima ${fd(s.last)}${s.best?` · max ${fn(s.best)} kg`:""}`:"mai eseguito";

// ---------------- Home: pulsante
const oldHome=Pages.home;
Pages.home=async()=>{const h=await oldHome();const b=`<button class="btn wide sec" onclick="go('exList')">🏷 I miei esercizi</button>`;
 return h.includes('<div class="ver">')?h.replace('<div class="ver">',b+'<div class="ver">'):h+b};

// ---------------- elenco
Pages.exList=async()=>{const d=await api("GET","/api/exercises/catalog");EXU.cat=d;const q=EXU.q.trim().toLowerCase();
 const list=d.exercises.filter(e=>!q||e.name.toLowerCase().includes(q)||e.aliases.some(a=>a.name.toLowerCase().includes(q)));
 const byM={};list.forEach(e=>(byM[e.muscle]=byM[e.muscle]||[]).push(e));
 const sug=d.suggestions.length?`<div class="card" style="border-color:#e0a000"><h3>💡 Possibili esercizi uguali</h3>
  <div class="mut">ObuzGym non unisce mai da solo: decidi tu. Puoi sempre separarli in seguito.</div>
  ${d.suggestions.map((s,i)=>`<div class="card" style="background:var(--card2);margin-top:8px"><b>${esc(s.a.name)}</b> ↔ <b>${esc(s.b.name)}</b>
   <div class="mut">${esc(s.reason)}${s.a.muscle!==s.b.muscle?` · muscoli diversi (${esc(s.a.muscle)} / ${esc(s.b.muscle)})`:""}</div>
   <button class="btn sm" onclick="exuMerge(${s.b.id},${s.a.id})">Unisci in «${esc(s.a.name)}»</button><button class="btn sm" onclick="exuMerge(${s.a.id},${s.b.id})">Unisci in «${esc(s.b.name)}»</button>
   <button class="btn sm sec" onclick="exuIgnore(${s.a.id},${s.b.id})">Sono diversi</button></div>`).join("")}</div>`:"";
 return hdr("I miei esercizi","home")+sug+`<div class="card"><label>Cerca</label><input id="exuQ" value="${esc(EXU.q)}" placeholder="es. panca" oninput="EXU.q=this.value" onkeydown="if(event.key==='Enter')go('exList',null,true)">
  <div class="mut" style="margin-top:6px">${d.exercises.length} esercizi principali · ${d.exercises.reduce((n,e)=>n+e.aliases.length,0)} collegati</div></div>`+
 (list.length?Object.keys(byM).sort().map(m=>`<h3>${esc(m)}</h3>`+byM[m].map(e=>`<div class="card" id="exu${e.id}"><div class="big" style="font-size:18px">${esc(e.name)}</div>
  <div>${e.fundamental?`<span class="pill">★ ${esc(e.fundamental)}</span>`:""}${e.equipment?`<span class="pill gr">${esc(e.equipment)}</span>`:""}${(e.split||[]).length>1?e.split.map(x=>`<span class="pill gr">${esc(x[0])} ${x[1]}%</span>`).join(""):""}</div>
  <div class="mut" style="margin-top:4px">${stat(e.aliases.length?e.group:e.own)}</div>
  ${e.aliases.map(a=>`<div class="row" style="margin-top:6px;align-items:center"><span>↳ <b>${esc(a.name)}</b> <span class="mut">${stat(a.stats)}</span></span>
   <button class="btn sm sec" style="flex:0" onclick="exuSplit(${a.id},'${esc(a.name).replace(/'/g,"")}')">Separa</button></div>`).join("")}
  <button class="btn sm" onclick="go('exHist',${e.id})">Storico</button><button class="btn sm sec" onclick="exuEdit(${e.id})">Modifica</button><button class="btn sm sec" onclick="exuPickTarget(${e.id})">Unisci a…</button><button class="btn sm red" onclick="exuDelete(${e.id})">Elimina</button></div>`).join("")).join("")
 :`<div class="card mut">${q?"Nessun esercizio trovato.":"Nessun esercizio: crea una scheda per iniziare."}</div>`)+
 (d.deleted&&d.deleted.length?`<details class="card"><summary>Esercizi eliminati (${d.deleted.length})</summary><div class="mut" style="margin:6px 0">Non compaiono nell'elenco e nei suggerimenti, ma restano nelle schede e in tutti i progressi.</div>
  ${d.deleted.map(x=>`<div class="row" style="margin-top:6px;align-items:center"><span><b>${esc(x.name)}</b> <span class="mut">${esc(x.muscle)} · ${stat(x.stats)}</span></span><button class="btn sm sec" style="flex:0" onclick="exuRestore(${x.id})">Ripristina</button></div>`).join("")}</details>`:"")};
window.exuDelete=async id=>{const e=findEx(id);if(!e)return;
 if(!await ask(`Eliminare <b>${esc(e.name)}</b> da "I miei esercizi"?<div class="mut" style="margin-top:8px">Resta nelle schede (con l'etichetta "esercizio eliminato") e in progressi, record e recap. Potrai ripristinarlo in fondo alla pagina.</div>`,[{t:"Elimina",cls:"red",v:1},{t:"Annulla",cls:"sec",v:0}]))return;
 const run=async b=>{await api("POST",`/api/exercises/${id}/delete`,b);toast(`${e.name} eliminato`);go("exList",null,true)};
 try{await run({})}catch(x){if(x.message==="auth")return;if(!/collegati/.test(x.message))return toast(x.message);
  const c=await ask(`${esc(x.message)}`,[{t:"Elimina anche i collegati",cls:"red",v:"delete"},{t:"Separali e tienili",v:"split"},{t:"Annulla",cls:"sec",v:0}]);
  if(c)try{await run({aliases:c})}catch(y){if(y.message!=="auth")toast(y.message)}}};
window.exuRestore=async id=>{try{await api("POST",`/api/exercises/${id}/restore`);toast("Esercizio ripristinato");go("exList",null,true)}catch(x){if(x.message!=="auth")toast(x.message)}};

// ---------------- storico unificato
Pages.exHist=async id=>{const d=await api("GET",`/api/exercises/${id}/history`),r=d.root,al=d.members.filter(m=>m.id!==r.id);
 const best=Math.max(0,...d.history.map(h=>h.best));
 return hdr(r.name,"exList")+`<div class="card"><div>${r.fundamental?`<span class="pill">★ ${esc(r.fundamental)}</span>`:""}<span class="pill gr">${esc(r.muscle)}</span>${r.equipment?`<span class="pill gr">${esc(r.equipment)}</span>`:""}</div>
  ${al.length?`<div class="mut" style="margin-top:6px">Include anche: ${al.map(a=>esc(a.name)).join(", ")}</div>`:""}
  <div class="mut" style="margin-top:6px">${d.history.length} allenamenti${best?` · carico massimo ${fn(best)} kg`:""}</div></div>`+
 (d.history.length?`<div class="card" style="padding:6px"><div class="tbl"><table><tr><th>Data</th><th>Esercizio</th><th>Serie</th><th>Scheda</th></tr>
  ${d.history.map(h=>`<tr><td>${fd(h.date)}</td><td class="ex">${esc(h.name)}${h.exercise_id!==r.id?' <span class="pill gr">collegato</span>':""}</td><td style="text-align:left;white-space:normal">${esc(h.text)}</td><td class="mut">${esc(h.plan)}</td></tr>`).join("")}</table></div></div>`
  :`<div class="card mut">Nessun allenamento registrato.</div>`)};

// ---------------- azioni
const findEx=id=>{for(const e of EXU.cat.exercises){if(e.id===id)return e;for(const a of e.aliases)if(a.id===id)return a}return null};
window.exuMerge=async(src,tgt)=>{const s=findEx(src),t=findEx(tgt);if(!s||!t)return;
 const warn=s.muscle!==t.muscle?`<div class="mut" style="margin-top:8px">⚠ Muscoli diversi: nelle statistiche verrà usato <b>${esc(t.muscle)}</b>.</div>`:"";
 if(!await ask(`Unire <b>${esc(s.name)}</b> in <b>${esc(t.name)}</b>?<div class="mut" style="margin-top:8px">Lo storico di ${esc(s.name)} verrà mostrato insieme a ${esc(t.name)} e i pesi saranno proposti da entrambi. Nessun allenamento viene modificato e potrai separarli quando vuoi.</div>${warn}`,[{t:"Unisci",v:1},{t:"Annulla",cls:"sec",v:0}]))return;
 try{await api("POST",`/api/exercises/${src}/merge`,{target_id:tgt});toast(`${s.name} unito a ${t.name}`);go("exList",null,true)}catch(e){if(e.message!=="auth")toast(e.message)}};
window.exuSplit=async(id,name)=>{if(!await ask(`Separare <b>${esc(name)}</b>?<div class="mut" style="margin-top:8px">Tornerà un esercizio indipendente con il suo storico.</div>`,[{t:"Separa",v:1},{t:"Annulla",cls:"sec",v:0}]))return;
 try{await api("POST",`/api/exercises/${id}/split`);toast(`${name} separato`);go("exList",null,true)}catch(e){if(e.message!=="auth")toast(e.message)}};
window.exuIgnore=async(a,b)=>{try{await api("POST","/api/exercises/suggestions/ignore",{a,b});toast("Non verranno più suggeriti");go("exList",null,true)}catch(e){if(e.message!=="auth")toast(e.message)}};
window.exuPickTarget=async id=>{const s=findEx(id);if(!s)return;
 const others=EXU.cat.exercises.filter(e=>e.id!==id).sort((a,b)=>(b.muscle===s.muscle)-(a.muscle===s.muscle)||a.name.localeCompare(b.name));
 if(!others.length)return toast("Non ci sono altri esercizi");EXU.sel=String(others[0].id);
 const v=await ask(`Unire <b>${esc(s.name)}</b> a quale esercizio?<select style="margin-top:10px" onchange="EXU.sel=this.value">${others.map(e=>`<option value="${e.id}">${esc(e.name)} (${esc(e.muscle)})</option>`).join("")}</select>`,[{t:"Continua",v:1},{t:"Annulla",cls:"sec",v:0}]);
 if(v)exuMerge(id,+EXU.sel)};
window.exuEdit=async id=>{const e=findEx(id);if(!e)return;EXU.edit={muscle:e.muscle,fundamental:e.fundamental||"",equipment:e.equipment||"",split:(e.split||[[e.muscle,100]]).map(x=>x.slice())};const d=EXU.cat;
 const v=await ask(`<b>${esc(e.name)}</b>
  <label>Muscolo principale</label><select onchange="EXU.edit.muscle=this.value;spSync(EXU.edit);spRedraw('xedit')">${d.muscles.map(m=>`<option ${m===e.muscle?"selected":""}>${esc(m)}</option>`).join("")}</select>
  <label>Fondamentale</label><select onchange="EXU.edit.fundamental=this.value"><option value="">Nessuno</option>${d.fundamentals.map(f=>`<option ${f===e.fundamental?"selected":""}>${esc(f)}</option>`).join("")}</select>
  <label>Attrezzatura (facoltativa)</label><select onchange="EXU.edit.equipment=this.value"><option value="">—</option>${d.equipment.map(q=>`<option ${q===e.equipment?"selected":""}>${esc(q)}</option>`).join("")}</select>
  ${typeof splitBlock==="function"?splitBlock(EXU.edit,"xedit"):""}`,
  [{t:"Salva",v:1},{t:"Annulla",cls:"sec",v:0}]);
 if(!v)return;try{await api("PUT",`/api/exercises/${id}`,{muscle:EXU.edit.muscle,fundamental:EXU.edit.fundamental||null,equipment:EXU.edit.equipment||null,split:spSync(EXU.edit)});toast("Esercizio aggiornato");go("exList",null,true)}catch(x){if(x.message!=="auth")toast(x.message)}};

// ---------------- editor schede: suggerimento discreto se il nome somiglia a un esercizio esistente
if(typeof window.pickEx==="function"){const origPick=window.pickEx;
 window.pickEx=function(di,ii,v){origPick(di,ii,v);const name=String(v||"").trim();
  if(name.length<3||(typeof EX!=="undefined"&&EX.some(e=>e.name.toLowerCase()===name.toLowerCase())))return;
  const it=D&&D.days[di]&&D.days[di].items[ii];if(!it)return;
  api("GET","/api/exercises/similar?"+new URLSearchParams({name,muscle:it.muscle||""})).then(l=>{
   const box=document.getElementById("ex"+ii),inp=box&&box.querySelector('input[list="exlist"]');if(!inp||!l.length||inp.value.trim()!==name)return;
   const old=box.querySelector(".exuHint");if(old)old.remove();const s=l[0],h=document.createElement("div");h.className="exuHint mut";h.style.cssText="margin-top:6px";
   if(s.deleted){h.innerHTML=`Esiste un <b>esercizio eliminato</b> con questo nome (<b>${esc(s.name)}</b>): vuoi ripristinarlo? Lo storico resta unito. <button type="button" class="btn sm sec" style="margin:0 0 0 4px">Ripristina</button>`;
    h.querySelector("button").onclick=async()=>{try{await api("POST",`/api/exercises/${s.id}/restore`);await loadEX();toast("Esercizio ripristinato");origPick(di,ii,s.name)}catch(x){toast(x.message)}}}
   else{h.innerHTML=`Esiste già <b>${esc(s.name)}</b> (${esc(s.reason.toLowerCase())}). <button type="button" class="btn sm sec" style="margin:0 0 0 4px">Usa questo</button>`;
    h.querySelector("button").onclick=()=>{it.name=s.name;origPick(di,ii,s.name)}}
   inp.insertAdjacentElement("afterend",h)}).catch(()=>{})}}
})();

/* ObuzGym - workout.js
   Schermata di allenamento: serie, controlli, indicazioni. */
"use strict";
function buildW(x){const items=x.items,blocks=[];items.forEach((it,k)=>{const b=blocks[blocks.length-1];if(it.group&&b&&items[b[0]].group===it.group)b.push(k);else blocks.push([k])});
 const data=items.map(it=>{const lg=x.logs[it.id]||{},pf=x.prefill[it.id]||{sets:[]},nd=it.drop||0;
  return{sets:Array.from({length:it.sets},(_,j)=>{const L=lg[j+1],p=pf.sets.length?(pf.sets[j]||pf.sets[pf.sets.length-1]):null;
   if(L)return{kg:inval(L.kg??(it.bw?0:"")),reps:inval(L.reps),ok:L.done==1,preK:false,preR:false,drops:Array.from({length:nd},(_,q)=>({kg:inval(L.drops[q]?.kg),reps:inval(L.drops[q]?.reps),pre:false}))};
   const k0=p&&p.kg!=null?p.kg:(it.bw?0:"");
   return{kg:inval(k0),reps:it.failure?"":String(it.reps),ok:null,preK:k0!=="",preR:!it.failure,drops:Array.from({length:nd},(_,q)=>{const pk=p&&p.drops&&p.drops[q]?p.drops[q].kg:"";return{kg:inval(pk),reps:it.failure?"":String((it.dropReps&&it.dropReps[q])||it.reps),pre:true}})}})}});
 let i=blocks.findIndex(b=>!b.every(k=>data[k].sets.every(s=>s.ok!==null)));if(i<0)i=blocks.length-1;
 W={session:x.session,items,blocks,data,prefill:x.prefill,i}}
async function startW(pid,day){try{buildW(await api("POST","/api/sessions",{plan_id:pid,day_idx:day}));clearRest();go("workout")}catch(e){if(e.message!=="auth")toast(e.message)}}
async function resumeW(){try{const d=await api("GET","/api/sessions/active");if(!d){toast("Nessun allenamento in corso");return go("plans")}buildW(d);go("workout")}catch(e){if(e.message!=="auth")toast(e.message)}}
async function closeW(sid){if(!await ask("Chiudere l'allenamento in corso? Vengono salvate solo le serie già segnate con ✓ o ✕.",[{t:"Chiudi e salva",v:1},{t:"Annulla",cls:"sec",v:0}]))return;
 try{const r=await api("POST",`/api/sessions/${sid}/finish`);clearRest();toast(r.saved?"Allenamento salvato":"Nessuna serie segnata: allenamento non salvato");go("plan",r.plan_id)}catch(e){toast(e.message)}}
function curKey(b){const mx=Math.max(...b.map(k=>W.items[k].sets));for(let j=0;j<mx;j++)for(const k of b){const s=W.data[k].sets[j];if(s&&s.ok===null)return k+"_"+j}return null}
const intentTxt={up:"↑ Aumenta",same:"= Mantieni",down:"↓ Diminuisci"};
function lastLine(it){const pf=W.prefill[it.id]||{sets:[]};if(!pf.sets.length)return `<div class="last">Prima volta: nessun dato precedente.</div>`;
 const t=pf.sets.map(s=>(it.bw?(s.kg?`+${fn(s.kg)}`:"CL"):`${fn(s.kg)} kg`)+` × ${s.reps}`).join(" · ");
 // 3.1 (A): avviso se le ripetizioni previste sono diverse da quelle che facevi (es. 3x8 -> 3x12)
 const rs=pf.sets.map(s=>s.reps).filter(Boolean),last=rs.length?rs.sort((a,b)=>rs.filter(v=>v===b).length-rs.filter(v=>v===a).length)[0]:null;
 const warn=last&&!it.failure&&Math.abs(last-it.reps)>=3?`<br><span style="color:#f0a43a">⚠ Ripetizioni diverse dall'ultima volta (${last} → ${it.reps}): ${it.reps>last?"il peso andrà probabilmente ridotto":"potresti aumentare il peso"}. Il peso proposto resta un riferimento.</span>`:"";
 return `<div class="last">Ultima volta${pf.date?" ("+fd(pf.date)+")":""}: <b>${t}</b>${pf.intent?`<br>Avevi indicato: <b>${intentTxt[pf.intent]}</b>`:""}${warn}</div>`}
function workoutHtml(){const b=W.blocks[W.i],done=b.every(k=>W.data[k].sets.every(s=>s.ok!==null)),ck=curKey(b);
 return `<div class="top"><button class="back" onclick="go('plan',${W.session.plan_id})">‹ Esci</button><b>${esc(W.session.day_name)} · ${W.i+1}/${W.blocks.length}</b><button class="back" onclick="editPlan(${W.session.plan_id},true)">✎ Modifica</button></div>
 <div class="${b.length>1?"ssbar":""}">${b.length>1?`<div class="mut" style="margin-bottom:6px">🔗 SUPERSERIE: alterna gli esercizi${W.items[b[0]].rest?` · recupero ${W.items[b[0]].rest} s dopo ogni giro`:""}</div>`:""}${b.map(k=>exCard(k,b,ck)).join("")}</div>
 <div class="row"><button class="btn sec" ${W.i===0?"disabled":""} onclick="W.i--;go('workout')">‹ Precedente</button>${W.i<W.blocks.length-1?`<button class="btn ${done?"":"sec"}" onclick="nextB()">Successivo ›</button>`:`<button class="btn ${done?"":"sec"}" onclick="endW()">Termina allenamento</button>`}</div>`}
function exCard(k,b,ck){const it=W.items[k],e=W.data[k],L=b.length>1?String.fromCharCode(65+b.indexOf(k)):"";
 return `<div class="excard"><div class="big">${esc(it.name)}</div><div class="mut">${it.failure?`${it.sets} serie a sfinimento (target indicativo ${it.reps})`:`Target ${it.sets} × ${it.reps}`}${it.rest&&b.length===1?` · recupero ${it.rest} s`:""} · ${esc(it.muscle)}</div><div>${pills(it)}</div>${lastLine(it)}
 <div class="srow hdr"><span></span><span>${it.bw?"ZAVORRA (kg)":"PESO (kg)"}</span><span>RIPETIZIONI</span><span>FATTA</span><span>NO</span></div>
 ${e.sets.map((s,j)=>{const cls=s.ok===true?"ok":s.ok===false?"ko":ck===k+"_"+j?"cur":"";
  return `<div class="srow ${cls}"><div class="slab">${L?L+(j+1):"Serie "+(j+1)}</div>
  <label class="fld"><input class="${s.preK?"pre":""}" inputmode="decimal" value="${esc(s.kg)}" placeholder="–" aria-label="Peso serie ${j+1}" oninput="inp(${k},${j},null,'kg',this)" onchange="chg(${k},${j})" onfocus="this.select()"><span>kg</span></label>
  <label class="fld"><input class="${s.preR?"pre":""}" inputmode="numeric" value="${esc(s.reps)}" placeholder="${it.failure?"rip?":"–"}" aria-label="Ripetizioni serie ${j+1}" oninput="inp(${k},${j},null,'reps',this)" onchange="chg(${k},${j})" onfocus="this.select()"><span>rip</span></label>
  <button class="chk ${s.ok===true?"on":""}" onclick="mark(${k},${j},true)" aria-label="Serie fatta">✓</button><button class="chk x ${s.ok===false?"on":""}" onclick="mark(${k},${j},false)" aria-label="Serie non fatta">✕</button></div>
  ${s.drops.map((x,q)=>`<div class="srow drop ${s.ok===true?"ok":s.ok===false?"ko":""}"><div class="slab">↘ Calo ${q+1}</div>
  <label class="fld"><input class="${x.pre&&x.kg!==""?"pre":""}" inputmode="decimal" value="${esc(x.kg)}" placeholder="–" oninput="inp(${k},${j},${q},'kg',this)" onchange="chg(${k},${j})" onfocus="this.select()"><span>kg</span></label>
  <label class="fld"><input class="${x.pre?"pre":""}" inputmode="numeric" value="${esc(x.reps)}" placeholder="rip?" oninput="inp(${k},${j},${q},'reps',this)" onchange="chg(${k},${j})" onfocus="this.select()"><span>rip</span></label><span></span><span></span></div>`).join("")}`}).join("")}
 <div class="mut" style="margin-top:12px">Prossima volta per questo esercizio:</div>
 <div class="intent">${["down","same","up"].map(v=>`<button class="${(it.intent||"same")===v?"on":""}" onclick="setIntent(${k},'${v}')">${intentTxt[v]}</button>`).join("")}</div></div>`}
function inp(k,j,q,f,el){const s=W.data[k].sets[j];if(q==null){s[f]=el.value;if(f==="kg")s.preK=false;else s.preR=false}else{s.drops[q][f]=el.value;s.drops[q].pre=false}el.classList.remove("pre")}
async function chg(k,j){if(W.data[k].sets[j].ok!==null){try{await save(k,j)}catch(e){if(e.message!=="auth")toast("NON salvato: "+e.message)}}}
function payload(k,j){const it=W.items[k],s=W.data[k].sets[j],n=v=>{const x=pnum(v);return isNaN(x)?null:x};
 return{session_item_id:it.id,set_no:j+1,kg:it.bw&&String(s.kg).trim()===""?0:n(s.kg),reps:n(s.reps),done:s.ok===null?null:(s.ok?1:0),drops:s.drops.map(x=>({kg:it.bw&&String(x.kg).trim()===""?0:n(x.kg),reps:n(x.reps)}))}}
const save=(k,j)=>api("PUT",`/api/sessions/${W.session.id}/set`,payload(k,j));
function checkSet(k,j){const it=W.items[k],s=W.data[k].sets[j];const kgv=it.bw&&String(s.kg).trim()===""?0:pnum(s.kg),rp=pnum(s.reps);
 if(isNaN(kgv)||kgv<0)return{err:it.bw?"Zavorra non valida":"Inserisci i kg della serie"};
 if(!Number.isInteger(rp)||rp<1)return{err:"Inserisci le ripetizioni fatte (numero intero)"};
 for(const x of s.drops){const dk=it.bw&&String(x.kg).trim()===""?0:pnum(x.kg),dr=pnum(x.reps);if(isNaN(dk)||dk<0)return{err:"Inserisci i kg di ogni calo"};if(!Number.isInteger(dr)||dr<0)return{err:"Inserisci le ripetizioni di ogni calo"}}
 const pf=W.prefill[it.id]||{sets:[]},p=pf.sets.length?(pf.sets[j]||pf.sets[pf.sets.length-1]):null,w=[];
 if(!it.bw){if(p&&p.kg>0){if(kgv>Math.max(p.kg*1.6,p.kg+20)||kgv<Math.min(p.kg*0.4,p.kg-15))w.push(`<b>${fn(kgv)} kg</b> (l'ultima volta ${fn(p.kg)} kg)`)}else if(kgv>300)w.push(`<b>${fn(kgv)} kg</b>`)}else if(kgv>100)w.push(`zavorra <b>${fn(kgv)} kg</b>`);
 const ref=it.failure&&p?Math.max(p.reps||0,it.reps):it.reps;if(rp>Math.max(ref*2.5,ref+15))w.push(`<b>${rp} ripetizioni</b> (target ${it.reps})`);
 return{warn:w}}
async function mark(k,j,v){const s=W.data[k].sets[j],prev=s.ok,nv=prev===v?null:v;
 if(nv===true){const c=checkSet(k,j);if(c.err)return toast(c.err);if(c.warn.length&&!await ask("Controlla i valori: "+c.warn.join(" e ")+". Confermi?",[{t:"Sì, confermo",v:1},{t:"Correggo",cls:"sec",v:0}]))return;
  s.preK=s.preR=false;s.drops.forEach(x=>x.pre=false)}
 s.ok=nv;go("workout",null,true);
 try{await save(k,j);if(nv===true)maybeRest(k,j)}catch(e){s.ok=prev;go("workout",null,true);if(e.message!=="auth")toast("NON salvato: "+e.message)}}
async function setIntent(k,v){const it=W.items[k],prev=it.intent;it.intent=v;go("workout",null,true);
 try{await api("PUT",`/api/sessions/${W.session.id}/intent`,{session_item_id:it.id,next_load:v})}catch(e){it.intent=prev;go("workout",null,true);if(e.message!=="auth")toast(e.message)}}
function blockDone(){return W.blocks[W.i].every(k=>W.data[k].sets.every(s=>s.ok!==null))}
function nextB(){if(!blockDone())return toast("Segna ogni serie con ✓ o ✕ prima di andare avanti");W.i++;go("workout")}
async function endW(){if(!blockDone())return toast("Segna ogni serie con ✓ o ✕ prima di terminare");
 if(W.blocks.some(b=>!b.every(k=>W.data[k].sets.every(s=>s.ok!==null))))return toast("Ci sono esercizi precedenti con serie non segnate");
 try{const r=await api("POST",`/api/sessions/${W.session.id}/finish`);clearRest();W=null;toast(r.saved?"Allenamento salvato 💪":"Allenamento non salvato");go("plan",r.plan_id)}catch(e){if(e.message!=="auth")toast(e.message)}}

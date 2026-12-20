/* ObuzGym - editor.js
   Creazione e modifica delle schede.
   3.1 (blocco D): muscolo principale + fino a 2 secondari con le percentuali (barra con cursori). */
"use strict";
async function loadEX(){try{EX=await api("GET","/api/exercises")}catch(e){EX=[]}}
async function newPlan(){await loadEX();D={edit:false,name:"",days:[{name:"",items:[]}],open:0,openEx:null};go("editor")}
async function editPlan(id,live=false){try{await loadEX();const s=await api("GET","/api/plans/"+id);
 D={edit:true,live,id,tag:s.tag,name:s.name,open:0,openEx:null,days:s.dayItems.map((items,i)=>({name:/^Allenamento \d+$/.test(s.dayNames[i])?"":s.dayNames[i],items:items.map(i=>({id:i.id,name:i.name,muscle:i.muscle,fundamental:i.fundamental,sets:i.sets,reps:i.reps,rest:i.rest,iso:i.iso,neg:i.neg,drop:i.drop,dropReps:i.dropReps||[],bw:i.bw,failure:i.failure,group:i.group,split:i.split}))}))};go("editor")}catch(e){toast(e.message)}}
function editorBack(){if(D&&D.live)return resumeW();go(D&&D.edit?"plan":"plans",D&&D.edit?D.id:null)}
function editorHtml(){const d=D;
 return `<div class="top"><button class="back" onclick="editorBack()">‹ Indietro</button><b>${d.edit?"Modifica scheda":"Nuova scheda"}</b><span style="width:62px"></span></div>
 <div class="card"><label>Nome scheda</label><input value="${esc(d.name)}" oninput="D.name=this.value" placeholder="es. Push Pull Legs">
 <label>Numero di allenamenti</label><select onchange="setDays(+this.value)">${[1,2,3,4,5,6,7].map(n=>`<option ${n==d.days.length?"selected":""}>${n}</option>`).join("")}</select>
 ${d.edit?`<div class="mut" style="margin-top:8px">Salvando le modifiche nasce una <b>nuova scheda con un nuovo tag</b>. ${esc(d.tag)} resta nello storico.</div>`:""}</div>
 <datalist id="exlist">${EX.map(e=>`<option value="${esc(e.name)}">`).join("")}</datalist>
 ${d.days.map((day,di)=>`<div class="card" id="day${di}"><button class="acc" onclick="openDay(${di})"><span>${d.open===di?"▾":"▸"} ${esc(dayName(day.name,di))}</span><span class="mut">${day.items.length} esercizi</span></button>
  ${d.open===di?`<label>Nome allenamento</label><input value="${esc(day.name)}" placeholder="Allenamento ${di+1}" oninput="D.days[${di}].name=this.value" maxlength="40">
  ${day.items.map((it,ii)=>d.openEx===ii?exForm(it,di,ii,day):exRow(it,ii)).join("")}
  <button class="btn wide sec" onclick="addEx(${di})">+ Aggiungi esercizio</button>`:""}</div>`).join("")}
 <div class="sticky"><button class="btn wide" onclick="savePlan()">💾 Salva scheda</button></div>`}
function exRow(it,ii){return `<button class="exrow ${it.group?"ss":""}" id="ex${ii}" onclick="openEx(${ii})"><b>${ii+1}. ${esc(it.name||"Nuovo esercizio")}</b><br><span class="mut">${target(it)} · ${esc(it.muscle)}${it.group?" · 🔗 "+it.group:""}</span></button>`}
function exForm(it,di,ii,day){const I=`D.days[${di}].items[${ii}]`,nx=day.items[ii+1],head=!it.group||day.items.find(z=>z.group===it.group)===it;
 return `<div class="exform" id="ex${ii}"><div class="row"><b>${ii+1}. ${esc(it.name||"Nuovo esercizio")}</b><button class="btn sm sec" style="flex:0" onclick="openEx(null)">Chiudi ✓</button></div>
 ${it.group?`<div class="mut" style="margin-top:6px">🔗 Superserie ${it.group}</div>`:""}
 <label>Nome esercizio</label><input value="${esc(it.name)}" list="exlist" autocomplete="off" oninput="${I}.name=this.value" onchange="pickEx(${di},${ii},this.value)" placeholder="es. Panca piana">
 <div class="row"><div><label>Muscolo principale</label><select onchange="setMus(${di},${ii},this.value)">${MUS.map(m=>`<option ${m===it.muscle?"selected":""}>${m}</option>`).join("")}</select></div>
 <div><label>Fondamentale</label><select onchange="${I}.fundamental=this.value||null">${FUN.map(f=>`<option value="${f}" ${f===(it.fundamental||"")?"selected":""}>${f||"Nessuno"}</option>`).join("")}</select></div></div>
 ${splitBlock(it,"e"+di+"_"+ii)}
 <div class="row"><div><label>Serie</label><input type="number" inputmode="numeric" value="${it.sets}" ${head?"":"disabled"} oninput="${I}.sets=+this.value;syncGroup(${di},${ii})"></div>
 <div><label>${it.failure?"Rip. indicative":"Ripetizioni"}</label><input type="number" inputmode="numeric" value="${it.reps}" oninput="${I}.reps=+this.value"></div>
 <div><label>Recupero (s)</label>${head?`<input type="number" inputmode="numeric" value="${it.rest??""}" placeholder="es. 90" oninput="${I}.rest=this.value===''?null:+this.value;syncGroup(${di},${ii})">`:`<div class="mut" style="padding-top:12px">${it.rest??0} s (dal 1° della superserie)</div>`}</div></div>
 <div class="flags">${[["failure","A sfinimento"],["iso","Isometria"],["neg","Negativa"],["drop","Dropset"],["bw","Corpo libero"]].map(([k,t])=>`<div class="flag ${it[k]?"on":""}" onclick="tg(${di},${ii},'${k}')">${it[k]?"☑":"☐"} ${t}</div>`).join("")}</div>
 ${it.iso||it.neg?`<div class="row">${it.iso?`<div><label>Isometria: secondi</label><input type="number" inputmode="numeric" value="${it.iso}" oninput="${I}.iso=+this.value||1"></div>`:""}${it.neg?`<div><label>Negativa: secondi</label><input type="number" inputmode="numeric" value="${it.neg}" oninput="${I}.neg=+this.value||1"></div>`:""}</div>`:""}
 ${it.drop?`<label>Dropset: numero di cali per serie</label><input type="number" inputmode="numeric" value="${it.drop}" onchange="setDrop(${di},${ii},+this.value)">
  <div class="row" style="flex-wrap:wrap">${it.dropReps.map((r,xi)=>`<div style="flex:0 0 74px"><label>↘ Calo ${xi+1}</label><input type="number" inputmode="numeric" value="${r}" oninput="${I}.dropReps[${xi}]=+this.value||0"></div>`).join("")}</div>`:""}
 ${it.bw?`<div class="mut" style="margin-top:8px">Il carico conteggiato sarà il peso corporeo del giorno + eventuale zavorra.</div>`:""}
 <div style="margin-top:10px"><button class="btn sm sec" ${ii===0?"disabled":""} onclick="moveEx(${di},${ii},-1)">↑ Su</button><button class="btn sm sec" ${!nx?"disabled":""} onclick="moveEx(${di},${ii},1)">↓ Giù</button>
 ${nx?`<button class="btn sm sec" onclick="unisci(${di},${ii})">${it.group&&it.group===nx.group?"Separa dal successivo":"🔗 Unisci col successivo"}</button>`:""}<button class="btn sm red" onclick="delEx(${di},${ii})">Elimina</button></div></div>`}
function focusEl(id){AFTER=()=>{const e=document.getElementById(id);if(e)e.scrollIntoView({block:"start",behavior:"instant"})}}
async function redrawFocus(id){await go(V,P,true);const e=document.getElementById(id);if(e){const r=e.getBoundingClientRect();if(r.top<0||r.top>innerHeight*0.6)scrollBy(0,r.top-70)}}
function openDay(di){D.open=D.open===di?-1:di;D.openEx=null;redrawFocus("day"+di)}
function openEx(ii){D.openEx=ii;if(ii==null)return redrawFocus("day"+D.open);redrawFocus("ex"+ii)}
function setDays(n){while(D.days.length<n)D.days.push({name:"",items:[]});D.days.length=n;if(D.open>=n)D.open=n-1;draw()}
function addEx(di){const day=D.days[di];day.items.push({id:null,name:"",muscle:"Petto",fundamental:null,sets:3,reps:10,rest:90,iso:null,neg:null,drop:null,dropReps:[],bw:false,failure:false,group:null});D.openEx=day.items.length-1;redrawFocus("ex"+D.openEx)}
function delEx(di,ii){const day=D.days[di];day.items.splice(ii,1);fixGroups(day);D.openEx=null;redrawFocus("day"+di)}
function moveEx(di,ii,dir){const a=D.days[di].items,j=ii+dir;if(j<0||j>=a.length)return;[a[ii],a[j]]=[a[j],a[ii]];fixGroups(D.days[di]);D.openEx=j;redrawFocus("ex"+j)}
function tg(di,ii,k){const it=D.days[di].items[ii];if(it[k]){it[k]=k==="bw"||k==="failure"?false:null;if(k==="drop")it.dropReps=[]}else{if(k==="bw"||k==="failure")it[k]=true;else if(k==="drop"){it.drop=2;it.dropReps=[it.reps,it.reps]}else it[k]=3}draw()}
function setDrop(di,ii,n){const it=D.days[di].items[ii];n=Math.max(1,Math.min(6,n||1));it.drop=n;while(it.dropReps.length<n)it.dropReps.push(it.reps);it.dropReps.length=n;draw()}
function pickEx(di,ii,v){const it=D.days[di].items[ii];const e=EX.find(x=>x.name.toLowerCase()===String(v).trim().toLowerCase());
 if(!e){if(!it.split||it.split.length<2)loadProposal(di,ii);return}
 it.name=e.name;it.muscle=e.muscle;it.fundamental=e.fundamental||null;it.split=e.split||null;draw()}
function setMus(di,ii,v){const it=D.days[di].items[ii];it.muscle=v;spSync(it);draw()}
async function loadProposal(di,ii){const it=D.days[di].items[ii];if(!it||!String(it.name).trim())return;
 try{const r=await api("GET","/api/muscles/proposal?"+new URLSearchParams({name:it.name,muscle:it.muscle}));
  if(r.split&&r.split.length>1&&D&&D.days[di]&&D.days[di].items[ii]===it&&(!it.split||it.split.length<2)){it.muscle=r.split[0][0];it.split=r.split;draw();toast("Muscoli proposti: "+r.split.map(x=>x[0]+" "+x[1]+"%").join(" · "))}}catch(e){}}
function syncGroup(di,ii){const a=D.days[di].items,it=a[ii];if(!it.group)return;a.forEach(z=>{if(z.group===it.group){z.sets=it.sets;z.rest=it.rest}})}
function fixGroups(day){const a=day.items,idx={};a.forEach((z,i)=>{if(z.group)(idx[z.group]=idx[z.group]||[]).push(i)});
 for(const g in idx){const l=idx[g];if(l.length<2||l[l.length-1]-l[0]+1!==l.length)l.forEach(i=>a[i].group=null);else{const r=l.map(i=>a[i].rest).find(v=>v!=null&&v!=="");l.forEach(i=>{a[i].sets=a[l[0]].sets;a[i].rest=r??null})}}}
function unisci(di,ii){const a=D.days[di].items,x=a[ii],y=a[ii+1];
 if(x.group&&x.group===y.group){const g=x.group;for(let j=ii+1;j<a.length&&a[j].group===g;j++)a[j].group=null}
 else{const used=new Set(a.map(z=>z.group).filter(Boolean));let g=x.group;if(!g){g="A";while(used.has(g))g=String.fromCharCode(g.charCodeAt(0)+1)}
  if(y.group&&y.group!==g){const old=y.group;a.forEach(z=>{if(z.group===old)z.group=g})}x.group=g;y.group=g}
 fixGroups(D.days[di]);draw()}
async function savePlan(){const d=D;if(!d.name.trim())return toast("Dai un nome alla scheda");
 for(let i=0;i<d.days.length;i++){const day=d.days[i],lab=dayName(day.name,i);if(!day.items.length)return toast(`${lab}: aggiungi almeno un esercizio`);
  for(const it of day.items){if(!String(it.name).trim())return toast(`${lab}: c'è un esercizio senza nome`);if(!(it.sets>0)||!(it.reps>0))return toast(`${lab}: controlla serie e ripetizioni di ${it.name}`);if(it.rest!=null&&it.rest!==""&&!(+it.rest>=0))return toast(`${lab}: recupero non valido in ${it.name}`)}}
 const body={name:d.name,days:d.days.map(day=>({name:day.name,items:day.items.map(i=>({id:i.id||null,name:i.name,muscle:i.muscle,fundamental:i.fundamental,sets:i.sets,reps:i.reps,rest:i.rest===""?null:i.rest,iso:i.iso,neg:i.neg,drop:i.drop,dropReps:i.drop?i.dropReps:[],bw:!!i.bw,failure:!!i.failure,group:i.group,split:i.split&&i.split.length?i.split:null}))}))};
 try{if(d.edit){const r=await api("PUT","/api/plans/"+d.id,body);toast(r.changed?`Salvata come nuova scheda ${r.tag}`:"Nessuna modifica");D=null;if(d.live)return resumeW();go("plan",r.id)}
  else{body.activate=await ask("Scheda pronta. Vuoi renderla la tua scheda attuale?",[{t:"Salva e attiva",v:true},{t:"Salva soltanto",cls:"sec",v:false}]);const r=await api("POST","/api/plans",body);toast(`Scheda salvata · ${r.tag}`);D=null;go("plan",r.id)}}
 catch(e){if(e.message!=="auth")toast(e.message)}}

// =============================================================== 3.1 (D) ripartizione muscolare
// Componente riusabile: SPL[id] = oggetto con .muscle e .split ([[muscolo,%],...], primo = principale)
const SPL={};
const SPCOL=["#2f7dff","#6fd3ff","#f0a43a"];
function spSync(o){let sp=(o.split&&o.split.length?o.split:[[o.muscle,100]]).filter((x,i)=>i===0||x[0]!==o.muscle);
 sp[0]=[o.muscle,sp[0][1]];const sec=sp.slice(1).reduce((a,x)=>a+x[1],0);sp[0][1]=100-sec;
 if(sp[0][1]<5){sp=sp.slice(0,1);sp[0][1]=100}o.split=sp.length>1?sp:[[o.muscle,100]];return o.split}
function splitBlock(o,id){SPL[id]=o;return `<div id="sp_${id}">${splitInner(id)}</div>`}
function splitInner(id){const o=SPL[id],sp=spSync(o);
 const bar=sp.map((x,j)=>`<div style="width:${x[1]}%;background:${SPCOL[j]};height:100%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#0b0f17;overflow:hidden;white-space:nowrap">${x[1]>=12?esc(x[0])+" "+x[1]+"%":""}</div>`).join("");
 return `<label>Muscoli allenati</label><div id="spb_${id}" style="display:flex;height:22px;border-radius:8px;overflow:hidden;border:1px solid var(--line);margin-top:4px">${bar}</div>
 ${sp.length>1?sp.slice(1).map((x,k)=>{const j=k+1,mx=95-sp.slice(1).reduce((a,y,t)=>a+(t+1===j?0:y[1]),0);
  return `<div class="row" style="margin-top:8px;align-items:center"><select style="flex:0 0 42%" onchange="spMus('${id}',${j},this.value)" aria-label="Muscolo secondario ${j}">${MUS.filter(m=>m===x[0]||!sp.some(y=>y[0]===m)).map(m=>`<option ${m===x[0]?"selected":""}>${m}</option>`).join("")}</select>
  <input type="range" min="5" max="${mx}" step="5" value="${x[1]}" style="flex:1;accent-color:${SPCOL[j]}" oninput="spPct('${id}',${j},this.value,true)" onchange="spPct('${id}',${j},this.value)" aria-label="Percentuale ${esc(x[0])}">
  <b id="spv_${id}_${j}" style="flex:0 0 44px;text-align:right">${x[1]}%</b><button type="button" class="btn sm sec" style="flex:0" onclick="spDel('${id}',${j})" aria-label="Togli ${esc(x[0])}">✕</button></div>`}).join(""):""}
 <div class="mut" style="margin-top:6px">${esc(sp[0][0])} (principale) <b id="spv_${id}_0">${sp[0][1]}%</b>${sp.length<3?` · <a href="#" onclick="spAdd('${id}');return false">+ muscolo secondario</a>`:""}</div>`}
function spRedraw(id){const e=document.getElementById("sp_"+id);if(e)e.innerHTML=splitInner(id)}
function spAdd(id){const o=SPL[id],sp=spSync(o);if(sp.length>=3)return;const free=MUS.find(m=>!sp.some(x=>x[0]===m));
 const v=Math.min(20,sp[0][1]-5);if(v<5)return toast("Il muscolo principale deve restare almeno al 5%");sp.push([free,v]);sp[0][1]-=v;o.split=sp;spRedraw(id)}
function spDel(id,j){const o=SPL[id],sp=spSync(o);sp[0][1]+=sp[j][1];sp.splice(j,1);o.split=sp.length>1?sp:[[o.muscle,100]];spRedraw(id)}
function spMus(id,j,v){const o=SPL[id],sp=spSync(o);if(sp.some((x,k)=>k!==j&&x[0]===v))return;sp[j][0]=v;spRedraw(id)}
function spPct(id,j,v,live){const o=SPL[id],sp=spSync(o);let n=Math.round((+v||5)/5)*5;const others=sp.slice(1).reduce((a,x,k)=>a+(k+1===j?0:x[1]),0);
 n=Math.max(5,Math.min(95-others,n));sp[j][1]=n;sp[0][1]=100-others-n;o.split=sp;
 if(live){const b=document.getElementById("spb_"+id);if(b)[...b.children].forEach((c,k)=>{c.style.width=sp[k][1]+"%";c.textContent=sp[k][1]>=12?sp[k][0]+" "+sp[k][1]+"%":""});
  const a=document.getElementById("spv_"+id+"_"+j),p=document.getElementById("spv_"+id+"_0");if(a)a.textContent=n+"%";if(p)p.textContent=sp[0][1]+"%"}else spRedraw(id)}

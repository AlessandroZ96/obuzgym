/* ObuzGym - analysis.js
   Periodi, recap, grafici dei progressi. */
"use strict";
const PER=[["7","Ultimi 7 giorni"],["14","Ultimi 14 giorni"],["30","Ultimi 30 giorni"],["plan","Scheda attuale"],["custom","Intervallo personalizzato"]];
function periodCard(btn){return `<div class="card"><label>Periodo</label><select id="obPeriod" onchange="$('#obRange').style.display=this.value==='custom'?'block':'none'">${PER.map(([k,n])=>`<option value="${k}" ${OB.mode===k?"selected":""}>${n}</option>`).join("")}</select>
 <div id="obRange" style="display:${OB.mode==="custom"?"block":"none"}"><div class="row"><div><label>Dal</label><input type="date" id="obStart" value="${esc(OB.start||"")}"></div><div><label>Al</label><input type="date" id="obEnd" value="${esc(OB.end||"")}"></div></div></div>
 <button class="btn wide" onclick="applyPeriod()">${btn}</button></div>`}
async function applyPeriod(){const o={mode:$("#obPeriod").value};if(o.mode==="custom"){o.start=$("#obStart").value;o.end=$("#obEnd").value;if(!o.start||!o.end||o.start>o.end)return toast("Controlla le date")}
 try{await api("GET","/api/analysis?"+new URLSearchParams(o))}catch(e){if(e.message!=="auth")toast(e.message);return}OB=o;go(V,V==="recap"?true:null,true)}
async function storeRecap(){try{await api("POST","/api/analysis",OB);toast("Recap salvato");go("recap",true,true)}catch(e){toast(e.message)}}
function bullets(t,l){return l&&l.length?`<div class="card"><h3>${t}</h3><ul style="margin:0;padding-left:18px">${l.map(x=>`<li style="margin-top:4px">${esc(x)}</li>`).join("")}</ul></div>`:""}
function recapHtml(r){const x=r.current,y=r.previous,mus=Object.entries(x.muscles).sort((a,b)=>b[1].volume-a[1].volume);
 return `<div class="card"><div class="mut">${fd(r.start)} → ${fd(r.end)}</div><div class="big">${kg(x.volume)} di volume</div><p>${esc(r.summary)}</p>
 ${mus.length?`<div class="mut">Volume maggiore: ${esc(mus[0][0])}, ${kg(mus[0][1].volume)}.</div>`:""}
 <div class="mut">Confronto: ${fd(r.previous_start)} → ${fd(r.previous_end)} · ${y.sessions} sessioni · ${kg(y.volume)}</div>
 ${r.types!=null?`<div class="mut">Scheda attuale: ${esc(r.plan_name)} · ${r.types} allenamenti distinti</div>`:""}</div>`+
 bullets("Miglioramenti osservati",r.up)+bullets("Risultati inferiori a pari carico",r.down)+bullets("Variazioni di volume",r.changes)+bullets("Muscoli della scheda attuale senza serie nel periodo",r.gap)+
 `<div class="card"><h3>Serie a sfinimento</h3><div>${x.failure_done} fatte · ${x.failure_skipped} non fatte · ${kg(x.failure_volume)}${x.failure_done?` · ${fn(x.failure_reps/x.failure_done)} rip. medie`:""}</div></div>
 <div class="card"><h3>Indicazioni per la prossima volta</h3><div class="mut">Conteggio per esercizio eseguito</div><div>↑ ${x.intents.up} · = ${x.intents.same} · ↓ ${x.intents.down}</div>${(x.notes||[]).map(n=>`<div style="margin-top:4px">${n[1]==="up"?"↑":"↓"} ${esc(n[0])}</div>`).join("")}</div>`}
function dayGraph(r){const days=Object.entries(r.current.days);if(!days.length)return `<div class="card mut">Nessun allenamento concluso nel periodo.</div>`;const mx=Math.max(1,...days.map(x=>x[1]));
 return `<div class="card"><h3>Volume per giorno allenato</h3>${days.map(([d,v])=>`<div class="row" style="margin-top:6px"><span>${fd(d)}</span><b style="text-align:right">${kg(v)}</b></div><div style="height:7px;background:#224272;border-radius:20px;margin-top:4px"><div style="height:100%;width:${v/mx*100}%;background:#519dff;border-radius:20px"></div></div>`).join("")}</div>`}
function exerciseChart(r){if(!r.exercises.length)return "";return `<div class="card"><h3>Andamento per esercizio</h3><div class="row"><div><label>Esercizio</label><select id="obEx" onchange="drawExercise()">${r.exercises.map((x,i)=>`<option value="${i}">${esc(x.name)}</option>`).join("")}</select></div>
 <div><label>Misura</label><select id="obMeas" onchange="drawExercise()"><option value="0">Carico massimo</option><option value="1">Volume</option></select></div></div><div id="obLine"></div></div>`}
function drawExercise(){const box=$("#obLine");if(!box||!OBDATA)return;const x=OBDATA.exercises[+$("#obEx").value],i=+$("#obMeas").value;
 const days=Object.entries(x.days).sort(),mx=Math.max(1,...days.map(p=>p[1][i]));const base=Date.parse(days[0][0]),span=(Date.parse(days[days.length-1][0])-base)||1;
 const pts=days.map(([d,v])=>[days.length===1?186:36+298*(Date.parse(d)-base)/span,126-100*v[i]/mx]);
 box.innerHTML=`<svg viewBox="0 0 360 152" style="width:100%;margin-top:8px"><path d="M36 16V126H338" fill="none" stroke="#587499"/><text x="2" y="22" font-size="10" fill="#bacde8">${fn(Math.round(mx))}</text><text x="20" y="129" font-size="10" fill="#bacde8">0</text>
 <polyline points="${pts.map(p=>p.join(",")).join(" ")}" stroke="#55b6ff" stroke-width="3" fill="none"/>${pts.map(([a,b],n)=>`<circle cx="${a}" cy="${b}" r="4" fill="#91deff"/><text x="${a}" y="${b-8}" font-size="10" fill="#e8edf5" text-anchor="middle">${fn(Math.round(days[n][1][i]))}</text>`).join("")}
 <text x="36" y="146" font-size="11" fill="#bacde8">${fd(days[0][0])}</text>${days.length>1?`<text x="338" y="146" text-anchor="end" font-size="11" fill="#bacde8">${fd(days[days.length-1][0])}</text>`:""}</svg>`}

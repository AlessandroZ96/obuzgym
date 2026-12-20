/* ObuzGym - plans.js
   Attivazione, schede vecchie e vista tabella dello storico. */
"use strict";
async function planAct(id,a){try{await api("POST",`/api/plans/${id}/${a}`);toast({activate:"Scheda attivata",stop:"Scheda fermata",restore:"Scheda ripristinata"}[a]);go(V==="plan"?"plan":"plans",V==="plan"?id:null,true)}catch(e){toast(e.message)}}
async function toOld(id){if(!await ask("Spostare la scheda tra le <b>schede vecchie</b>? Allenamenti e statistiche restano e potrai ripristinarla quando vuoi.",[{t:"Sposta",v:1},{t:"Annulla",cls:"sec",v:0}]))return;
 try{await api("POST",`/api/plans/${id}/old`);go("plans",null,true)}catch(e){toast(e.message)}}
function gridHtml(d){return `<div class="card"><h3>${esc(d.name)}</h3><div class="tbl"><table><tr><th>Esercizio</th><th>Target</th>${d.sessions.map(s=>`<th class="${s.old_version?"ov":""}">${fd(s.date)}</th>`).join("")||"<th>–</th>"}</tr>
 ${d.items.map(it=>`<tr><td class="ex">${esc(it.name)}<br>${pills(it)}</td><td>${it.sets}×${it.failure?"sfin.":it.reps}${it.rest?`<br><span class="mut">${it.rest}s</span>`:""}</td>${d.sessions.map(s=>{const c=(d.cells[it.id]||{})[s.id];return c?`<td class="${c.color}">${esc(c.text)}</td>`:"<td></td>"}).join("")||"<td></td>"}</tr>`).join("")}</table></div></div>`}

/* ObuzGym Offline - share.js
   Passare una scheda da una persona all'altra con un file (sostituisce archivio, amici e schede di gruppo).
   Il file contiene solo la struttura della scheda: mai pesi, allenamenti, record o dati personali.
   La scheda importata diventa indipendente: nessun collegamento con l'originale. */
"use strict";
async function exportPlan(id){try{const d=await api("GET",`/api/plans/${id}/export`);const json=JSON.stringify(d,null,1);
  const r=await Store.shareFile(new TextEncoder().encode(json),`ObuzGym - ${Store.safeName(d.plan.name)} (${d.tag}).json`,"application/json","Scheda ObuzGym: "+d.plan.name);
  if(r!=="aborted")toast(r==="shared"?"Scheda pronta da inviare":"File della scheda salvato")}catch(e){toast(e.message)}}
async function importPlan(){const f=await Store.pickFile();if(!f)return;let data,pv;
 try{data=await Store.readText(f);pv=await api("POST","/api/plans/import/preview",{data})}catch(e){return toast(e.message)}
 const s=pv.summary,li=a=>a.map(x=>`<li>${x}</li>`).join("");
 const v=await ask(`<b>📥 ${esc(pv.name)}</b><div class="mut">${pv.author?"di "+esc(pv.author):""}${pv.tag?` · ${esc(pv.tag)}`:""}${pv.exported_by&&pv.exported_by!==pv.author?` · inviata da ${esc(pv.exported_by)}`:""}</div>
 <div style="max-height:34vh;overflow:auto;margin-top:8px">${pv.days.map(d=>`<div style="margin-top:6px"><b>${esc(d.name)}</b><div class="mut">${d.items.map(it=>`${esc(it.name)} ${target(it)}`).join(" · ")}</div></div>`).join("")}</div>
 ${s.known.length?`<div style="margin-top:8px">📈 <b>${s.known.length}</b> esercizi già fatti: ti verranno proposti <b>i tuoi</b> pesi<ul style="margin:4px 0 0;padding-left:18px">${li(s.known.slice(0,6).map(k=>`${esc(k.name)}: ${fn(k.kg)} kg${k.reps?" × "+k.reps:""}`))}</ul></div>`:""}
 ${s.new.length?`<div style="margin-top:8px">🆕 <b>${s.new.length}</b> esercizi nuovi: ${s.new.map(x=>esc(x.name)).join(", ")}</div>`:""}
 ${s.reps_change.length?`<div style="margin-top:8px;color:#f0a43a">⚠ Ripetizioni diverse da quelle che facevi: ${s.reps_change.map(x=>`${esc(x.name)} (${x.reps} → ${esc(x.target)})`).join(", ")}. Il peso proposto resta un riferimento.</div>`:""}
 ${s.similar.length?`<div style="margin-top:8px">💡 Forse sono esercizi che hai già: ${s.similar.map(x=>`${esc(x.name)} ≈ ${esc(x.like)}`).join(", ")}. Se sono uguali uniscili in <i>I miei esercizi</i>.</div>`:""}
 <div class="mut" style="margin-top:8px">La scheda diventa tua e indipendente: puoi modificarla liberamente.</div>`,
 [{t:"Importa e rendila attuale",v:"act"},{t:"Importa soltanto",cls:"sec",v:"keep"},{t:"Annulla",cls:"sec",v:0}]);
 if(!v)return;
 try{const r=await api("POST","/api/plans/import",{data,activate:v==="act"});toast(`Scheda importata · ${r.tag}`);go("plan",r.id)}catch(e){toast(e.message)}}

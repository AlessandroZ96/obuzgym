/* ObuzGym - records.js
   Record solo personali (dalla 3.1 F6). */
"use strict";
(function(){
const num=(x,d=1)=>x==null?"—":new Intl.NumberFormat("it-IT",{maximumFractionDigits:d}).format(x);
// ---------------- RECORD: solo personali
Pages.records=async()=>{const r=await api("GET","/api/records"),p=r.personal||{};
 if(!p.sessions)return hdr("I miei record","home")+`<div class="card mut">Nessun allenamento concluso: i tuoi record compariranno qui.</div>`;
 const tile=(t,v,s)=>`<div class="card" style="margin:0"><div class="mut">${t}</div><div class="big">${v}</div>${s?`<div class="mut">${s}</div>`:""}</div>`;
 return hdr("I miei record","home")+`
 <div class="grid" style="margin-bottom:12px">${tile("Kg totali sollevati",kg(p.kg_total),`dal ${fd(p.first_date)}/${(p.first_date||"").slice(2,4)}`)}${tile("Ripetizioni",num(p.reps_total,0),`media ${num(p.avg_kg_rep)} kg per ripetizione`)}
 ${tile("Allenamenti",num(p.sessions,0),`ultimo ${fd(p.last_date)}`)}${tile("Serie fatte",num(p.sets_done,0),`${num(p.sets_skipped,0)} non fatte`)}</div>
 <div class="card"><h3>Massimali</h3><div class="mut">Peso più alto sollevato in una serie fatta, con qualsiasi numero di ripetizioni (cali e serie ✕ esclusi). Trazioni: ripetizioni massime e zavorra massima.</div>
 ${p.maxes.map(m=>`<div class="row" style="margin-top:8px"><span>${esc(m.fundamental)}${m.fundamental==="Trazioni"?" · ripetizioni":""}</span><b style="text-align:right">${m.value==null?'<span class="mut">—</span>':m.unit==="rip"?`${num(m.value,0)} rip.`:`${num(m.value)} kg × ${m.reps}`}</b></div>${m.date?`<div class="mut" style="text-align:right">${fd(m.date)}</div>`:""}`+(m.fundamental==="Trazioni"?`<div class="row" style="margin-top:6px"><span>Trazioni · zavorra</span><b style="text-align:right">${p.pullups_ballast?`+${num(p.pullups_ballast.kg)} kg × ${p.pullups_ballast.reps}`:'<span class="mut">—</span>'}</b></div>${p.pullups_ballast?`<div class="mut" style="text-align:right">${fd(p.pullups_ballast.date)}</div>`:""}`:"")).join("")}</div>
 <div class="card"><h3>🏅 Record battuti negli ultimi ${p.recent_days} giorni</h3>${p.recent.length?`<div class="tbl"><table><tr><th>Esercizio</th><th>Prima</th><th>Ora</th><th>Data</th></tr>
 ${p.recent.map(x=>`<tr><td class="ex">${esc(x.exercise)}</td><td>${num(x.old)} ${x.unit}</td><td><b>${num(x.new)} ${x.unit}</b></td><td>${fd(x.date)}</td></tr>`).join("")}</table></div>
 <div class="mut" style="margin-top:6px">Carico più alto usato (ripetizioni per gli esercizi a corpo libero) rispetto al periodo precedente.</div>`:'<div class="mut">Nessun nuovo record nel periodo. Continua così!</div>'}</div>`};

})();

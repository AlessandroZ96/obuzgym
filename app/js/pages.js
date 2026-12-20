/* ObuzGym - pages.js
   Tutte le pagine principali dell'app (oggetto Pages). 4.0 offline: niente accesso, account, archivio o amici. */
"use strict";
const daysAgo=iso=>iso?Math.floor((Date.now()-Date.parse(iso))/86400000):null;
const Pages={
welcome(){return `<div style="text-align:center;margin:56px 0 22px"><div class="logo">Obuz<b>Gym</b></div><div class="mut">Le tue schede. I tuoi progressi.</div></div>
 <div class="card"><h3>Benvenuto</h3><div class="mut">ObuzGym funziona senza internet e senza account: tutti i dati restano su questo telefono.</div>
 <button class="btn wide" onclick="restorePick(true)">📂 Ho un file di backup ObuzGym</button><div class="mut" style="margin-top:6px">Scegli questa opzione per ritrovare schede, allenamenti e record (file <b>.obuzgym</b>).</div>
 <button class="btn wide sec" style="margin-top:14px" onclick="go('setup')">✨ Inizia da zero</button></div>`},
setup(){return hdr("Nuovo profilo","welcome")+`<div class="card"><label>Il tuo nome</label><input id="n" autocapitalize="words" maxlength="30"><div class="mut" style="margin-top:4px">Compare come autore sulle schede che condividi.</div>
 <label>Peso corporeo (kg)</label><input id="bw" inputmode="decimal">${profileFields({})}<button class="btn wide" onclick="doSetup()">Inizia</button></div>`},
async home(){const act=await api("GET","/api/sessions/active");const bk=daysAgo(ME.last_backup);
 const remind=bk===null||bk>=7?`<div class="card" style="border-color:#e0a000"><b>💾 ${bk===null?"Non hai ancora salvato un backup":`Ultimo backup ${bk} giorni fa`}</b><div class="mut">I dati sono solo su questo telefono: salva il backup fuori dal telefono (Drive, email, PC).</div><button class="btn sm" onclick="backupNow()">Salva backup</button></div>`:"";
 return `<div class="top"><div class="logo" style="font-size:24px">Obuz<b>Gym</b></div><button class="btn sm sec" onclick="go('profile')">👤 ${esc(ME.name)}</button></div>
 ${act?`<div class="card" style="border-color:var(--acc)"><b>Allenamento in corso</b><div class="mut">${esc(act.session.plan_name)} · ${esc(act.session.day_name)}</div><button class="btn wide" onclick="resumeW()">▶ Riprendi</button></div>`:""}
 <div class="grid" style="margin-top:14px"><div class="tile" onclick="newPlan()"><span>➕</span>CREA</div><div class="tile" onclick="go('plans')"><span>📋</span>SCHEDE</div>
 <div class="tile" onclick="go('progress')"><span>📈</span>PROGRESSI</div><div class="tile" onclick="go('records')"><span>🏆</span>RECORD</div></div>
 <div class="card" style="margin-top:12px"><div class="mut">RIEPILOGO PERSONALE</div><div class="big">Come sta andando?</div><button class="btn wide" onclick="go('recap')">Genera recap</button></div>
 ${remind}<div class="ver">ObuzGym ${esc(ME.version)} · offline</div>`},
async plans(){const all=await api("GET","/api/myplans");
 const heads=all.filter(p=>!p.superseded),vers={};all.filter(p=>p.superseded).forEach(p=>(vers[p.lineage]=vers[p.lineage]||[]).push(p));
 const cur=heads.filter(p=>p.active),prev=heads.filter(p=>!p.active&&!p.old),old=heads.filter(p=>p.old);
 const vlist=p=>{const v=vers[p.lineage]||[];return v.length?`<details style="margin-top:8px"><summary class="mut">${v.length} ${v.length==1?"versione precedente":"versioni precedenti"}</summary>${v.map(x=>`<div class="row" style="margin-top:6px"><span class="mut">${esc(x.tag)} · ${fd(x.created_at)} · ${esc(x.name)}</span><button class="btn sm sec" style="flex:0" onclick="go('plan',${x.id})">Apri</button></div>`).join("")}</details>`:""};
 const card=(p,kind)=>`<div class="card ${kind==="old"?"dim":""}">${kind==="cur"?'<span class="tag">ATTUALE</span> ':""}<span class="pill">${esc(p.tag)}</span>${p.imported?'<span class="pill gr">📥 importata</span>':""}
  <div class="big" style="margin-top:6px">${esc(p.name)}</div><div class="mut">${p.dayNames.map(esc).join(" · ")}</div>
  <div class="mut">di ${esc(p.author)}${p.parent_tag?` · derivata da ${esc(p.parent_tag)}`:""}</div>
  <button class="btn sm" onclick="go('plan',${p.id})">Apri</button>
  ${kind==="cur"?`<button class="btn sm sec" onclick="editPlan(${p.id})">✎ Modifica</button><button class="btn sm red" onclick="planAct(${p.id},'stop')">Ferma</button>`:""}
  ${kind==="prev"?`<button class="btn sm sec" onclick="planAct(${p.id},'activate')">Riattiva</button><button class="btn sm sec" onclick="toOld(${p.id})">Sposta in schede vecchie</button>`:""}
  ${kind==="old"?`<button class="btn sm sec" onclick="planAct(${p.id},'restore')">Ripristina</button>`:""}${vlist(p)}</div>`;
 return hdr("Le mie schede","home")+`<button class="btn wide" onclick="newPlan()">+ Crea scheda</button><button class="btn wide sec" onclick="importPlan()">📥 Importa scheda da file</button><div style="height:12px"></div>`+
  (cur.length?`<h3>Attuale</h3>`+cur.map(p=>card(p,"cur")).join(""):`<div class="card mut">Nessuna scheda attiva.</div>`)+
  (prev.length?`<h3>Precedenti</h3>`+prev.map(p=>card(p,"prev")).join(""):"")+
  (old.length?`<details class="card"><summary>Schede vecchie (${old.length})</summary><div class="mut" style="margin:6px 0">Restano nello storico e nelle statistiche.</div>${old.map(p=>card(p,"old")).join("")}</details>`:"")},
async plan(id){const [g,act,vc]=await Promise.all([api("GET",`/api/plans/${id}/grid`),api("GET","/api/sessions/active"),versionsCard(id)]);
 const ro=g.superseded||g.old;
 const banner=act?`<div class="card" style="border-color:var(--acc)"><b>Allenamento in corso</b><div class="mut">${esc(act.session.plan_name)} · ${esc(act.session.day_name)} · ${fd(act.session.date)}</div>
  <button class="btn" onclick="resumeW()">▶ Riprendi</button><button class="btn sec" onclick="closeW(${act.session.id})">Chiudi allenamento</button></div>`:"";
 const share=`<div class="card"><b>📤 Condividi la scheda</b><div class="mut">Crea un file da inviare (WhatsApp, AirDrop, email…). Contiene solo la struttura della scheda: niente pesi, allenamenti o record. Chi lo importa riceve una scheda tutta sua.</div><button class="btn sm" onclick="exportPlan(${g.id})">Esporta scheda</button></div>`;
 const tab=`<div class="row" style="margin:4px 0 8px"><span class="mut">Storico allenamenti</span><button type="button" class="btn sm sec" style="flex:0" onclick="S31.tab=!S31.tab;draw()">${S31.tab?"Vista schede":"Vista tabella"}</button></div>`;
 return hdr(g.name,"plans")+`<div class="card">${g.active?'<span class="tag">ATTUALE</span> ':""}<span class="pill">${esc(g.tag)}</span>${g.parent_tag?`<span class="pill gr">derivata da ${esc(g.parent_tag)}</span>`:""}${g.imported?`<span class="pill gr">📥 importata il ${fd(g.imported_at)}</span>`:""}
  <div class="mut" style="margin-top:6px">di ${esc(g.author)}</div>
  ${g.superseded?`<div class="mut" style="margin-top:8px">Versione precedente, sostituita da ${esc(g.superseded_tag)}. Sola lettura.</div>`:""}
  ${g.old?`<div class="mut" style="margin-top:8px">Scheda vecchia: sola lettura.</div><button class="btn sm sec" onclick="planAct(${g.id},'restore')">Ripristina</button>`:""}
  ${!ro?`<div>${g.active&&!act?`<button class="btn" onclick="go('days',${g.id})">▶ Allenati</button>`:""}<button class="btn sec" onclick="editPlan(${g.id})">✎ Modifica</button>${!g.active?`<button class="btn sec" onclick="planAct(${g.id},'activate')">Riattiva</button>`:""}</div>`:""}
  ${g.versions>1?`<div class="mut" style="margin-top:8px">Lo storico include ${g.versions-1} ${g.versions==2?"versione precedente":"versioni precedenti"} (date in corsivo).</div>`:""}</div>`+banner+vc+share+tab+g.grid.map(gridHtml).join("")},
async days(id){const g=await api("GET",`/api/plans/${id}/grid`);
 return hdr("Quale allenamento?","plan",id)+g.grid.map(d=>`<div class="card" ${d.idx==g.next_day?'style="border-color:var(--acc)"':""}>
 <b>${esc(d.name)}</b> ${d.idx==g.next_day?'<span class="tag">PROSSIMO</span>':""}<div class="mut">${d.items.map(it=>esc(it.name)).join(" · ")}</div>
 <button class="btn wide" onclick="startW(${g.id},${d.idx})">Inizia</button></div>`).join("")},
editor(){return editorHtml()},
workout(){return workoutHtml()},
async profile(){const [h,p]=await Promise.all([api("GET","/api/bodyweight"),api("GET","/api/profile")]);const bk=daysAgo(ME.last_backup);
 return hdr("Profilo","home")+`<div class="card"><h3>Peso corporeo</h3><div class="big">${h[0]?fn(h[0].kg):"-"} kg</div>
 <label>Peso di oggi (kg)</label><input id="bw" inputmode="decimal"><button class="btn wide" onclick="addBw()">Salva peso</button>
 <div class="mut" style="margin-top:8px">${h.slice(0,10).map(x=>fd(x.date)+" "+fn(x.kg)+" kg").join(" · ")}</div></div>
 <div class="card"><h3>Dati personali</h3><label>Nome</label><input id="pfName" value="${esc(p.name)}" maxlength="30" autocapitalize="words">${profileFields(p)}${p.age!=null?`<div class="mut" style="margin-top:6px">Età: ${p.age} anni</div>`:""}<button class="btn wide" onclick="saveProfile()">Salva profilo</button></div>
 <div class="card" id="backupCard"><h3>💾 Backup</h3><div class="mut">Tutti i dati sono solo su questo telefono. Il backup è un unico file (.obuzgym) con schede, versioni, allenamenti, esercizi, record, recap e profilo. Salvalo fuori dal telefono: Drive, email o PC.</div>
 <div style="margin-top:8px"><b>Ultimo backup:</b> ${ME.last_backup?`${fd(ME.last_backup)}/${ME.last_backup.slice(0,4)} ${ME.last_backup.slice(11,16)}${bk>=7?' <span class="pill gr">da rifare</span>':""}`:"mai"}</div>
 <button class="btn wide" onclick="backupNow()">Salva backup completo</button>
 <button class="btn wide sec" onclick="restorePick(false)">Ripristina da un backup</button><div class="mut" style="margin-top:6px">Il ripristino sostituisce tutti i dati di questo telefono con quelli del file.</div></div>
 <div class="ver">ObuzGym ${esc(ME.version)} · funziona senza internet</div>`},
async recap(run){const ls=await api("GET","/api/recaps");REP=run?await api("GET","/api/analysis?"+new URLSearchParams(OB)):null;
 return hdr("Recap","home")+periodCard("Genera / aggiorna recap")+(REP?recapHtml(REP)+`<button class="btn wide sec" onclick="storeRecap()">Salva recap</button>`:"")+
 `<div class="card"><h3>Recap salvati</h3>${ls.length?ls.map(r=>`<button class="btn wide sec" onclick="go('saved',${r.id})">${fd(r.start)} → ${fd(r.end)} · salvato il ${fd(r.created)} ${r.created.slice(11,16)}</button>`).join(""):'<div class="mut">Nessun recap salvato.</div>'}</div>`},
async saved(id){const r=await api("GET","/api/recaps/"+id);return hdr("Recap salvato","recap")+`<div class="mut" style="margin-bottom:8px">Fotografia del ${esc(r.created.replace("T"," "))}</div>`+recapHtml(r)}
};

/* ObuzGym - versions.js (Foundation F5)
   Storico versioni di una scheda e confronto automatico tra due versioni.
   La scheda "Storico versioni" compare nella pagina della scheda. */
"use strict";
(function(){
const VS={back:null,sel:{a:null,b:null}};window.VS=VS;
const vlabel=v=>`v${v.version} · ${esc(v.tag)}`;

async function card(id){try{const d=await api("GET",`/api/plans/${id}/versions`);const n=d.versions.length,cur=d.versions.find(v=>v.id===id)||{};
 const prev=d.versions.filter(v=>v.version<cur.version).pop();
 return `<div class="card" id="vsCard"><div class="row" style="align-items:center"><div><b>🕘 Storico versioni</b><div class="mut">Questa è la versione ${cur.version||1} di ${n}${cur.current?"":" · <b>non è la più recente</b>"}</div></div></div>
  <button class="btn sm sec" onclick="VS.back={p:'${V}',id:${id}};go('planVersions',${id})">Vedi versioni</button>
  ${prev?`<button class="btn sm sec" onclick="VS.back={p:'${V}',id:${id}};go('planCompare',{a:${prev.id},b:${id}})">Cosa è cambiato da v${prev.version}</button>`:""}</div>`}catch(e){return ""}}

window.versionsCard=card;   // 4.0: usata direttamente dalla pagina della scheda

// ---------------- elenco versioni
Pages.planVersions=async id=>{const d=await api("GET",`/api/plans/${id}/versions`),vs=d.versions.slice().reverse();
 const back=VS.back||{p:"plan",id};VS.sel={a:(vs[1]||vs[0]).id,b:vs[0].id};
 return `<div class="top"><button class="back" onclick="go('${back.p}',${back.id})">‹ Indietro</button><b>Storico versioni</b><span style="width:62px"></span></div>
 <div class="card"><div class="mut">Ogni modifica salvata crea una nuova versione con un nuovo tag. Le versioni precedenti non cambiano mai e gli allenamenti restano legati alla versione con cui sono stati fatti.</div></div>`+
 vs.map(v=>{const p=d.versions.find(x=>x.id===v.parent_id);return `<div class="card" ${v.id===id?'style="border-color:var(--acc)"':""}>
  <div><span class="tag">v${v.version}</span> <span class="pill">${esc(v.tag)}</span>${v.current?'<span class="pill">più recente</span>':'<span class="pill gr">sostituita</span>'}${v.active?'<span class="pill">ATTUALE</span>':""}${v.old?'<span class="pill gr">scheda vecchia</span>':""}</div>
  <div class="big" style="font-size:17px;margin-top:6px">${esc(v.name)}</div>
  <div class="mut">di ${esc(v.author)} · creata il ${fd(v.created_at)}/${(v.created_at||"").slice(0,4)}${v.sessions!=null?` · ${v.sessions} allenamenti fatti con questa versione`:""}${v.changes_from_previous!=null?` · ${v.changes_from_previous} modifiche rispetto a v${p?p.version:v.version-1}`:""}</div>
  ${p?`<button class="btn sm sec" onclick="go('planCompare',{a:${p.id},b:${v.id}})">Cosa è cambiato</button>`:'<div class="mut" style="margin-top:6px">Prima versione</div>'}
  ${v.id!==id?`<button class="btn sm sec" onclick="go('plan',${v.id})">Apri</button>`:""}</div>`}).join("")+
 (vs.length>2?`<div class="card"><h3>Confronta due versioni</h3><div class="row"><div><label>Da</label><select onchange="VS.sel.a=+this.value">${vs.map(v=>`<option value="${v.id}" ${v.id===VS.sel.a?"selected":""}>${vlabel(v)}</option>`).join("")}</select></div>
  <div><label>A</label><select onchange="VS.sel.b=+this.value">${vs.map(v=>`<option value="${v.id}" ${v.id===VS.sel.b?"selected":""}>${vlabel(v)}</option>`).join("")}</select></div></div>
  <button class="btn wide" onclick="if(VS.sel.a===VS.sel.b)return toast('Scegli due versioni diverse');go('planCompare',{a:VS.sel.a,b:VS.sel.b})">Confronta</button></div>`:"")};

// ---------------- confronto
const ICON={name:"✎",day_added:"+",day_removed:"−",day_renamed:"✎",added:"+",removed:"−",changed:"•",moved:"→",order:"↕"};
Pages.planCompare=async o=>{const d=await api("GET",`/api/plans/compare?a=${o.a}&b=${o.b}`);
 const groups={};d.changes.forEach(x=>(groups[x.day||"Scheda"]=groups[x.day||"Scheda"]||[]).push(x));
 return `<div class="top"><button class="back" onclick="go('planVersions',${d.b.id})">‹ Versioni</button><b>Confronto</b><span style="width:62px"></span></div>
 <div class="card"><div class="row"><div><div class="mut">Da</div><b>v${d.a.version}</b> <span class="pill gr">${esc(d.a.tag)}</span><div class="mut">${fd(d.a.created_at)}</div></div>
  <div style="flex:0;font-size:22px">→</div><div><div class="mut">A</div><b>v${d.b.version}</b> <span class="pill">${esc(d.b.tag)}</span><div class="mut">${fd(d.b.created_at)}</div></div></div>
  <div class="big" style="font-size:16px;margin-top:8px">${esc(d.summary)}</div></div>`+
 Object.entries(groups).map(([g,l])=>`<div class="card"><h3>${esc(g)}</h3>${l.map(x=>`<div style="margin-top:6px">${ICON[x.kind]||"•"} ${esc(x.text)}</div>`).join("")}</div>`).join("")};
})();

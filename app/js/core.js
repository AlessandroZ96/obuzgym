/* ObuzGym - core.js
   Utilità comuni: stato, chiamate al motore locale (api), navigazione (go), formattazione. */
"use strict";
const MUS=["Petto","Dorsali","Trapezio","Spalle","Bicipiti","Tricipiti","Avambracci","Collo","Addome","Lombari","Glutei","Quadricipiti","Femorali","Polpacci"];
const FUN=["","Panca piana","Squat","Curl bicipiti barra","Stacco","Trazioni"];
let ME=null,V="home",P=null,D=null,W=null,EX=[],AFTER=null,OB={mode:"7"},REP=null,OBDATA=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fd=d=>d?d.slice(8,10)+"/"+d.slice(5,7):"";
const NF=new Intl.NumberFormat("it-IT",{maximumFractionDigits:2});
const fn=x=>x==null||x===""?"":NF.format(x);
const kg=x=>new Intl.NumberFormat("it-IT",{maximumFractionDigits:0}).format(x||0)+" kg";
const inval=v=>v==null?"":String(v).replace(".",",");
function pnum(v){if(v==null)return NaN;const s=String(v).trim().replace(",",".");return s===""?NaN:Number(s)}
function toast(t){const e=$("#toast");e.textContent=t;e.style.display="block";clearTimeout(e._t);e._t=setTimeout(()=>e.style.display="none",2600)}
function ask(html,btns){return new Promise(res=>{$("#modal").innerHTML=`<div class="modal"><div class="card"><div style="font-size:16px;line-height:1.45">${html}</div>${btns.map((b,i)=>`<button class="btn wide ${b.cls||""}" data-i="${i}">${b.t}</button>`).join("")}</div></div>`;
 $("#modal").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("#modal").innerHTML="";res(btns[+b.dataset.i].v)})})}
// 4.0 offline: nessun server. Le chiamate vanno al motore locale sul telefono (store.js + engine.js).
async function api(m,u,b){return Store.call(m,u,b)}
async function go(v,p=null,keep=false){const y=scrollY;V=v;P=p;AFTER=null;
 try{const h=await Pages[v](p);if(V!==v||P!==p)return;$("#app").innerHTML=h;scrollTo(0,keep?y:0);if(AFTER)AFTER();restTick(true)}
 catch(e){if(e.message!=="auth")toast(e.message)}}
const draw=()=>go(V,P,true);
const hdr=(t,back,bp)=>`<div class="top"><button class="back" onclick="go('${back}'${bp!=null?","+bp:""})">‹ Indietro</button><b>${esc(t)}</b><span style="width:62px"></span></div>`;
const dayName=(d,i)=>(d&&String(d).trim())||("Allenamento "+(i+1));
function pills(i){return (i.deleted?`<span class="pill gr">esercizio eliminato</span>`:"")+[i.failure&&"a sfinimento",i.iso&&`iso ${i.iso}s`,i.neg&&`neg ${i.neg}s`,i.drop&&`dropset ${i.drop} cali${i.dropReps&&i.dropReps.length?" ("+i.dropReps.join("/")+")":""}`,i.bw&&"corpo libero",i.fundamental&&"★ "+i.fundamental,i.group&&"🔗 superserie "+i.group].filter(Boolean).map(t=>`<span class="pill">${esc(t)}</span>`).join("")}
const target=i=>`${i.sets}×${i.failure?"sfin.":i.reps}${i.rest?` · rec ${i.rest} s`:""}`;

/* ObuzGym - rest.js
   Timer di recupero. */
"use strict";
let REST=null;try{REST=JSON.parse(localStorage.getItem("obuzRest")||"null")}catch(e){}
let restMode="";
function storeRest(){try{REST?localStorage.setItem("obuzRest",JSON.stringify(REST)):localStorage.removeItem("obuzRest")}catch(e){}}
function clearRest(){REST=null;storeRest();restTick(true)}
function maybeRest(k,j){const b=W.blocks.find(x=>x.includes(k)),head=W.items[b[0]],it=W.items[k];
 if(b.length>1){if(!b.every(z=>j>=W.items[z].sets||W.data[z].sets[j].ok!==null))return;if(head.rest>0)startRest(head.rest,`giro ${j+1}`)}
 else if(it.rest>0)startRest(it.rest,`${it.name} · serie ${j+1}`)}
function startRest(sec,label){REST={end:Date.now()+sec*1000,total:sec,label,sid:W.session.id,buzz:false};storeRest();restTick(true)}
function restAdd(s){if(!REST)return;REST.end=Math.max(Date.now(),REST.end)+s*1000;REST.total+=s;REST.buzz=false;storeRest();restTick(true)}
function restTick(force){const el=$("#rest");if(!el)return;
 if(!REST||V!=="workout"||!W||REST.sid!==W.session.id){if(restMode!==""){el.style.display="none";restMode=""}return}
 const left=Math.ceil((REST.end-Date.now())/1000),mode=left>0?"run":"fin";
 if(mode!==restMode||force){restMode=mode;el.style.display="block";el.className=mode==="fin"?"fin":"";
  el.innerHTML=mode==="run"?`<div class="in"><div><div class="t" id="restT"></div></div><div style="flex:1"><div class="mut">Recupero · ${esc(REST.label)}</div><div class="bar"><div id="restB"></div></div></div><button class="btn sm sec" onclick="restAdd(15)">+15 s</button><button class="btn sm" onclick="clearRest()">Salta</button></div>`
  :`<div class="in"><div class="t">✓</div><div style="flex:1"><b>Recupero finito</b><div class="mut">${esc(REST.label)}</div></div><button class="btn sm" onclick="clearRest()">Chiudi</button></div>`}
 if(mode==="run"){const t=$("#restT"),b=$("#restB");if(t)t.textContent=Math.floor(left/60)+":"+String(left%60).padStart(2,"0");if(b)b.style.width=Math.max(0,100*left/REST.total)+"%"}
 else if(!REST.buzz){REST.buzz=true;storeRest();try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}}
setInterval(()=>restTick(false),250);
document.addEventListener("visibilitychange",()=>restTick(true));

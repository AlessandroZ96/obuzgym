/* ObuzGym - body3d.js
   Colori e dettaglio dei muscoli nei Progressi (la sagoma 3D della 3.0 e' stata sostituita da quella della 3.1). */
"use strict";
function blue(t){return t<=0?"#697889":t<.25?"#295aa3":t<.6?"#317de6":"#68c7ff"}
let obSelect=null;
function muscleDetail(i){if(!OBDATA)return;const g=MUS[i],x=OBDATA.current.muscles[g],p=OBDATA.previous.muscles[g];
 $("#obDetail").innerHTML=`<div class="card" style="margin-top:8px;background:var(--card2)"><b>${g} · ${kg(x&&x.volume)}</b><div class="mut">${x?x.sets:0} serie fatte · periodo precedente: ${kg(p&&p.volume)}</div>
 ${Object.entries((x&&x.exercises)||{}).sort((a,b)=>b[1]-a[1]).map(([e,v])=>`<div class="row" style="margin-top:4px"><span>${esc(e)}</span><b style="text-align:right">${kg(v)}</b></div>`).join("")}</div>`;obSelect&&obSelect(g)}

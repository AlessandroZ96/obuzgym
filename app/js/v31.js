/* ObuzGym - v31.js (ObuzGym 3.1)
   E. storico della scheda a card (verde/rosso sul carico massimo) con "Vista tabella"
   G. sagoma muscolare vettoriale davanti/dietro (solo uomo) al posto del 3D
   4.0 offline: amici, archivio, schede private e di gruppo non esistono piu'. */
"use strict";
(function(){
const S31={tab:false,cells:{},map:{view:"front",mode:"vol",sel:null}};window.S31=S31;
const up=s=>s&&s.charAt(0).toUpperCase()+s.slice(1);
const num1=x=>x==null?"—":new Intl.NumberFormat("it-IT",{maximumFractionDigits:1}).format(x);

// ============================================================ E. storico della scheda
const gridTable=window.gridHtml;
function cellLabel(c,bw){if(!c||c.max==null)return "✕";return bw?(c.max?"+"+num1(c.max):"CL"):num1(c.max)}
function spark(vals){const v=vals.filter(x=>x!=null);if(v.length<2)return "";const mn=Math.min(...v),mx=Math.max(...v),r=mx-mn||1,w=120,h=30,n=vals.length;
 const pts=vals.map((x,i)=>x==null?null:[4+i*(w-8)/Math.max(1,n-1),h-4-(x-mn)/r*(h-8)]).filter(Boolean);
 return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" style="flex:0 0 auto"><polyline points="${pts.map(p=>p.map(z=>z.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#55b6ff" stroke-width="2"/>${pts.map(p=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.4" fill="#91deff"/>`).join("")}</svg>`}
window.gridHtml=function(d){
 if(S31.tab)return gridTable(d);
 const cards=d.items.map(it=>{
  const ent=d.sessions.map(s=>({s,c:(d.cells[it.id]||{})[s.id]})).filter(x=>x.c);
  S31.cells[it.id]={ent,bw:it.bw,name:it.name};
  const last=ent[ent.length-1],withMax=ent.filter(x=>x.c.max!=null),lm=withMax[withMax.length-1],pm=withMax[withMax.length-2];
  let delta="";if(lm&&pm){const df=lm.c.max-pm.c.max;delta=df>0?`<span style="color:#1fae5b;font-weight:800">▲ ${it.bw?"+":""}${num1(df)} kg</span>`:df<0?`<span style="color:#ff6b72;font-weight:800">▼ ${num1(df)} kg</span>`:`<span class="mut">= stesso carico</span>`}
  const recent=ent.slice(-8);
  return `<div class="g31" style="border-top:1px solid var(--line);padding:10px 0">
   <div class="row" style="align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(it.name)}</b> <span class="mut">${it.sets}×${it.failure?"sfin.":it.reps}${it.rest?` · ${it.rest}s`:""}</span><div>${pills(it)}</div>
    ${last?`<div style="margin-top:4px">Ultimo (${fd(last.s.date)}): <b>${esc(last.c.text)}</b> ${delta}</div>`:`<div class="mut" style="margin-top:4px">Non ancora eseguito</div>`}</div>
    ${spark(recent.map(x=>x.c.max))}</div>
   ${recent.length?`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${recent.map(x=>`<button type="button" class="btn sm" style="margin:0;padding:6px 9px;${x.c.color==="up"?"background:#1fae5b;color:#fff":x.c.color==="dn"?"background:#d9363e;color:#fff":"background:var(--card2);color:var(--tx);border:1px solid var(--line)"}${x.s.old_version?";font-style:italic":""}" onclick="gridDet(${it.id},${x.s.id})" aria-label="Dettaglio ${fd(x.s.date)}">${fd(x.s.date)} · ${cellLabel(x.c,it.bw)}</button>`).join("")}</div>`:""}
   <div id="gd_${it.id}"></div></div>`}).join("");
 return `<div class="card"><h3>${esc(d.name)}</h3><div class="mut" style="margin-top:-4px">Verde: carico massimo salito · rosso: sceso · ${it0(d)}</div>${cards||'<div class="mut">Nessun esercizio.</div>'}</div>`};
function it0(d){return d.sessions.some(s=>s.old_version)?"in corsivo: fatte con una versione precedente":"tocca una data per il dettaglio"}
window.gridDet=function(itemId,sid){const box=document.getElementById("gd_"+itemId),g=S31.cells[itemId];if(!box||!g)return;
 if(box.dataset.sid==String(sid)){box.innerHTML="";box.dataset.sid="";return}
 const e=g.ent.find(x=>x.s.id===sid);if(!e)return;box.dataset.sid=String(sid);
 box.innerHTML=`<div class="last" style="margin-top:8px"><b>${fd(e.s.date)}</b>${e.s.old_version?" · versione precedente":""} · volume ${kg(e.c.volume)}${e.c.sets.map((x,i)=>`<div style="margin-top:4px">Serie ${i+1}: ${x.done?`<b>${g.bw?(x.kg?"+"+num1(x.kg):"CL"):num1(x.kg)+" kg"} × ${x.reps}</b>`:`<span style="color:#ff8a90">✕ non fatta</span>`}${(x.drops||[]).map(dd=>` ↘ ${num1(dd.kg)} × ${dd.reps}`).join("")}</div>`).join("")}</div>`};

// ============================================================ G. sagoma muscolare
const SIL='M 100 50 L 92 52 Q 90 62 88 66 Q 74 68 62 72 Q 48 76 46 94 Q 42 116 42 140 Q 40 160 44 172 Q 36 190 34 214 Q 32 236 36 250 Q 32 264 34 280 Q 40 292 48 286 Q 54 268 50 250 Q 56 226 58 204 Q 60 186 58 170 Q 62 152 62 132 Q 64 118 66 110 Q 66 130 70 150 Q 72 160 72 170 Q 70 190 66 208 Q 60 240 62 272 Q 64 300 74 322 Q 68 348 72 380 Q 76 404 80 420 Q 74 434 74 446 L 94 448 Q 96 432 92 420 Q 96 396 96 366 Q 96 346 94 332 Q 100 300 99 268 Q 99 240 100 228 Z';
const HEAD='M 100 6 Q 81 6 81 29 Q 81 45 90 52 Q 95 56 100 56 Q 105 56 110 52 Q 119 45 119 29 Q 119 6 100 6 Z',EAR='M 82 24 Q 77 24 78 32 Q 79 40 83 40 Z',HAND='M 38 249 Q 33 262 35 280 Q 40 290 47 284 Q 52 268 50 249 Z',FOOT='M 80 419 Q 75 432 74 445 L 93 447 Q 95 432 91 419 Z';
const FARM='M 47 173 Q 39 192 37 214 Q 37 232 40 246 L 47 247 Q 51 228 54 208 Q 57 188 56 174 Q 52 170 47 173 Z',FARM2='M 52 176 Q 46 196 45 218 L 49 230 Q 52 210 55 192 Q 56 182 52 176 Z';
const FRONT=[{t:'base',d:SIL},{t:'skin',d:HEAD,o:1},{t:'skin',d:EAR},{t:'skin',d:HAND},{t:'skin',d:FOOT},
 {t:'m',m:'Collo',d:'M 89 50 Q 91 60 96 71 L 99 70 Q 96 60 92 49 Z',a:-20},{t:'m',m:'Trapezio',d:'M 88 60 Q 80 66 64 71 Q 74 73 84 71 Q 90 68 92 64 Z',a:70},
 {t:'m',m:'Petto',d:'M 98 77 L 80 76 Q 68 80 62 96 Q 63 110 72 117 Q 84 123 98 120 Z',a:-65},{t:'m',m:'Spalle',d:'M 64 73 Q 50 76 47 92 Q 45 106 49 116 Q 55 104 61 96 Q 68 86 76 79 Q 72 74 64 73 Z',a:-10},
 {t:'m',m:'Bicipiti',d:'M 52 112 Q 46 128 45 148 Q 46 162 51 168 Q 57 156 59 138 Q 60 122 57 108 Z',a:4},{t:'m',m:'Avambracci',d:FARM,a:14},{t:'m',m:'Avambracci',d:FARM2,a:20},
 {t:'m',m:'Addome',d:'M 85 124 Q 74 128 70 148 Q 70 170 74 190 Q 80 204 88 210 Q 86 196 86 180 Q 85 150 85 124 Z',a:-30},{t:'m',m:'Addome',d:'M 99 124 L 89 125 Q 86 133 87 141 L 99 141 Z',a:0},
 {t:'m',m:'Addome',d:'M 99 144 L 87 144 Q 86 152 87 160 L 99 160 Z',a:0},{t:'m',m:'Addome',d:'M 99 163 L 87 163 Q 86 171 88 179 L 99 179 Z',a:0},{t:'m',m:'Addome',d:'M 99 182 L 88 182 Q 88 196 92 206 Q 96 214 99 216 Z',a:0},
 {t:'m',m:'Quadricipiti',d:'M 69 212 Q 61 240 63 278 Q 66 304 77 318 Q 76 290 76 262 Q 75 234 74 214 Z',a:8},{t:'m',m:'Quadricipiti',d:'M 76 214 Q 79 242 79 268 Q 79 292 80 314 Q 86 300 88 272 Q 89 244 85 220 Q 81 214 76 214 Z',a:0},
 {t:'m',m:'Quadricipiti',d:'M 87 222 Q 91 244 90 272 Q 89 296 83 318 Q 92 322 96 314 Q 99 292 98 262 Q 97 238 92 226 Z',a:-12},{t:'tendon',d:'M 77 321 Q 85 316 93 320 Q 96 330 92 339 Q 84 343 78 337 Q 75 328 77 321 Z'},
 {t:'m',m:'Polpacci',d:'M 75 340 Q 70 362 72 386 Q 75 404 80 416 L 85 416 Q 84 392 84 366 Q 84 350 82 340 Z',a:4},{t:'m',m:'Polpacci',d:'M 86 342 Q 94 354 95 372 Q 94 392 90 410 L 87 412 Q 88 388 87 366 Q 86 352 86 342 Z',a:-6}];
const BACK=[{t:'base',d:SIL},{t:'skin',d:HEAD,o:1},{t:'skin',d:EAR},{t:'skin',d:HAND},{t:'skin',d:FOOT},
 {t:'m',m:'Trapezio',d:'M 100 46 L 92 50 Q 89 62 78 68 Q 66 72 62 76 Q 78 80 88 94 Q 95 116 100 152 Z',a:-55},{t:'m',m:'Spalle',d:'M 62 77 Q 50 80 47 94 Q 45 108 49 117 Q 56 106 62 98 Q 70 90 76 84 Q 70 79 62 77 Z',a:12},
 {t:'m',m:'Dorsali',d:'M 86 94 Q 76 86 66 92 Q 63 104 68 113 Q 79 118 92 114 Q 90 102 86 94 Z',a:-70},{t:'m',m:'Dorsali',d:'M 92 117 Q 80 121 68 116 Q 66 134 70 152 Q 78 172 94 184 Q 98 186 99 184 L 99 160 Q 96 136 92 117 Z',a:-38},
 {t:'m',m:'Lombari',d:'M 100 150 Q 94 154 91 164 Q 88 184 89 198 Q 93 206 100 207 Z',a:0},{t:'m',m:'Tricipiti',d:'M 50 114 Q 43 132 44 152 Q 46 166 52 170 Q 58 156 60 138 Q 60 122 58 110 Z',a:-4},
 {t:'m',m:'Avambracci',d:FARM,a:-12},{t:'m',m:'Glutei',d:'M 70 196 Q 66 204 67 212 Q 76 204 90 203 Q 82 196 70 196 Z',a:60},{t:'m',m:'Glutei',d:'M 100 205 Q 86 202 74 206 Q 64 216 65 234 Q 70 250 86 253 Q 97 252 100 246 Z',a:45},
 {t:'m',m:'Femorali',d:'M 67 254 Q 63 280 68 306 Q 73 320 80 324 Q 82 296 80 270 Q 78 258 74 254 Z',a:6},{t:'m',m:'Femorali',d:'M 80 256 Q 86 280 84 324 Q 90 324 94 312 Q 98 290 96 264 Q 92 256 86 254 Z',a:-6},
 {t:'tendon',d:'M 78 326 Q 86 322 94 326 Q 95 334 92 338 Q 84 340 78 336 Z'},{t:'m',m:'Polpacci',d:'M 76 336 Q 69 352 70 372 Q 73 388 81 396 Q 84 378 84 358 Q 84 344 82 336 Z',a:6},
 {t:'m',m:'Polpacci',d:'M 85 336 Q 94 346 95 366 Q 94 386 87 398 Q 86 378 87 358 Q 87 346 85 336 Z',a:-6},{t:'m',m:'Polpacci',d:'M 74 397 Q 77 408 80 416 L 90 416 Q 92 406 92 397 Q 86 405 83 405 Q 78 404 74 397 Z',a:0}];
const mir=d=>d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g,(s,a,b)=>(200-(+a)).toFixed(1)+" "+b);
const pid=a=>"f31"+(a<0?"m"+(-a):a),near=a=>Math.max(-90,Math.min(90,Math.round(a/2)*2));
function ensureDefs(){if(document.getElementById("f31defs"))return;const ns="http://www.w3.org/2000/svg",sv=document.createElementNS(ns,"svg");sv.setAttribute("width","0");sv.setAttribute("height","0");sv.setAttribute("aria-hidden","true");sv.style.position="absolute";
 const a=[];for(let x=-90;x<=90;x+=2)a.push(x);
 sv.innerHTML=`<defs id="f31defs">${a.map(x=>`<pattern id="${pid(x)}" patternUnits="userSpaceOnUse" width="2.6" height="2.6" patternTransform="rotate(${x})"><line x1=".6" y1="0" x2=".6" y2="2.6" stroke="rgba(0,0,0,.25)" stroke-width=".55"/></pattern>`).join("")}<linearGradient id="f31shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>`;document.body.appendChild(sv)}
function lerp(c1,c2,t){const p=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));const a=p(c1),b=p(c2);return "rgb("+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(",")+")"}
const ANAT=["#c75a4c","#cf6556","#bd5044"];const hsh=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,0);
function where(m){return [FRONT.some(e=>e.m===m)?"front":null,BACK.some(e=>e.m===m)?"back":null].filter(Boolean)}
function fig(view,vol,mx){const st=S31.map,L=view==="front"?FRONT:BACK;let out="",clip="";
 const col=m=>{if(st.mode==="anat")return ANAT[hsh(m)%3];const v=vol[m]||0;if(!v)return "#4b5668";const t=Math.min(1,v/mx);return t<.5?lerp("#1f4a8f","#317de6",t/.5):lerp("#317de6","#6fd3ff",(t-.5)/.5)};
 for(const e of L)for(const m of (e.o?[0]:[0,1])){const d=m?mir(e.d):e.d;
  if(e.t==="m"){out+=`<g class="m31" data-m="${e.m}" style="cursor:pointer"><path d="${d}" fill="${col(e.m)}" stroke="${st.sel===e.m?"#ffcc33":st.mode==="anat"?"#86352c":"#070d18"}" stroke-width="${st.sel===e.m?1.7:.5}" stroke-linejoin="round"/><path d="${d}" fill="url(#${pid(near(m?-e.a:e.a))})" style="pointer-events:none"/></g>`}
  else{const f=st.mode==="anat"?{base:"#efe0d6",skin:"#f1d6c4",tendon:"#f6ebe3"}[e.t]:{base:"#1d2533",skin:"#2a3445",tendon:"#2a3445"}[e.t];
   out+=`<path d="${d}" fill="${f}" stroke="${st.mode==="anat"?"#cfb3a1":"#36445a"}" stroke-width=".5"/>`;if(e.t==="base")clip+=`<path d="${d}"/>`}}
 return `<div style="flex:1 1 0;max-width:230px;min-width:0;text-align:center"><svg viewBox="0 0 200 460" role="img" aria-label="Sagoma, vista ${view==="front"?"davanti":"dietro"}" style="width:100%;height:auto;display:block"><defs><clipPath id="f31c${view}">${clip}</clipPath></defs>${out}<rect x="0" y="0" width="200" height="460" fill="url(#f31shade)" clip-path="url(#f31c${view})" style="pointer-events:none"/></svg><div class="mut" style="font-size:11px">${view==="front"?"Davanti":"Dietro"}</div></div>`}
function bodyMap(el,r){if(!el)return;ensureDefs();const vol={};for(const [k,v] of Object.entries(r.current.muscles||{}))vol[k]=v.volume;const mx=Math.max(1,...Object.values(vol));
 const seg=(k,opts)=>`<div class="seg31" data-k="${k}" style="display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden">${opts.map(([v,t])=>`<button type="button" data-v="${v}" style="border:0;padding:7px 10px;font-weight:700;cursor:pointer;${S31.map[k]===v?"background:var(--acc);color:#fff":"background:var(--card2);color:var(--tx)"}">${t}</button>`).join("")}</div>`;
 const draw=()=>{const v=S31.map.view;el.innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0">${seg("view",[["front","Davanti"],["back","Dietro"],["both","Entrambe"]])}${seg("mode",[["vol","Volume"],["anat","Anatomico"]])}</div>
  <div class="flip31" style="display:flex;justify-content:center;gap:10px;transition:transform .2s ease-in">${v==="both"?fig("front",vol,mx)+fig("back",vol,mx):fig(v,vol,mx)}</div>
  ${S31.map.mode==="vol"?`<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mut);margin-top:6px"><span>0 kg</span><div style="flex:1;height:8px;border-radius:6px;background:linear-gradient(90deg,#1f4a8f,#317de6,#6fd3ff)"></div><span>alto</span></div>`:""}`};
 let busy=false;
 const flipTo=v=>{const f=el.querySelector(".flip31");if(busy||!f||S31.map.view==="both"||v==="both"||matchMedia("(prefers-reduced-motion: reduce)").matches){S31.map.view=v;draw();return}
  busy=true;f.style.transform="rotateY(90deg)";setTimeout(()=>{S31.map.view=v;draw();const g=el.querySelector(".flip31");g.style.transition="none";g.style.transform="rotateY(-90deg)";void g.offsetWidth;g.style.transition="";g.style.transform="rotateY(0deg)";setTimeout(()=>busy=false,220)},200)};
 el.onclick=ev=>{const b=ev.target.closest(".seg31 button");if(b){const k=b.parentElement.dataset.k;if(k==="view")flipTo(b.dataset.v);else{S31.map[k]=b.dataset.v;draw()}return}
  const m=ev.target.closest(".m31");if(m&&typeof muscleDetail==="function")muscleDetail(MUS.indexOf(m.dataset.m))};
 obSelect=g=>{S31.map.sel=g;const w=where(g);if(S31.map.view!=="both"&&w.length===1&&w[0]!==S31.map.view)flipTo(w[0]);else draw()};
 el.style.perspective="900px";draw()}
Pages.progress=async()=>{const [r,o]=await Promise.all([api("GET","/api/analysis?"+new URLSearchParams(OB)),api("GET","/api/progress")]);OBDATA=r;
 const mx=Math.max(1,...Object.values(r.current.muscles).map(m=>m.volume));S31.map.sel=null;
 AFTER=()=>{bodyMap($("#obMap"),r);drawExercise()};
 return hdr("Progressi","home")+periodCard("Aggiorna progressi")+
 (o.top?`<div class="grid"><div class="card"><div class="mut">Carico più alto (sempre)</div><div class="big">${fn(o.top.kg)} kg</div><div class="mut">${esc(o.top.name)}</div></div>
 <div class="card"><div class="mut">Più serie fatte (sempre)</div><div class="big">${o.most.n}</div><div class="mut">${esc(o.most.name)}</div></div></div>`:"")+
 `<section class="card"><div class="mut">MAPPA DEL VOLUME · ${fd(r.start)} → ${fd(r.end)}</div><div class="big">${kg(r.current.volume)}</div><div class="mut">Tocca un muscolo per il dettaglio.</div>
 <div id="obMap"></div><div class="mut" style="margin-top:6px">Grigio: nessun volume nel periodo. Il volume di ogni esercizio è diviso tra i muscoli secondo le sue percentuali.</div>
 <div id="obDetail"></div><div class="grid" style="margin-top:8px">${MUS.map((g,i)=>`<button class="btn sec" onclick="muscleDetail(${i})" style="margin:0;text-align:left;border-left:4px solid ${blue((r.current.muscles[g]?.volume||0)/mx)}">${g}<br><span class="mut">${kg(r.current.muscles[g]?.volume)}</span></button>`).join("")}</div></section>`+
 dayGraph(r)+exerciseChart(r)};

})();

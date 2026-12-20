/* ObuzGym Offline - boot.js
   Avvio: apre il database sul telefono e mostra la Home (o il benvenuto al primo avvio). */
"use strict";
(async()=>{
 try{await Store.open()}
 catch(e){console.error(e);$("#app").innerHTML=`<div class="card" style="margin-top:40px"><h3>ObuzGym non riesce ad aprire i dati</h3><div class="mut">${esc(e&&e.message||e)}</div><button class="btn wide" onclick="location.reload()">Riprova</button></div>`;return}
 ME=await api("GET","/api/me");
 if(!ME)return go("welcome");
 const act=await api("GET","/api/sessions/active");
 if(act&&typeof REST!=="undefined"&&REST&&REST.sid===act.session.id){buildW(act);return go("workout")}
 go("home")})();
// app installabile e utilizzabile senza rete (quando servita da un indirizzo https)
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol))window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));

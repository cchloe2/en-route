// Interface : formulaire, classement, carte de France et fiche itinéraire.
import {DEF,CITIES,BASE,TAGS,MOIS,DATA,ROUTES,PHOTOS,st,save,params,hav,addPlace,label,WEEKENDS,weekendMonth,TODAY,LAST,iso,day,loadForecast,sky,FU,FUN,fi,FUEL,loadFuel,inBox,around,along,literPrice,net,loadRoute,tollOf,
  CONSO,isEV,energy,co2Car,PLUGS,loadPlugs,plugBox,chargeStops,variants,picked,pickRoute,forgetPicks,stepsOf,roadOf,loadVariants,CAL,loadCalendar,busy,rush,LV,CO2,options,wxScore,computeSolo,computeGrp,abroad,crossed,ferry,vignettes,vigE,frPrice} from "./core.js";
import {PAYS,ZONES,NATIONAL,ccOf,around as lands} from "./pays.js";
import {T,reset,points,legs,nights,direct,addStop,tour,others,timeAt,timeline,waited,riders} from "./trip.js";
import {places,whereAmI,roadWeather,sights,holidaysIn,lodgings,placePhoto} from "./live.js";
import {RoadMap} from "./map.js";
import {accountsOn,back as fromLogin,session,whoIsIt,withGoogle,byMail,signOut,pull,push,forget} from "./compte.js";
import {LOTS,loadLots,lotsNear,parkCost,refreshFree} from "./parking.js";
import {dayOptions,pick as bestOf,weatherAt} from "./depart.js";

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cap=s=>s?s[0].toUpperCase()+s.slice(1):"";
const aN=n=>n.replace(/^Le /,"au ").replace(/^Les /,"aux ").replace(/^Île/,"à l'île").replace(/^Gorges/,"aux gorges").replace(/^(?!au |aux |à )/,"à ");
const deN=n=>n.replace(/^Le /,"du ").replace(/^Les /,"des ").replace(/^Île/,"de l'île").replace(/^Gorges/,"des gorges").replace(/^(?!du |des |de l)((?!Heid)[AÀEÉIOUYH])?/,(m,v)=>v?"d'"+v:"de ");
const fE=e=>Math.round(e)+" €";
const MODE={train:"Train",car:"Voiture",cov:"Covoiturage"};

// --- trois usages : trouver une idée, préparer un trajet, se retrouver entre amis ---
const FRESH=!st.fn;
const setFn=f=>{st.fn=f;st.tab=f==="amis"?"grp":"solo"};
setFn(st.fn||(st.tab==="grp"?"amis":"idee"));

// --- formulaire ---
const byName=L=>[...L].sort((a,b)=>a.n.localeCompare(b.n,"fr"));
const opt=(c,sel)=>`<option value="${c.i}"${c.i===sel?" selected":""}>${esc(label(c))}</option>`;
const own=sel=>{const L=CITIES.filter(c=>c.own);return L.length?`<optgroup label="Tes lieux">${L.map(c=>opt(c,sel)).join("")}</optgroup>`:""};
const towns=(t,sel)=>["FR",...Object.keys(PAYS).filter(k=>k!=="FR").sort((a,b)=>PAYS[a].n.localeCompare(PAYS[b].n,"fr"))].map(cc=>{const L=CITIES.slice(0,BASE).filter(c=>c.cc===cc);return L.length?`<optgroup label="${cc==="FR"?t:PAYS[cc].n}">${byName(L).map(c=>opt(c,sel)).join("")}</optgroup>`:""}).join("");
const cityOpts=sel=>`<option value="?">Autre lieu ou ma position…</option>`+own(sel)+towns("France",sel);
function fillCities(){
  $("#dep").innerHTML=cityOpts(st.dep);
  $("#to").innerHTML=`<option value="">${st.fn==="amis"?"Non, propose-nous":"Choisis ta destination"}</option><option value="?">Autre lieu…</option>`+own(trip)+towns("France",trip);
  renderPpl();
}
$("#mo").innerHTML=`<optgroup label="Week-ends à venir, avec prévisions">`+WEEKENDS.map((w,k)=>`<option value="w${k}">${["Ce week-end","Week-end prochain","Dans deux semaines"][k]}, ${day(w[0],{day:"numeric",month:"short"})}</option>`).join("")+`</optgroup><optgroup label="Plus tard, d'après les moyennes">`+MOIS.map((m,i)=>`<option value="${i}">${cap(m)}</option>`).join("")+`</optgroup>`;
$("#mo").value=st.q??(st.wk!==null?"w"+st.wk:st.mo);if($("#mo").selectedIndex<0)$("#mo").selectedIndex=0;
$("#tags").innerHTML=TAGS.map(t=>`<label><input type="checkbox" value="${t}"${st.tags.includes(t)?" checked":""}>${t[0].toUpperCase()+t.slice(1)}</label>`).join("");
$("#mh").value=st.mh;$("#bu").value=st.bu;$("#nb").value=st.nb;
$$("#modes input").forEach(i=>i.checked=st.modes.includes(i.value));
$$("#ou input").forEach(i=>i.checked=st.ou.includes(i.value));
$$("#wx input").forEach(i=>i.checked=i.value===st.wx);
$$("#veh input").forEach(i=>i.checked=i.value===st.veh);
const NUMS=["er","bat","ec","pw","ph","pp","cr"];
const fillCar=()=>{for(const k of [...NUMS,"px","pe"]) $("#"+k).value=st[k]??"";$("#fc").value=st[CONSO[st.veh]||"fc"]};
fillCar();
function renderPpl(){
  $("#ppl").innerHTML=st.ppl.map((p,i)=>`<div class="row"><input type="text" aria-label="Prénom" value="${esc(p.n)}" data-i="${i}" data-k="n"><select aria-label="Ville de départ" data-i="${i}" data-k="c">${cityOpts(p.c)}</select><button type="button" aria-label="Retirer" data-rm="${i}"${st.ppl.length<=2?" disabled":""}>✕</button></div>`).join("");
  $("#addp").hidden=st.ppl.length>=6;
}

function read(){
  if(st.fn==="trajet"){const k=DD?WEEKENDS.findIndex(w=>w.includes(DD)):-1;st.wk=k>=0?k:null;st.mo=DD?+DD.slice(5,7)-1:TODAY.getMonth()} // la date exacte remplace « Quand »
  else{const m=st.q=$("#mo").value;st.wk=m[0]==="w"?+m[1]:null;st.mo=st.wk!==null?weekendMonth(st.wk):+m}
  st.dep=+$("#dep").value;st.mh=+$("#mh").value;st.bu=+$("#bu").value;
  st.nb=Math.max(1,Math.min(7,+$("#nb").value||1));
  st.modes=$$("#modes input:checked").map(i=>i.value);st.ou=$$("#ou input:checked").map(i=>i.value);
  st.tags=$$("#tags input:checked").map(i=>i.value);
  st.wx=($("#wx input:checked")||{}).value||"any";
  for(const k of NUMS){const e=$("#"+k),v=+e.value;if(v>0&&v<=+e.max)st[k]=v}
  if(CONSO[st.veh]){const v=+$("#fc").value;if(v>0&&v<=20)st[CONSO[st.veh]]=v}
  for(const k of ["px","pe"]){const v=$("#"+k).value;st[k]=v===""||!isFinite(+v)?null:+v}
}


// --- affichage ---
const K=.688354575693754,SX=96.84931141697876;
const xy=c=>[(c.lo+5.3)*K*SX,(51.2-c.la)*SX];
const pic=c=>c.own||!PHOTOS[c.n]?c.wp||null:PHOTOS[c.n];
// un horaire réel s'affiche à la minute ; une estimation est arrondie à 5 min
const fT=(h,real)=>{const m=real?Math.round(h*60):Math.round(h*12)*5;return m<60?m+"\u00a0min":Math.floor(m/60)+"\u00a0h"+(m%60?"\u00a0"+String(m%60).padStart(2,"0"):"")};
const IN={train:"en train",car:"en voiture",cov:"en covoiturage"};
const mxReal=r=>!!r.legs.find(l=>l.h===r.mx).real;
const wTxt=w=>w.F?`${Math.round(w.T)} °C, ${sky(w.F.code)}, ${Math.round(w.F.p)} % de risque de pluie`:`${Math.round(w.T)} °C et ${Math.round(w.R)} jours de pluie en moyenne en ${MOIS[st.mo]}`;
const euro=(o,m)=>(m==="train"?`${Math.round(o.lo)} à ${fE(o.hi)}`:fE(o.cost)).replace(/ /g,"\u00a0");
let LIST=[],ORIG=[],all=false,sel=null,hero=0,HERO=null;

function setHero(c){
  const p=c&&pic(c),a=$("#hcredit"),now=$("#h"+hero);
  if(c&&!p&&c.wp===undefined){c.wp=null;placePhoto(c).then(x=>{c.wp=x;if(x&&HERO===c)setHero(c)}).catch(()=>{})} // lieu sans photo préparée : on la cherche sur Wikipédia
  HERO=c;a.hidden=!p;
  if(!p){now.classList.remove("on");return}
  a.href=p.page;a.textContent=`${p.what?p.what+(/^[aeiouyhàâéèêîôû]/i.test(c.n)?", près d’":", près de ")+c.n:c.n}, photo ${p.by} (${p.lic})`;
  if(now.dataset.c===c.n){now.classList.add("on");return}
  const nx=$("#h"+(1-hero));hero=1-hero;nx.dataset.c=c.n;
  nx.onload=()=>{if($("#h"+hero)!==nx)return;nx.classList.add("on");now.classList.remove("on")};
  nx.style.objectPosition=p.pos||"50% 50%";nx.alt=p.alt||c.n;nx.src=p.f;
}
function photo(c){const p=pic(c);return `<div class="ph">${p?`<img src="${esc(p.f)}" alt="${esc(p.alt||c.n)}" loading="lazy" style="object-position:${esc(p.pos||"50% 50%")}">`:""}</div>`}
function modeRows(r){ // le mode retenu est déjà affiché au-dessus : ici, les autres possibilités
  const o=["train","car","cov"].filter(m=>m!==r.b.m&&r.opts[m]);
  return o.length?`<table class="ms">`+o.map(m=>{const x=r.opts[m],via=x.via&&x.via.length?` title="${esc(x.via.join(", "))}"`:"";
    return `<tr${via}><td>${IN[m][0].toUpperCase()+IN[m].slice(1)}</td><td>${fT(x.h,x.real)}</td><td>${euro(x,m)}</td></tr>`}).join("")+`</table>`:"";
}
const head=r=>`<header><h3><button type="button" data-open="${r.d.i}" aria-label="Voir l'itinéraire vers ${esc(r.d.n)}">${esc(r.d.n)}</button></h3><span class="sc">${r.score}<small>/100</small></span></header>`;
const tagsTxt=r=>(r.d.cc==="FR"?"":`<b>${PAYS[r.d.cc].n}</b>, `)+esc(r.ts.hit.length?r.ts.hit.join(", "):r.d.t.join(", "));
function cardSolo(r){
  return `<article class="c" id="c${r.d.i}" data-c="${r.d.i}">${photo(r.d)}${head(r)}<p class="k"><b>${fT(r.b.h,r.b.real)}</b> ${IN[r.b.m]}, ${euro(r.b,r.b.m)} A/R</p><p class="w">${esc(wTxt(r.w))}</p><p class="w">${tagsTxt(r)}</p>${modeRows(r)}<span class="see">Voir l'itinéraire</span></article>`;
}
function cardGrp(r){
  const mx=Math.max(st.mh,r.mx);
  return `<article class="c" id="c${r.d.i}" data-c="${r.d.i}">${photo(r.d)}${head(r)}<p class="k"><b>${fT(r.mx,mxReal(r))}</b> au plus, ${fT(r.sp,r.legs.every(l=>l.real||l.m==="home"))} d'écart</p><p class="w">${esc(wTxt(r.w))}</p><div class="leg">${r.legs.map((l,i)=>`<div${l.h===r.mx?' class="mx"':""}><span>${esc(st.ppl[i].n||"?")}, ${esc(CITIES[st.ppl[i].c].n)}</span><span>${l.m==="home"?"sur place":`${fT(l.h,l.real)} ${IN[l.m]}, ${fE(l.cost)}`}</span><i style="--w:${l.h/mx*100}%"></i></div>`).join("")}</div><span class="see">Voir les itinéraires</span></article>`;
}

let F=[0,0,1000,968]; // cadre de la carte des idées : la France, élargi quand un pays voisin est proposé
const at=c=>{const [x,y]=xy(c);return [(x-F[0])/F[2]*100,(y-F[1])/F[3]*100]};
function frame(){
  const wide=[...LIST.map(r=>r.d),...ORIG].some(c=>c.cc!=="FR"),n=wide?[-85,-165,1178,1140]:[0,0,1000,968];if(n[0]===F[0]&&$("#nb2"))return;F=n;
  const svg=$("#map svg");svg.setAttribute("viewBox",F.join(" "));
  if(!$("#nb2"))svg.insertAdjacentHTML("afterbegin",`<path id="nb2" d="${lands().map(r=>"M"+r.map(([lo,la])=>xy({la,lo}).map(v=>v.toFixed(1)).join(" ")).join("L")+"Z").join("")}"/>`);
}
function drawMap(){
  if(trip!==null){drawTrip();return}
  const box=$("#map"),W=box.clientWidth,H=box.clientHeight;if(!W)return;
  const og=new Set(ORIG.map(o=>o.i)),rank=new Map(LIST.map((r,k)=>[r.d.i,k]));frame();
  const used=[],hit=b=>used.some(u=>b[0]<u[2]&&b[2]>u[0]&&b[1]<u[3]&&b[3]>u[1])||b[0]<0||b[2]>W||b[1]<0||b[3]>H;
  const top=LIST.slice(0,3).map(r=>at(r.d));
  let h="";
  for(const o of ORIG){ // le nom de la ville de départ se place du côté opposé à la destination en tête
    const [x,y]=at(o),px=x*W/100,py=y*H/100,wn=o.n.length*8+34,left=top[0]&&top[0][0]>x&&px>wn;
    used.push(left?[px-wn,py-13,px+12,py+13]:[px-12,py-13,px+wn,py+13]);
    h+=`<div class="from${left?" l":""}" style="left:${x}%;top:${y}%"><span>${esc(o.n)}</span></div>`}
  for(const r of LIST){ // les mieux classées gardent leur étiquette, les autres deviennent un point si la place manque
    if(og.has(r.d.i)) continue;
    const solo=st.tab==="solo",[x,y]=at(r.d),px=x*W/100,py=y*H/100,k=rank.get(r.d.i),t=fT(solo?r.b.h:r.mx,solo?r.b.real:mxReal(r)),w=t.length*7.4+22;
    const tries=k<3?[[0,0],[0,-24],[w/2+9,0],[0,24],[-w/2-9,0],[w/2+9,-24],[w/2+9,24],[-w/2-9,24],[-w/2-9,-24]]:[[0,0]];
    const o=tries.find(([dx,dy])=>!hit([px+dx-w/2-1,py+dy-15,px+dx+w/2+1,py+dy+15]));
    if(o){used.push([px+o[0]-w/2-1,py+o[1]-15,px+o[0]+w/2+1,py+o[1]+15]);if(o[0]||o[1])h+=`<span class="dot" style="left:${x}%;top:${y}%"></span>`}
    h+=`<button type="button" class="${o?"pin"+(k<3?" top":""):"dot"}" data-c="${r.d.i}" style="left:${o?x+o[0]/W*100:x}%;top:${o?y+o[1]/H*100:y}%" aria-label="${esc(r.d.n)}, ${t}">${o?t:""}</button>`;
  }
  for(const c of CITIES) if(c.dest&&!rank.has(c.i)&&!og.has(c.i)&&(c.cc==="FR"||F[0])){const [x,y]=at(c);h+=`<span class="dot off" style="left:${x}%;top:${y}%"></span>`}
  $("#pins").innerHTML=h;lines();
}
function lines(){
  const t=sel!==null?LIST.filter(r=>r.d.i===sel):LIST.slice(0,1);let g="";
  for(const r of t) for(const o of ORIG){const [a,b]=xy(o),[c,d]=xy(r.d);g+=`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`}
  $("#lay").innerHTML=g;
  $$("#pins [data-c]").forEach(e=>e.classList.toggle("on",+e.dataset.c===sel));
  $$("#pins .tip").forEach(e=>e.remove());
  if(sel!==null&&t[0]){const [x,y]=at(t[0].d),e=document.createElement("div");e.className="tip";e.textContent=t[0].d.n;e.style.cssText=`left:${Math.min(88,Math.max(12,x))}%;top:${y}%`;$("#pins").append(e)}
}
const pick=i=>{if(i===sel||trip!==null)return;sel=i;lines()};

function cards(){
  const solo=st.tab==="solo",n=LIST.length,show=all?LIST:LIST.slice(0,innerWidth<761?6:12);
  $("#cards").innerHTML=n?show.map(solo?cardSolo:cardGrp).join(""):`<div class="empty">${!st.ou.length?"Coche « France » ou « Pays voisins ».":solo?"Augmente le trajet maximum ou le budget, ou retire une envie.":"Personne ne doit dépasser "+fT(st.mh)+" de trajet. Augmente la limite ou le budget, ou retire une envie."}</div>`;
  const left=n-show.length;$("#more").hidden=left<=0;$("#more").textContent=left===1?"Afficher la dernière destination":`Afficher les ${left} autres destinations`;
}
// --- fiche itinéraire ---
let trip=null,TM="car",WHO=0,PLEIN="moy",AR=true,DD=null,DET="",VDET="",LEG=0,ABORT=null,TMAP=null;
let PARKS={},PKAT=null,PKM={}; // parking choisi à chaque lieu, lieu affiché, durée de stationnement choisie
const fP=p=>p.toFixed(3).replace(".",",")+" €", fC=e=>e.toFixed(2).replace(".",",")+" €", fK=k=>(k<10?k.toFixed(1).replace(".",","):Math.round(k))+" km";
const clock=m=>{m=Math.round(m)%1440;return Math.floor(m/60)+" h "+String(m%60).padStart(2,"0")};
const pointAt=(S,k)=>{const g=S.find(g=>k<=g.k0+g.km)||S[S.length-1];return g.p[Math.min(g.p.length-1,Math.max(0,Math.round((g.p.length-1)*(k-g.k0)/g.km)))]};
const who=()=>st.tab==="solo"?CITIES[st.dep]:CITIES[(st.ppl[WHO]||st.ppl[0]).c];
let ON=[],ONKEY=null,PLAN=null; // stations proches de la route affichée, et arrêts de recharge
function pumps(a,r,S){ // stations proposées : au départ, sur la route, sur autoroute
  if(!FUEL||isEV()) return [];
  const f=fi(),out=[],v=around(a);
  if(v?.bas[f]){const s=FUEL.S[v.bas[f][0]];out.push({id:"dep",j:v.bas[f][0],lb:"La moins chère au départ",s,p:s[5][f],d:`à ${fK(v.bas[f][1])} du départ`,k:0})}
  if(!S.length) return out;
  const on=ON,free=on.filter(o=>!o.s[4]&&o.s[5][f]&&o.k>15&&o.k<r.km-5).sort((x,y)=>x.s[5][f]-y.s[5][f]||x.d-y.d)[0];
  if(free&&free.j!==out[0]?.j)out.push({id:"rte",j:free.j,lb:"La moins chère sur la route",s:free.s,p:free.s[5][f],d:`au km ${Math.round(free.k)}, à ${fK(Math.max(.1,free.d))} de l'itinéraire`,k:free.k});
  const au=on.filter(o=>o.s[4]&&o.side>=0&&o.k>10),high=au.filter(o=>o.s[5][f]).sort((x,y)=>x.s[5][f]-y.s[5][f])[0];
  if(high)out.push({id:"aut",j:high.j,lb:"La moins chère sans quitter l'autoroute",s:high.s,p:high.s[5][f],d:`au km ${Math.round(high.k)}`,k:high.k});
  if(PLEIN[0]==="s"){ // station choisie sur la carte
    const j=+PLEIN.slice(1),s=FUEL.S[j],o=on.find(o=>o.j===j),q=out.find(q=>q.j===j);
    if(q)PLEIN=q.id;
    else if(s&&s[5][f])out.push({id:PLEIN,j,lb:"Ta station",s,p:s[5][f],d:o?`au km ${Math.round(o.k)}`:"hors de l'itinéraire",k:o?o.k:0});
    else PLEIN="moy";
  }
  return out;
}
const SV=["toilettes","restauration","bornes électriques"];
const addr=s=>esc([s[2],s[2].toLowerCase().includes(s[3].toLowerCase())?"":s[3]].filter(Boolean).join(", "));
const shield=n=>`<span class="rn ${/^[ANME]/.test(n)?n[0]:""}">${esc(n)}</span>`;
function near(S,P0){ // villes du projet à moins de 12 km de la route
  const P=S.flatMap(g=>{const e=Math.max(1,Math.floor(g.p.length/40));return g.p.filter((_,i)=>i%e===0).map((p,i,q)=>({...p,k:g.k0+g.km*i/Math.max(1,q.length-1)}))}),L=S[S.length-1].k0+S[S.length-1].km;
  return CITIES.slice(0,BASE).filter(c=>!P0.includes(c)&&c.dest).map(c=>{let m=99,k=0;for(const p of P){if(Math.abs(p.la-c.la)>.12)continue;const d=hav(c,p);if(d<m){m=d;k=p.k}}return {c,m,k}}).filter(x=>x.m<12&&x.k>25&&x.k<L-20).sort((x,y)=>x.k-y.k);
}
const depDay=()=>DD||(st.fn!=="trajet"&&st.wk!==null?WEEKENDS[st.wk][0]:null);
const addDays=(d,n)=>{const x=new Date(d+"T12:00");x.setDate(x.getDate()+n);return iso(x)};
const agoTxt=()=>{const m=Math.round((Date.now()-FUEL.at)/6e4);return FUEL.live&&m<60?(m<2?"à l'instant":`il y a ${m} min`):"le "+new Date(FUEL.at).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"numeric",minute:"2-digit"})};
const wiki=t=>"https://fr.wikipedia.org/wiki/"+encodeURIComponent(t.replace(/ /g,"_"));
const mins=m=>m<60?m+" min":fT(m/60,true);
const num=v=>String(v).replace(".",",");

/** Tous les chiffres du voyage affiché. */
function count(){
  const solo=st.tab==="solo",o=who(),d=CITIES[trip],nb=solo?st.nb:1,P={...params(),nb,rt:AR&&st.nt+nights()<=7},n=AR?2:1;T.on=solo;
  const R=tour(o,d,P,n),S=R.S,W=pumps(o,R,S),Wk=W.find(w=>w.id===PLEIN);if(!Wk)PLEIN="moy";
  const lp=Wk&&st.px===null?Wk.p:literPrice(o),E=energy(R.all.km,lp),VG=vignettes(R.roads),tot=E.cost+R.all.toll+vigE(R.roads),A=riders(o,d,R,tot,n,nb),per=(tot-A.sum)/nb;
  return {solo,o,d,nb,P,n,R,S,W,Wk,lp,E,VG,tot,A,per,opt:{car:{h:R.h,cost:per,real:R.known},...others(o,d,P,n)}};
}
function mainRoads(v,other){ // deux ou trois grandes routes, dans l'ordre du trajet ; celles que la première route n'a pas passent devant
  const G=new Map();let km=0;for(const g of stepsOf(v)){km+=g.km;if(g.n)G.set(g.n,(G.get(g.n)||0)+g.km)}
  const L=[...G].filter(x=>x[1]>km*.07),own=x=>other&&!other.has(x[0])?1:0,top=L.sort((a,b)=>b[1]*(1+own(b)*4)-a[1]*(1+own(a)*4)).slice(0,3).map(x=>x[0]);
  return [...G.keys()].filter(n=>top.includes(n));
}
let VIEW=null; // ce que la carte doit montrer

// --- morceaux de la fiche ---
const STAY=[[0,"sans s'arrêter"],[15,"15 min"],[30,"30 min"],[60,"1 h"],[120,"2 h"],[180,"3 h"],[300,"5 h"],["n","une nuit"]];
function pathHtml(o,d){ // départ, étapes, arrivée
  return `<section class="path"><h3>Ton parcours</h3><ol class="pts"><li><b>${esc(o.n)}</b></li>${T.stops.map((s,i)=>{const n=esc(CITIES[s.c].n);return `<li class="via"><b>${n}</b><select data-st="${i}" aria-label="Temps sur place, ${n}">${STAY.map(([v,t])=>`<option value="${v}"${String(v)===String(s.m)?" selected":""}>${t}</option>`).join("")}</select><span class="mv"><button type="button" data-up="${i}" aria-label="Monter ${n}"${i?"":" disabled"}>↑</button><button type="button" data-down="${i}" aria-label="Descendre ${n}"${i<T.stops.length-1?"":" disabled"}>↓</button><button type="button" data-del="${i}" aria-label="Retirer ${n}">✕</button></span></li>`}).join("")}<li class="to"><b>${esc(d.n)}</b></li></ol>
    <div class="row noprint"><button type="button" class="lk" data-do="stop">Ajouter une étape</button>${T.stops.length&&AR?`<div class="seg" role="group" aria-label="Retour"><button type="button" data-back="same" aria-selected="${T.back==="same"}">Retour par les étapes</button><button type="button" data-back="direct" aria-selected="${T.back==="direct"}">Retour direct</button></div>`:""}</div></section>`;
}
function waysHtml(C){ // itinéraires au choix, partie par partie
  const Lg=legs(C.o,C.d);if(LEG>=Lg.length)LEG=0;const [a,b]=Lg[LEG],V=variants(a,b),on=picked(a,b);
  const base=V[0]&&new Set(stepsOf(V[0]).map(g=>g.n)),row=V.map((v,i)=>{const r=roadOf(a,b,v),t=tollOf(r,C.P);return {v,r,t,c:energy(r.km,C.lp).cost+t,n:mainRoads(v,i?base:null)}}),fast=Math.min(...row.map(x=>x.r.h)),cheap=Math.min(...row.map(x=>x.c)),kmax=Math.max(...row.map(x=>x.r.km));
  const free=row.filter(x=>x.t<.01).sort((x,y)=>x.r.h-y.r.h)[0],Q=new Map; // choix rapides : la plus rapide, la moins chère, sans péage
  for(const [x,t] of [[row.find(x=>x.r.h===fast),"la plus rapide"],[row.find(x=>x.c===cheap),"la moins chère"],[free,"sans péage"]])if(x)Q.set(x,[...(Q.get(x)||[]),t]);
  const quick=Q.size>1?`<div class="wq" role="group" aria-label="Choix rapide de la route">${[...Q].map(([x,t])=>`<button type="button" data-rt="${x.v.id}" data-l="${LEG}" aria-pressed="${on===x.v.id}"><span>${cap(et(t))}</span><b>${fT(x.r.h,true)}</b><small>${fC(x.c)}${x.t<.01?", sans péage":`, dont ${fC(x.t)} de péage`}</small></button>`).join("")}</div>`:"";
  const item=x=>{const paid=x.r.paid||0,dh=Math.round((x.r.h-fast)*60),dc=x.c-cheap,tg=[x.r.h===fast?["fast","La plus rapide"]:0,x.c===cheap?["cheap","La moins chère"]:0,x.t<.01?["free","Sans péage"]:["toll",`Péage ${fC(x.t)}`],x.v.kind==="small"?["slow","Petites routes"]:0].filter(Boolean);
    return `<label class="way"><input type="radio" name="rt" value="${x.v.id}"${on===x.v.id?" checked":""}><span><span class="tg">${tg.map(([k,t])=>`<i class="${k}">${t}</i>`).join("")}</span><b>Par ${x.n.length?et(x.n):"les routes locales"}</b><span class="wb" style="--w:${Math.max(8,x.r.km/kmax*100)}%;--p:${Math.min(100,paid/x.r.km*100)}%" aria-hidden="true"></span><small>${fK(x.r.km)}${paid>1?`, dont ${fK(paid)} à péage`:", aucune portion payante"}</small></span><span class="px">${fT(x.r.h,true)}<small>${dh>=1?`+ ${mins(dh)}`:"&nbsp;"}</small>${fC(x.c)}<small>${dc>=.5?`+ ${fE(dc)}`:"&nbsp;"}</small></span></label>`};
  return `<section id="ways"><h3>Choisis ta route</h3>${Lg.length>1?`<div class="seg legs" role="group" aria-label="Partie du parcours">${Lg.map(([p,q],i)=>`<button type="button" data-leg="${i}" aria-selected="${i===LEG}">${esc(p.n)} → ${esc(q.n)}</button>`).join("")}</div>`:""}
    ${row.length>1?`${quick}<div class="st ways">${row.map(item).join("")}</div><p class="note">${VDET==="load"?"Recherche d'autres routes… ":""}Prix d'un aller pour toute la voiture, ${isEV()?"recharge":"carburant"} et péages compris. La barre montre la distance, en rouge la partie à péage. ${abroad(a,b)?"Routes calculées sur OpenStreetMap, durées estimées sans trafic.":"La première ligne vient de l'IGN, les autres d'OpenStreetMap, avec des durées alignées sur celles de l'IGN."}</p>`
    :`<p class="note">${VDET==="load"?"Recherche d'autres routes…":V.miss?`Les autres routes n'ont pas pu être chargées. <button type="button" class="lk" data-retry>Réessayer</button>`:"Pas d'autre route intéressante pour ce trajet."}</p>`}</section>`;
}
function billHtml(C){
  const {R,E,lp,tot,A,nb,per}=C,t=R.all.toll,est=R.fees.reduce((s,x)=>s+(x.ok?0:x.e*x.n2),0);
  const nrj=isEV()?`<tr><td>Recharge à la maison <small>${Math.round(E.h)} kWh à ${fC(st.ph)}, batterie pleine au départ</small></td><td>${fC(E.h*st.ph)}</td></tr>${E.p>.5?`<tr><td>Recharge en route et sur place <small>${Math.round(E.p)} kWh à ${fC(st.pp)}</small></td><td>${fC(E.p*st.pp)}</td></tr>`:""}`
    :`${E.h>.1?`<tr><td>Électricité <small>${num(E.h.toFixed(1))} kWh à ${fC(st.ph)}, pour les ${Math.round(Math.min(st.er,R.all.km))} premiers km</small></td><td>${fC(E.h*st.ph)}</td></tr>`:""}<tr><td>Carburant <small>${num(E.L.toFixed(1))} L de ${FUN(st.fu)} à ${fP(lp)} le litre</small></td><td>${fC(E.L*lp)}</td></tr>`;
  const paid=!R.known?"estimation":(t<.01?"aucune portion payante":`${fK(R.all.paid)} payants, ${C.P.pe!=null?"à ton tarif au kilomètre":est<.5?"tarif officiel, gare par gare":est>t-.5?"tarif estimé au kilomètre":`tarif officiel sauf ${fC(est)} estimés`}${R.works.length?`, avec ${R.works.join(" et ")}`:""}`)+(R.soon&&DET==="soon"?", vérification en cours":"");
  return `<section><h3>Coût du trajet</h3><table class="bill">${nrj}
    <tr><td>Péages <small>${paid}</small></td><td>${t<.01?fC(0):(est<.5&&R.known&&!R.soon?"":"≈ ")+fC(t)}</td></tr>
    ${C.VG.map(v=>`<tr><td>${v.n} <small>${v.s}</small></td><td>${fC(v.e)}</td></tr>`).join("")}
    <tr class="tot"><td>Total${AR?" aller-retour":" aller"}</td><td>${fC(tot)}</td></tr>
    ${A.L.length?`<tr><td>Payé par ${A.L.length>1?`tes ${A.L.length} passagers`:esc(A.L[0].n||"ton passager")} <small>covoiturage</small></td><td>− ${fC(A.sum)}</td></tr>`:""}
    ${nb>1||A.L.length?`<tr${A.L.length?' class="tot"':""}><td>${nb>1?`Par personne <small>${A.L.length?`le reste, partagé à ${nb}`:`à ${nb} dans la voiture`}</small>`:"Il te reste à payer"}</td><td>${fC(per)}</td></tr>`:""}</table>${t>.01&&R.known?feesHtml(R,C.P):""}</section>`;
}
const gate=s=>cap(s.toLowerCase().replace(/(^|[\s/-])(\p{L}+)/gu,(m,a,w)=>a+(/^(de|du|des|la|le|les|sur|en|et|aux|au|d|l)$/.test(w)?w:cap(w))).replace(/ (F|A)$/i,""));
function feesHtml(R,P){ // détail des péages : de quelle gare à quelle gare, et ce qui reste estimé
  const L=R.fees.filter(x=>x.e>=.05),two=L.some(x=>x.n2>1);
  return `<details class="fees"><summary>Détail des péages</summary><ul>${L.map(x=>`<li><span>${x.ok&&!x.fix?x.n.split(" > ").map(g=>esc(gate(g))).join(" → "):x.fix?esc(cap(x.n)):`${esc(x.n&&!/^Autoroutes|^ASF|APRR|AREA|SFTRF|ATMB|SAPN|ADELAC/.test(x.n)?cap(x.n.toLowerCase()):x.n||"Autres portions")}, ${fK(x.km)}`}<small>${x.two?"tarif officiel, la moitié de l'aller-retour valable 7 jours":x.ok?"tarif officiel":P.pe!=null?"à ton tarif":"estimé au kilomètre"}</small></span><b>${x.ok?"":"≈ "}${fC(x.e)}</b></li>`).join("")}</ul><p class="note">${two?"Prix d'un aller. ":""}Voiture (classe 1), sans réduction. Les gares sont retrouvées d'après le tracé. Sanef, SAPN et quelques petites sociétés ne publient pas leurs prix dans un format réutilisable : leurs portions sont estimées.${R.roads.some(r=>r.x[6])?" À l'étranger, c'est un prix moyen au kilomètre.":""}</p></details>`;
}
function ridersHtml(C){ // passagers pris en covoiturage
  const {A,nb}=C,P=points(C.o,C.d),all=nb+A.L.length,z=P.length-1;
  const at=(i,k,lb,f,a,b)=>`<div class="f"><label for="p${f}${i}">${lb}</label><select id="p${f}${i}" data-p="${i}" data-f="${f}">${P.slice(a,b).map((c,j)=>{const q=j+a;return `<option value="${q===0||q===z?"":c.i}"${q===k?" selected":""}>${esc(c.n)}</option>`}).join("")}</select></div>`;
  const one=(p,i)=>`<div class="pa"><div class="f"><label for="pn${i}">Prénom</label><input type="text" id="pn${i}" data-p="${i}" data-f="n" maxlength="30" value="${esc(p.n)}" placeholder="Passager ${i+1}"></div>${z>1?at(i,p.ia,"Monte à","a",0,z)+at(i,p.ib,"Descend à","b",1,z+1):""}${AR?`<div class="f"><label for="pr${i}">Trajet</label><select id="pr${i}" data-p="${i}" data-f="r"><option value="ar"${p.r==="ar"?" selected":""}>Aller et retour</option><option value="a"${p.r==="a"?" selected":""}>Un seul sens</option></select></div>`:""}<div class="f"><label for="pp${i}">Prix par trajet (€)</label><input type="number" id="pp${i}" data-p="${i}" data-f="p" min="0" max="300" step="0.5" value="${p.p??""}" placeholder="${num(p.fair.toFixed(2))}"></div><button type="button" class="x" data-rmp="${i}" aria-label="Retirer ${esc(p.n||"ce passager")}">✕</button></div>`;
  return `<section id="pas"><h3>Passagers en covoiturage</h3>${A.L.length?`<div class="pas">${A.L.map(one).join("")}</div>`:`<p class="facts">Tu emmènes quelqu'un ? Sa participation se déduit du coût du trajet et de ton budget.</p>`}
    <div class="row noprint">${A.L.length<7?`<button type="button" class="lk" data-do="pas">Ajouter un passager</button>`:""}<a class="lk" target="_blank" rel="noopener" href="https://www.blablacar.fr/offer-seats">Publier mon trajet sur BlaBlaCar</a></div>
    ${A.L.length?`<p class="note">Laisse le prix vide pour un partage équitable entre les ${all} personnes à bord, selon la distance de chacun.${all>5?` Vous êtes ${all} : vérifie le nombre de places.`:""}</p>`:""}${A.over?`<p class="win">Tes passagers paieraient plus que leur part, qui est de ${fC(A.max)} au total. Le covoiturage est un partage des frais : il ne doit pas te faire gagner d'argent.</p>`:""}</section>`;
}
function plugsHtml(){ // où recharger une voiture électrique
  const set=`<a href="#couts" data-in>Ta voiture et tes coûts</a>`;
  return `<section id="ev"><h3>Où recharger</h3>${!PLAN?`<p class="note">Chargement des bornes…</p>`:`${PLAN.out.length?`<ol class="chg">${PLAN.out.map(c=>`<li><span><b>${esc(c.s[2])}</b><small>${esc(c.s[3])}</small><small>au km ${Math.round(c.k)}, à ${fK(Math.max(.1,c.d))} de la route, ${c.s[4]} kW${c.s[5]>1?`, ${c.s[5]} points de charge`:""}</small></span><span class="px">${c.min} min<small>${Math.round(c.a)} à ${Math.round(c.b)} %</small></span></li>`).join("")}</ol>`:""}
    ${PLAN.fail?`<p class="win">${VIEW&&count().R.roads.some(r=>r.x[6])?"Je ne connais que les bornes françaises : pour la partie à l'étranger, prévois tes recharges avec une application comme Chargemap.":"Je ne trouve pas de borne rapide au bon endroit pour la suite du trajet : essaie une autre route ou vérifie ta batterie."}</p>`:`<p class="facts">${PLAN.out.length?"":"Pas besoin de recharger en route. "}Il te restera environ <b>${Math.round(PLAN.end)} %</b> de batterie à l'arrivée.</p>`}`}
    <p class="note">Départ à 100 %, arrivée à 15 % au moins. Calculé pour ${num(st.ec)} kWh/100 km et une batterie de ${num(st.bat)} kWh. Par temps froid ou à 130 km/h, l'autonomie baisse nettement : augmente la consommation dans ${set}. Vérifie que la borne est disponible avant de partir.</p></section>`;
}
function busyHtml(dd,t0,nt){ // jours chargés
  if(!CAL)return "";
  const bar=k=>`<i class="lv l${k}" aria-hidden="true"></i>`,why=b=>esc(cap(b.why.join(", "))||"Rien de particulier ce jour-là"),a=dd&&busy(dd),back=dd&&addDays(dd,nt),b=dd&&AR?busy(back):null;
  const first=dd&&dd>addDays(iso(TODAY),13)?addDays(dd,-3):iso(TODAY);let top="";
  if(a){const [h1,h2]=rush(a.wd,a.go>1),hit=t0/60>=h1&&t0/60<h2;
    top=`<ul class="bz"><li>${bar(a.go)}<span><b>Aller ${day(dd)} : ${LV[a.go]}</b><small>${why(a)}.${a.go?hit?` Ton départ à ${clock(t0)} tombe en pleine affluence : mieux vaut éviter ${h1} h à ${h2} h.`:` Heures à éviter : ${h1} h à ${h2} h.`:""}</small></span></li>${b?`<li>${bar(b.bk)}<span><b>Retour ${day(back)} : ${LV[b.bk]}</b><small>${why(b)}.</small></span></li>`:""}</ul>`}
  return `<section id="cal"><h3>Jours chargés</h3>${top}<div class="days noprint" role="group" aria-label="Choisir le jour du départ">${[...Array(14)].map((_,i)=>{const x=addDays(first,i),q=busy(x);return `<button type="button" data-day="${x}" aria-pressed="${x===dd}" aria-label="${day(x)}, départs : ${LV[q.go]}" title="${esc(cap(q.why.join(", ")))}"><span>${day(x,{weekday:"short"})}</span><b>${+x.slice(8)}</b>${bar(q.go)}</button>`}).join("")}</div>
    <p class="note">Estimation d'après les vacances scolaires, les jours fériés et le jour de la semaine, pas une mesure du trafic${VIEW&&abroad(VIEW.o,VIEW.d)?", et seulement en France":""}. Prévisions officielles : <a target="_blank" rel="noopener" href="https://www.bison-fute.gouv.fr/">Bison Futé</a>.</p></section>`;
}
// passage de la frontière : ce qui change dans chaque pays traversé
let BORD=[],BKEY=null;const HOL=new Map();
function borders(S){ // endroits où la route change de pays : [{k, cc}]
  if(BKEY===ONKEY)return BORD;BKEY=ONKEY;let last=null,k0=-9,out=[];
  for(const g of S)g.p.forEach((p,i)=>{const k=g.k0+g.km*i/Math.max(1,g.p.length-1);if(k-k0<.8&&i<g.p.length-1)return;k0=k;const cc=ccOf(p,last);if(cc!==last){out.push({k,cc});last=cc}});
  const L=[];out.forEach((x,i)=>{const end=out[i+1]?.k??1e9;if(i&&i<out.length-1&&end-x.k<(out[i-1].cc===out[i+1].cc?8:3)||L[L.length-1]?.cc===x.cc)return;L.push(x)}); // simples frôlements retirés
  return BORD=L.slice(1);
}
const abroadIn=(C,S)=>{const P=points(C.o,C.d),L=[...P.map(c=>c.cc),...borders(S).map(b=>b.cc)];for(const r of C.R.roads)for(const [cc,[m]] of Object.entries(crossed(r)))if(m>8000)L.push(cc);return [...new Set(L)].filter(cc=>cc!=="FR")};
function frontHtml(C,dd,nt,car){
  const L=abroadIn(C,C.S);if(!L.length)return "";
  const P=points(C.o,C.d),f=fi(),nf=f<3?Math.min(f,1):f===3?1:f===5?2:-1,fr=frPrice()||NATIONAL.p.FR?.[nf],link=(u,t)=>`<a target="_blank" rel="noopener" href="${esc(u)}">${t}</a>`,one=[];
  for(const cc of L){const p=PAYS[cc],in2=P.filter(c=>c.cc===cc),T2=[];
    if(car){
      if(p.vig&&C.R.roads.some(r=>(crossed(r)[cc]?.[1]||0)>2000))T2.push(`<b>${p.vig.n} obligatoire sur autoroute</b> : environ ${fE(p.vig.e)} (${p.vig.d}). ${link(p.vig.u,"Site officiel")}. <label class="ck noprint"><input type="checkbox" data-vig="${cc}"${st.vig.includes(cc)?" checked":""}>Je l'ai déjà</label>`);
      if(p.t)T2.push(p.t);
      T2.push(`Vitesse maximale sur autoroute : ${p.v}.`.replace("autoroute : pas d'autoroute","route : suis les panneaux, il n'y a pas d'autoroute"));
      for(const z of ZONES)if(in2.some(c=>hav(c,{la:z[1],lo:z[2]})<9))T2.push(`<b>Entrer en voiture ${aN(z[0])}</b> : ${z[3]}. ${link(z[4],"Faire la démarche ou vérifier")}.`);
      const q=NATIONAL.p[cc];if(q&&fr&&nf>=0&&q[nf]&&!isEV()&&C.o.cc==="FR"){const x=fr-q[nf],n=["gazole","sans-plomb 95","GPL"][nf];if(Math.abs(x)>=.06)T2.push(`<b>Fais le plein ${x>0?"après":"avant"} la frontière</b> : le litre de ${n} coûte en moyenne ${fP(q[nf])} ${p.en}, contre ${fP(fr)} ${f===1?"pour le SP95-E10 ":""}en France, soit ${fE(Math.abs(x)*50)} d'écart sur 50 litres.`)}
    }
    const days=dd&&in2.length?[...new Set([dd,...[...Array(Math.min(14,nt)+1)].map((_,i)=>addDays(dd,i))])]:[],hol=[];
    for(const y of new Set(days.map(d=>d.slice(0,4)))){const k=cc+y;if(!HOL.has(k)){HOL.set(k,[]);holidaysIn(cc,y).then(v=>{HOL.set(k,v);if(v.some(d=>days.includes(d))&&trip!==null)renderTrip()}).catch(()=>HOL.delete(k))}hol.push(...HOL.get(k).filter(d=>days.includes(d)))}
    if(hol.length)T2.push(`<b>Jour férié</b> : ${esc(et(hol.map(d=>day(d))))}, beaucoup de magasins seront fermés.`);
    one.push(`<li><h4>${cap(p.en)}</h4><ul>${T2.map(x=>`<li>${x}</li>`).join("")}</ul></li>`);
  }
  const sea=car&&C.R.roads.some(ferry)||L.includes("GB");
  return `<section id="bord"><h3>Passer la frontière</h3><ul class="bd">${one.filter(x=>!x.includes("<ul></ul>")).join("")}</ul>${sea?`<p class="win">La traversée (ferry ou tunnel sous la Manche) n'est pas comptée dans le prix.</p>`:""}
    <p class="facts">À emporter : ${L.includes("GB")?"un passeport":"une carte d'identité ou un passeport"} en cours de validité${car?", le permis, la carte grise":""}${L.every(c=>["AD","MC"].includes(c))?"":" et la carte européenne d'assurance maladie, gratuite, à demander sur ameli.fr au moins deux semaines avant"}.</p>
    ${car&&L.some(c=>NATIONAL.p[c])?`<p class="note">Prix moyens des carburants relevés le ${day(NATIONAL.date,{day:"numeric",month:"long"})} par la Commission européenne. Les règles changent : vérifie-les avant de partir.</p>`:""}</section>`;
}
function budgetHtml(C,nt){ // le transport choisi, plus des montants que l'utilisateur ajuste
  const {A,nb,opt}=C,cov=TM==="cov",pk=TM==="car"?parked(C):[],pe=pk.reduce((s,x)=>s+x.e,0)/nb,tp=TM==="car"?C.per:cov?opt.cov.cost:(opt.train.lo+opt.train.hi)/2,bed=nt*st.hp/(nb>1?2:1),food=(nt+1)*st.rp;
  const f=(id,lb,max,step)=>`<div class="f"><label for="${id}">${lb}</label><input type="number" id="${id}" min="0" max="${max}" step="${step}" value="${st[id]}"></div>`;
  return `<section id="bud"><h3>Budget du voyage</h3><div class="pg3">${f("nt","Nuits à l'arrivée",14,1)}${f("hp","Chambre, la nuit (€)",900,5)}${f("rp","Sur place, par jour (€)",500,5)}</div>
    <table class="bill"><tr><td>Transport <small>${TM==="train"?"milieu de la fourchette estimée":IN[TM]+(AR?", aller-retour":", aller simple")}${TM==="car"&&A.sum?`, participation de tes passagers déduite (${fC(A.sum)})`:""}</small></td><td>${fC(tp)}</td></tr>${pk.length?`<tr><td>Parking <small>${esc(et(pk.map(x=>`${x.p[0]}, ${stayTxt(x.min)}`)))}${nb>1?`, partagé à ${nb}`:""}</small></td><td>${fC(pe)}</td></tr>`:""}${bed||bedOf(C.d)?`<tr><td>Hébergement <small>${bedOf(C.d)?esc(bedOf(C.d).n)+", ":""}${nt} nuit${nt>1?"s":""}${nights()?`, dont ${nights()} en étape`:""}, ${nb>1?"chambre partagée à 2":"chambre pour toi"}</small></td><td>${bed?fC(bed):"prix à indiquer"}</td></tr>`:""}${food?`<tr><td>Repas et sorties <small>${nt+1} jour${nt?"s":""}</small></td><td>${fC(food)}</td></tr>`:""}<tr class="tot"><td>Total par personne</td><td>${fC(tp+pe+bed+food)}</td></tr></table><p class="note">${bed||food?"Hébergement et dépenses sur place : ce sont tes montants, pas des prix relevés.":"Ajoute le prix d'une chambre ou tes dépenses sur place, si tu veux le budget complet du voyage."}</p></section>`;
}
// parkings : où se garer, combien, et ce qu'il reste comme places
const stayTxt=m=>m<1440?mins(m):m===1440?"24 h":`${Math.round(m/1440)} jours`;
const stayAt=c=>PKM[c.i]??(c.i===trip?(st.nt?st.nt*1440:240):(m=>m==="n"?1440:Math.max(60,m||60))(T.stops.find(s=>s.c===c.i)?.m));
const parked=C=>LOTS?points(C.o,C.d).slice(1).filter(c=>PARKS[c.i]!==undefined).map(c=>{const p=LOTS.p[PARKS[c.i]],min=stayAt(c);return {p,min,e:parkCost(p,min)}}).filter(x=>x.e!==null):[];
let NEAR=null; // parkings affichés, pour la carte
function parkHtml(C){
  NEAR=null;if(!LOTS)return "";
  const P=points(C.o,C.d).slice(1),c=P.find(x=>x.i===PKAT)||P[P.length-1],min=stayAt(c),N=lotsNear(c,min),opts=[60,120,180,240,600,1440,2880,4320,7*1440];if(!opts.includes(min))opts.push(min);NEAR={c,...N};
  const seg=P.length>1?`<div class="seg legs" role="group" aria-label="Lieu où se garer">${P.map(x=>`<button type="button" data-pkat="${x.i}" aria-selected="${x===c}">${esc(x.n)}</button>`).join("")}</div>`:"";
  if(!N.L.length)return `<section id="park"><h3>Où te garer</h3>${seg}<p class="note">${c.cc==="FR"?`Aucun parking public connu dans les données ouvertes autour ${deN(esc(c.n))}.`:`Je ne connais que les parkings français. Ajoute ton parking dans « Sur place, par jour » pour le compter dans le budget.`}</p></section>`;
  const free=x=>x.free===undefined?(x.p[3]?`${x.p[3]} places en tout`:""):x.free>0?`<b class="ok">${x.free} place${x.free>1?"s":""} libre${x.free>1?"s":""}</b> en ce moment`:`<b class="ko">complet</b> en ce moment`;
  const txt=x=>{const tag=[x.p[7]?"parking relais":"",x.j===N.best&&N.L.length>1?"le moins cher en ville":"",x.j===N.close&&N.L.length>1?"le plus proche":""].filter(Boolean).join(", ");return `<span><b>${esc(x.p[0])}</b><small>à ${x.km<1?Math.max(10,Math.round(x.km*100)*10)+" m":fK(x.km)} ${c.own?"de l'arrivée":"du centre"}${tag?`, ${tag}`:""}</small>${free(x)?`<small>${free(x)}</small>`:""}</span>`};
  const on=PARKS[c.i],dur=`<div class="f dur"><label for="pkm">Tu restes garé</label><select id="pkm">${opts.sort((a,b)=>a-b).map(m=>`<option value="${m}"${m===min?" selected":""}>${stayTxt(m)}</option>`).join("")}</select></div>`;
  const list=N.priced?`${dur}<div class="st"><label><input type="radio" name="pk" value=""${on===undefined?" checked":""}><span><b>Ne pas compter de parking</b></span><span class="px"></span></label>${N.L.map(x=>`<label><input type="radio" name="pk" value="${x.j}"${on===x.j?" checked":""}>${txt(x)}<span class="px">${x.e===0?"gratuit":fC(x.e)}</span></label>`).join("")}</div>`
    :`<ul class="chg">${N.L.map(x=>`<li>${txt(x)}</li>`).join("")}</ul>`;
  return `<section id="park"><h3>Où te garer ${c.own?"près de ton arrivée":aN(esc(c.n))}</h3>${seg}${list}<div class="row noprint"><button type="button" class="lk" data-do="pkmap">Voir sur la carte</button></div>
    <p class="note">${N.priced?`Le parking choisi s'ajoute au budget du voyage. Prix publiés par ${esc(et(N.src.filter(s=>s[3]).map(s=>s[0])))}, pour la première durée qui couvre la tienne.`:`${esc(cap(et(N.src.map(s=>s[0]))))} ne publie pas les prix de ces parkings en données ouvertes : regarde-les à l'entrée ou sur le site de l'exploitant.`}${N.live?" Places libres relevées à l'instant.":""} Source${N.src.length>1?"s":""} : ${N.src.map(s=>`<a target="_blank" rel="noopener" href="${esc(s[1])}">${esc(s[0])}</a>`).join(", ")}.</p></section>`;
}
function fillFree(){if(NEAR?.L.length&&TM==="car")refreshFree(NEAR.L).then(ok=>{const e=$("#park");if(ok&&e&&trip!==null){const f=document.activeElement,id=e.contains(f)?f.id||`input[name=pk][value="${f.value}"]`:"";e.outerHTML=parkHtml(count());if(id)(document.getElementById(id)||$("#park "+id))?.focus({preventScroll:true});TMAP?.draw(true)}})}

// meilleure heure de départ
let BEST=0,BTRIP="";
async function fillBest(S,R,H,t0,dd,nt){
  const el=$("#best"),run=++BEST;if(!el||!CAL||!S.length)return;
  const {d}=VIEW,today=iso(TODAY),now=new Date(),early=x=>x===today?now.getHours()*60+now.getMinutes()+15:0;
  const N=H.find(h=>h.m==="n"),W=H.filter(h=>h.m!=="n"&&(!N||h.k<N.k)),drive=(N?N.t:R.h)*60,pos=t=>t+W.reduce((s,h)=>s+(h.t*60<t?h.min:0),0),tr={drive,pos,total:pos(drive),end:N?N.c:d}; // avec une nuit en route, on règle le premier jour
  const days=(dd?[-1,0,1]:[0,1,2,3,4,5,6]).map(i=>addDays(dd||today,i)).filter(x=>x>=today),seen=days.filter(x=>x<=LAST);
  const show=wx=>{
    const D=days.map(x=>dayOptions(x,tr,{from:early(x),wx:wx(x)})).filter(O=>O.length);if(!D.length){el.innerHTML="";return}
    const own=dd&&D.find(O=>O[0].date===dd),b=bestOf((own||D.map(bestOf))),O=own||D.find(O=>O[0].date===b.date),cur=dd?O.find(x=>Math.abs(x.t0-t0)<16):null,top=Math.max(20,...O.map(x=>x.lost)),r5=m=>Math.round(m/5)*5,q=busy(b.date);
    const low=b.cost,tone=x=>x.cost<low+12?"g":x.cost<low+35?"m":"h",is=cur&&cur.t0===b.t0;
    const why=[r5(b.lost)<10?"route a priori fluide":`environ ${r5(b.lost)} min perdues dans le trafic`,b.w?b.w.snow?"neige ou verglas possibles":b.w.wind?"fortes rafales":b.w.rain<30?"temps sec annoncé":b.w.rain<60?"averses possibles":"pluie probable":"",b.dark?"arrivée de nuit":"arrivée de jour"].filter(Boolean).join(", ");
    const gain=cur&&!is?r5(cur.lost-b.lost):0,diff=cur&&!is&&cur.cost-b.cost<8;
    const rest=D.filter(x=>x!==O).map(bestOf).sort((x,y)=>x.date<y.date?-1:1);
    const bd=dd&&AR&&!N?addDays(dd,nt):null,B=bd?dayOptions(bd,{...tr,drive:R.h*60,pos:t=>t,total:R.h*60,end:VIEW.o},{back:true,from:nt?0:b.end+120}):[],bb=bestOf(B),bq=bb&&busy(bd),[r1,r2]=bq?rush(bq.wd,bq.bk>1):[];
    const tb=$("#tbest");if(tb)tb.innerHTML=`<span>Départ conseillé</span><b>${cap(day(b.date,{weekday:"short",day:"numeric"}))}, ${clock(b.t0)}</b><small>${is?"c'est ton heure":r5(b.lost)<10?"route a priori fluide":`environ ${r5(b.lost)} min de trafic`}</small>`;
    el.innerHTML=`<h3>Meilleure heure de départ</h3>${dd?"":`<p class="note">Tu n'as pas choisi de date : voici le meilleur moment des 7 prochains jours.</p>`}<p class="facts"><b>${cap(day(b.date))} à ${clock(b.t0)}</b>, arrivée ${N?aN(esc(N.c.n))+" ":""}vers ${clock(b.end)} : ${why}.${gain>=10?` C'est environ ${gain} min de moins qu'à ${clock(t0)}.`:diff?` Ton départ à ${clock(t0)} convient aussi.`:""}</p>
      ${is?`<p class="note">C'est l'heure que tu as choisie.</p>`:`<div class="row noprint"><button type="button" class="go2" data-go2="${b.date}|${b.t0}">Partir à ${clock(b.t0)}</button></div>`}
      <div class="hrs noprint" role="group" aria-label="Temps perdu selon l'heure de départ, ${day(O[0].date)}">${O.filter(x=>x.t0%60===0).map(x=>`<button type="button" class="${tone(x)}" data-go2="${x.date}|${x.t0}" aria-pressed="${!!dd&&x.t0===Math.round(t0/60)*60}" aria-label="Partir à ${clock(x.t0)} : environ ${r5(x.lost)} min de trafic, arrivée vers ${clock(x.end)}" title="Arrivée vers ${clock(x.end)}"><em>${r5(x.lost)?"+"+r5(x.lost):"0"}</em><i style="height:${Math.max(6,x.lost/top*64).toFixed(0)}px"></i><span>${x.t0/60} h</span></button>`).join("")}</div>
      <p class="note">Minutes perdues dans le trafic selon l'heure de départ, ${day(O[0].date)}. Plus la couleur est marquée, plus le trajet est pénible (trafic, nuit, météo).</p>
      ${rest.length?`<ul class="alt">${rest.map(x=>`<li><button type="button" data-go2="${x.date}|${x.t0}"><span>${cap(day(x.date))}, ${clock(x.t0)}</span><small>${r5(x.lost)<10?"fluide":`+ ${r5(x.lost)} min de trafic`}${x.w?`, ${x.w.snow?"neige possible":x.w.rain<30?"temps sec":x.w.rain<60?"averses possibles":"pluie probable"}`:""}</small></button></li>`).join("")}</ul>`:""}
      ${bb?`<p class="facts">Retour ${day(bd)} : pars plutôt vers <b>${clock(bb.t0)}</b>, arrivée vers ${clock(bb.end)}${bq.bk?`. Heures à éviter : ${r1} h à ${r2} h`:""}.</p>`:""}
      <p class="note">Estimation d'après le calendrier, les heures de pointe, la nuit${seen.length?" et la météo prévue":""} : ce n'est pas une mesure du trafic. Vérifie <a target="_blank" rel="noopener" href="https://www.bison-fute.gouv.fr/">Bison Futé</a> la veille.</p>`;
  };
  if(!el.innerHTML)show(()=>()=>null);if(!seen.length){show(()=>()=>null);return}
  try{
    const n=R.km<90?2:4,kEnd=N?N.k:R.km,pts=[...Array(n)].map((_,i)=>{const k=kEnd*i/(n-1);return {...pointAt(S,k),m:pos(timeAt(S,k)*60)}}),last=addDays(seen[seen.length-1],1);
    const X=await roadWeather(pts,seen[0],last>LAST?LAST:last);if(run!==BEST||!el.isConnected)return;
    show(x=>{const i=seen.indexOf(x),off=i<0?0:Math.round((new Date(x+"T12:00")-new Date(seen[0]+"T12:00"))/864e5)*24;return i<0?()=>null:m=>weatherAt(pts,X,off,m)});
  }catch{if(run===BEST&&el.isConnected)show(()=>()=>null)}
}
function roadbook(C,H,t0,end){ // feuille de route : routes, étapes, recharges, pauses
  const {S,R,A,Wk}=C,L=[],Lg=legs(C.o,C.d),P=points(C.o,C.d),cls=k=>{const g=S.find(g=>k<=g.k0+g.km);return g&&g.pay>g.km/2?"pay":""};
  for(const g of S){const bare=!g.n&&!g.nom,[a,b]=Lg[g.leg],t=bare&&g.first?`Sortie ${deN(esc(a.n))}`:bare&&g.last?`Entrée ${aN(esc(b.n))}`:g.nom?esc(cap(g.nom)):g.n?"":"Routes locales";
    L.push({k:g.k0,t:g.t0,z:1,c:g.pay>g.km/2?"pay":"",h:`${g.n?shield(g.n):""}<b>${t}</b><small>${fK(g.km)}, ${fT(g.h,true)}${g.pay>1?`, dont ${fK(g.pay)} à péage`:""}</small>`})}
  for(const q of H){
    if(q.type==="stop"){const nm=(k,v)=>{const N=A.L.filter(p=>P[p[k]]===q.c).map(p=>p.n||"un passager");return N.length?`${esc(et(N))} ${v}${N.length>1?"ent":""}`:""},mv=[nm("ia","monte").replace(/eent$/,"ent"),nm("ib","descend")].filter(Boolean).join(", ");
      L.push({k:q.k-.0005,t:q.t,z:0,at:q.at,c:"step "+cls(q.k),h:`<b>${cap(aN(esc(q.c.n)))}</b><small>${q.m==="n"?`Nuit sur place, départ le lendemain à ${clock(t0)}`:q.m?`${mins(q.m)} sur place`:"Étape sans arrêt"}${mv?`. ${cap(mv)}`:""}</small>`})}
    else if(q.type==="ev")L.push({k:q.k+.001,t:q.t,z:2,at:q.at,c:"stop "+cls(q.k),h:`<b>Recharge de ${q.m} min</b><small>${esc(q.c.s[2])}, ${esc(q.c.s[3])} : ${Math.round(q.c.a)} à ${Math.round(q.c.b)} %</small>`});
    else L.push({k:q.k+.001,t:q.t,z:2,at:q.at,c:"stop "+cls(q.k),h:`<b>Pause de 15 min conseillée</b><small>${q.s?`${addr(q.s)}${q.s[6].some(Boolean)?" : "+SV.filter((_,i)=>q.s[6][i]).join(", "):""}`:"à la prochaine aire de repos"}</small>`});
  }
  for(const b of borders(S))L.push({k:b.k,t:timeAt(S,b.k),z:2,c:"stop "+cls(b.k),h:`<b>Frontière : tu entres ${PAYS[b.cc].en}</b><small>${PAYS[b.cc].v.startsWith("pas")?"Les limites de vitesse changent":`Autoroute : ${PAYS[b.cc].v}`}</small>`});
  if(Wk&&Wk.k>0&&TM==="car")L.push({k:Wk.k,t:timeAt(S,Wk.k),z:2,c:"stop "+cls(Wk.k),h:`<b>Plein à ${fP(Wk.p)}</b><small>${addr(Wk.s)}</small>`});
  L.sort((x,y)=>x.k-y.k||x.z-y.z);L.push({k:R.km,t:R.h,at:end,c:"end",h:`<b>Arrivée ${aN(esc(C.d.n))}</b>${bedOf(C.d)?`<small>Nuit : ${esc(bedOf(C.d).n)}</small>`:""}`});
  return `<ol class="road">${L.map(x=>`<li class="${x.c}"><time>${clock(x.at??t0+x.t*60+waited(H,x.k+(x.z===1?.02:0)))}</time><div>${x.h}</div></li>`).join("")}</ol>`;
}

// --- fiche en onglets : un résumé, puis une partie à la fois ---
const PL={sum:"Résumé",dep:"Départ",route:"Route",cout:"Coûts",place:"Sur place"},PI={ // icônes des onglets, au trait
  sum:'<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  dep:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  route:'<circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="5.5" r="2"/><path d="M8 18.5h8a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h8"/>',
  cout:'<path d="M17.5 6.3a7 7 0 1 0 0 11.4"/><path d="M4 10.3h9M4 13.7h9"/>',
  place:'<path d="M12 21s-6.5-5.4-6.5-10.8a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.2" r="2.3"/>'};
let PANE="sum";
function panes(PN,SUB={}){const K=Object.keys(PN).filter(k=>PN[k]);if(!K.includes(PANE))PANE="sum";
  return `<div class="ptabs noprint" role="tablist" aria-label="Parties de la fiche"><i class="pk" aria-hidden="true"></i>${K.map(k=>`<button type="button" role="tab" id="pt-${k}" aria-controls="pn-${k}" data-pane="${k}" aria-selected="${k===PANE}" tabindex="${k===PANE?0:-1}"><svg class="pi" viewBox="0 0 24 24" aria-hidden="true">${PI[k]}</svg><span><b>${PL[k]}</b>${SUB[k]?`<small>${SUB[k]}</small>`:""}</span></button>`).join("")}</div>`
    +K.map((k,i)=>`<div class="pn" id="pn-${k}" role="tabpanel" aria-labelledby="pt-${k}"${k===PANE?"":" hidden"}>${PN[k]}${K[i+1]?`<div class="nextp noprint"><button type="button" data-pane="${K[i+1]}">Ensuite : ${PL[K[i+1]].toLowerCase()} →</button></div>`:""}</div>`).join("");
}
const CALM=matchMedia("(prefers-reduced-motion: reduce)");
let PKW=0; // largeur de la barre d'onglets, pour ne recaler la pastille que si elle change
function pill(move){ // la pastille de l'onglet ouvert glisse d'un onglet à l'autre (transition CSS)
  const bar=$("#trip .ptabs"),b=bar?.querySelector("[aria-selected=true]"),k=bar?.querySelector(".pk");if(!b||!k||!b.offsetWidth)return;PKW=bar.offsetWidth;
  if(!move||CALM.matches)k.style.transition="none";
  k.style.width=b.offsetWidth+"px";k.style.height=b.offsetHeight+"px";k.style.transform=`translate(${b.offsetLeft}px,${b.offsetTop}px)`;
  if(!move||CALM.matches){k.getBoundingClientRect();k.style.transition=""}
}
new ResizeObserver(()=>{const w=$("#trip .ptabs")?.offsetWidth||0;if(w&&w!==PKW)pill(false)}).observe(document.documentElement);
function showPane(k,focus){
  const was=PANE;PANE=k;$$("#trip .ptabs button").forEach(b=>{const on=b.dataset.pane===k;b.setAttribute("aria-selected",on);b.tabIndex=on?0:-1});$$("#trip .pn").forEach(p=>p.hidden=p.id!=="pn-"+k);
  const bar=$("#trip .ptabs"),pn=$("#pn-"+k);
  if(bar&&pn){const want=(parseFloat(getComputedStyle(bar).top)||0)+bar.offsetHeight+12,y=pn.getBoundingClientRect().top;if(y<want)scrollBy({top:y-want,behavior:"instant"})}
  tabTitle();pill(true);if(was!==k&&pn&&!CALM.matches)pn.animate([{opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"none"}],{duration:260,easing:"cubic-bezier(.2,.7,.2,1)"});
  if(focus)$("#pt-"+k)?.focus({preventScroll:true});
}
const tilesHtml=L=>`<div class="sum2">${L.filter(Boolean).map(([p,lb,v,x,id])=>`<${p?`button type="button" data-pane="${p}"`:"div"}${id?` id="${id}"`:""}><span>${lb}</span><b>${v}</b><small>${x}</small></${p?"button":"div"}>`).join("")}</div>`;
const wTile=(w,p)=>[p,"Météo sur place",`${Math.round(w.T)} °C`,w.F?`${sky(w.F.code)}, pluie ${Math.round(w.F.p)} %`:`${Math.round(w.R)} jours de pluie en ${MOIS[st.mo]}`];
const frTile=C=>{const L=abroadIn(C,C.S),v=C.VG.reduce((s,x)=>s+x.e,0);return L.length?["route",L.length>1?"Passer les frontières":"Passer la frontière",v?fC(v):"Formalités",v?`vignette, ${esc(et(L.map(c=>PAYS[c].n)))}`:esc(et(L.map(c=>PAYS[c].n)))]:0};
const bedTile=d=>{const b=bedOf(d),h=HEB&&HEB.i===d.i&&HEB.L;return b?["place","Tu dors",esc(b.n),st.hp?`${fE(st.hp)} la nuit`:"prix de la nuit à indiquer"]:["place","Où dormir",h?`${h.length} adresse${h.length>1?"s":""}`:"À la demande","hôtels, gîtes, campings"]};

// --- hébergements : seulement si on les demande (OpenStreetMap) ---
const HK={hotel:"Hôtel",motel:"Motel",guest_house:"Chambre d'hôtes",hostel:"Auberge de jeunesse",camp_site:"Camping",caravan_site:"Aire de camping-cars",chalet:"Gîte ou chalet",apartment:"Location meublée",alpine_hut:"Refuge"};
const HG={hotel:["hotel","motel"],chb:["guest_house"],gite:["chalet","apartment","alpine_hut"],camp:["camp_site","caravan_site"],jeun:["hostel"]},HGL={all:"Tous",hotel:"Hôtels",chb:"Chambres d'hôtes",gite:"Gîtes et locations",camp:"Campings",jeun:"Auberges de jeunesse"};
const bedOf=d=>d&&(st.beds||{})[label(d)]||null; // hébergement choisi pour cette arrivée
const setBed=(d,x)=>{st.beds={...(st.beds||{})};if(x)st.beds[label(d)]={n:x.n,k:x.k,la:x.la,lo:x.lo,o:x.o,a:x.a||""};else delete st.beds[label(d)];save();sync()};
let HEB=null; // {i: destination, st: load|ok|err, L, f: filtre, n: nombre affiché, on: adresse montrée sur la carte}
function hebHtml(d,nb,dd,nt){
  let at=d.own?"près de ton arrivée":aN(esc(d.n)),h=`<h3>Où dormir ${at}</h3>`,ci=dd||null,co=ci&&addDays(ci,Math.max(1,nt)),n=Math.max(1,nb);
  const bq=new URLSearchParams({ss:d.n,group_adults:n,no_rooms:1,...(ci?{checkin:ci,checkout:co}:{})}),aq=new URLSearchParams({adults:n,...(ci?{checkin:ci,checkout:co}:{})});
  const book=`<div class="nav noprint"><a target="_blank" rel="noopener" href="https://www.booking.com/searchresults.fr.html?${esc(bq)}">Prix et disponibilités sur Booking</a><a target="_blank" rel="noopener" href="https://www.airbnb.fr/s/${encodeURIComponent(d.n)}/homes?${esc(aq)}">Sur Airbnb</a></div>`;
  const mine=bedOf(d),dist=x=>{const k=hav(d,x);return k<1?Math.max(50,Math.round(k*20)*50)+" m":fK(k)};
  if(mine){const mq=new URLSearchParams({ss:`${mine.n}, ${d.n}`,group_adults:n,no_rooms:1,...(ci?{checkin:ci,checkout:co}:{})});
    h+=`<div class="mybed"><span class="bi" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 18v-6.5A2.5 2.5 0 0 1 5.5 9h13a2.5 2.5 0 0 1 2.5 2.5V18M3 15h18M3 18v2M21 18v2M6.5 9V6.5A1.5 1.5 0 0 1 8 5h8a1.5 1.5 0 0 1 1.5 1.5V9"/></svg></span>
      <div class="bt"><small>Ton hébergement</small><b>${esc(mine.n)}</b><span>${HK[mine.k]||"Hébergement"}, à ${dist(mine)} ${d.own?"de l'arrivée":"du centre"}${mine.a?`, ${esc(mine.a)}`:""}</span></div>
      <div class="f bp"><label for="hpb">Prix de la nuit (€)</label><input type="number" id="hpb" min="0" max="900" step="5" value="${st.hp||""}" placeholder="à indiquer"></div>
      <div class="ba noprint"><a target="_blank" rel="noopener" href="https://www.booking.com/searchresults.fr.html?${esc(mq)}">Voir les prix sur Booking</a><a target="_blank" rel="noopener" href="${esc(mine.o)}">Site et téléphone</a><button type="button" class="lk" data-bed="map">Carte</button><button type="button" class="lk" data-bed="off">Retirer</button></div>
      <p class="note">${st.hp?`Compté dans le budget du voyage : ${nt} nuit${nt>1?"s":""} à ${fE(st.hp)}${nb>1?", chambre partagée à 2":""}.`:"Indique le prix trouvé pour l'ajouter au budget du voyage."}</p></div>`}
  if(!HEB||HEB.i!==d.i)return `<section id="heb">${h}<p class="facts">Hôtels, chambres d'hôtes, gîtes, campings : je peux te montrer ce qui existe ${d.own?"autour de ton arrivée":`autour ${deN(esc(d.n))}`}.</p><div class="row noprint"><button type="button" class="go2" data-do="heb">${mine?"Voir d'autres hébergements":"Proposer des hébergements"}</button></div><p class="note">Rien n'est cherché tant que tu ne le demandes pas.</p></section>`;
  if(HEB.st==="load")return `<section id="heb">${h}<p class="load">Recherche des hébergements…</p></section>`;
  if(HEB.st==="err")return `<section id="heb">${h}<p class="note">La recherche n'a pas abouti. <button type="button" class="lk" data-do="heb">Réessayer</button></p>${book}</section>`;
  const L=HEB.L,G=Object.keys(HG).filter(g=>L.some(x=>HG[g].includes(x.k))),f=G.includes(HEB.f)?HEB.f:"all",M=f==="all"?L:L.filter(x=>HG[f].includes(x.k)),V=M.slice(0,HEB.n);
  const seg=G.length>1?`<div class="hf" role="group" aria-label="Type d'hébergement">${["all",...G].map(g=>`<button type="button" data-hf="${g}" aria-pressed="${g===f}">${HGL[g]}${g==="all"?"":` (${L.filter(x=>HG[g].includes(x.k)).length})`}</button>`).join("")}</div>`:"";
  const one=x=>{const j=L.indexOf(x),u=x.o,dist=x.km<1?Math.max(50,Math.round(x.km*20)*50)+" m":fK(x.km),me=mine&&mine.o===x.o;
    return `<li class="${HEB.on===j?"on":""}${me?" me":""}"><span><b><a target="_blank" rel="noopener" href="${esc(u)}" title="Fiche OpenStreetMap : site web et téléphone quand ils sont connus">${esc(x.n)}</a></b><small>${HK[x.k]||"Hébergement"}, à ${dist} ${d.own?"de l'arrivée":"du centre"}</small>${x.a?`<small>${esc(x.a)}</small>`:""}</span><span class="px"><button type="button" class="lk" data-hm="${j}" aria-label="Voir ${esc(x.n)} sur la carte">Carte</button><button type="button" class="pick${me?" on":""}" data-pickbed="${j}" aria-pressed="${!!me}" aria-label="${me?"Retirer":"Choisir"} ${esc(x.n)}">${me?"Choisi":"Choisir"}</button></span></li>`};
  return `<section id="heb">${h}${L.length?`${seg}<ul class="chg lodge">${V.map(one).join("")}</ul>${M.length>V.length?`<div class="row noprint"><button type="button" class="lk" data-do="hebmore">Voir ${Math.min(20,M.length-V.length)} de plus (${M.length-V.length} en tout)</button></div>`:""}`:`<p class="facts">Aucun hébergement connu dans OpenStreetMap ${d.own?"autour de ton arrivée":`autour ${deN(esc(d.n))}`}.</p>`}
    ${book}<p class="note">Adresses tirées d'OpenStreetMap, sans prix ni disponibilités. Clique sur un nom pour voir son site ou son téléphone quand ils sont connus. ${mine?"":"« Choisir » garde l'adresse dans ton trajet et ajoute son prix au budget."}</p></section>`;
}
async function findBeds(d){
  HEB={i:d.i,st:"load",f:"all",n:10};renderTrip();
  try{const L=await lodgings(d);if(trip!==d.i)return;HEB={...HEB,st:"ok",L:L.map(x=>({...x,km:hav(d,x)})).sort((a,b)=>a.km-b.km).slice(0,200)}}
  catch{if(trip!==d.i)return;HEB={...HEB,st:"err"}}
  renderTrip();($("#heb .lodge a, #heb [data-hm]")||$("#heb button"))?.focus({preventScroll:true});
}

function renderTrip(){
  if(st.fn==="trajet")read();formDate();
  const d=CITIES[trip];if(WHO>=st.ppl.length)WHO=0;
  const o=who(),solo=T.on=st.tab==="solo";
  $("#rh").textContent=`${o.n} → ${d.n}`;
  const tabs0=solo?"":`<div class="seg" role="tablist" aria-label="Voyageur">${st.ppl.map((p,i)=>`<button type="button" role="tab" data-who="${i}" aria-selected="${i===WHO}">${esc(p.n||"?")}, ${esc(CITIES[p.c].n)}</button>`).join("")}</div>`;
  if(o===d){VIEW={o,d,P:[o,d],S:[],W:[],V:[],E:[]};$("#trip").innerHTML=tabs0+`<p class="facts">${esc(solo?"Tu":st.ppl[WHO].n||"Cette personne")} ${solo?"es":"est"} déjà sur place.</p>`;drawMap();return}
  {const R=tour(o,d,params(),1),k=R.S.length?[R.S.length,R.km.toFixed(2),o.i,d.i,FUEL?.at,st.veh,!!PLUGS,st.bat,st.ec,st.pw].join("|"):null; // stations et bornes : recalculées seulement quand le tracé change
    if(k!==ONKEY){ONKEY=k;ON=k&&!isEV()?along(R.S):[];PLAN=k&&isEV()&&PLUGS?chargeStops(R.S,R.km):null}}
  const C=count(),{nb,n,R,S,W,E,tot,A,opt,per}=C;if(!opt[TM])TM="car";
  const cov=TM==="cov",P=points(o,d),f1=st.hd.split(":"),t0=+f1[0]*60+ +f1[1],dd=depDay(),nt=st.nt+nights();
  const H=timeline(S,R,t0,ON.filter(q=>q.s[4]&&q.side>=0&&q.k>10),PLAN),end=t0+R.h*60+waited(H,1e9),wait=H.reduce((s,h)=>s+h.min,0);LASTH=[trip,(end-t0)/60];
  const when=m=>{const k=Math.floor(m/1440);return clock(m)+(!k?"":dd?`, ${day(addDays(dd,k),{weekday:"long",day:"numeric"})}`:k===1?", le lendemain":`, ${k} jours plus tard`)};
  const tabs=`<div class="tm" role="tablist" aria-label="Moyen de transport">${["car","train","cov"].map(m=>{const x=opt[m];return `<button type="button" role="tab" data-m="${m}" aria-selected="${TM===m}"${x?"":" disabled"}><span>${MODE[m]}</span><b>${x?fT(x.h+(m==="car"&&PLAN?PLAN.out.reduce((s,c)=>s+c.min,0)/60:0),x.real):"–"}</b><span>${x?(m==="train"?`${Math.round(x.lo)} à ${fE(x.hi)}`:fE(x.cost)+(nb>1?" par pers.":"")):m==="cov"?"trajet trop court":abroad(o,d)?"horaires inconnus":"pas de train"}</span></button>`}).join("")}</div>`;
  const arSeg=`<div class="seg" role="group" aria-label="Type de trajet"><button type="button" data-ar="1" aria-selected="${AR}">Aller-retour</button><button type="button" data-ar="0" aria-selected="${!AR}">Aller simple</button></div>`;
  const w=wxScore(d,st.mo,st.wx),meteo=`${cap(aN(esc(d.n)))} : ${esc(wTxt(w))}.`,all=nb+A.L.length,tk=o.r==="g"&&d.r==="g"&&opt.train&&hav(o,d)*1.15/opt.train.h>120?"TGV":"TER";
  const gaz=[["Voiture",co2Car(R.all.km)/all],["Train",(opt.train?.rk||0)*n*CO2[tk]],["Covoiturage",R.all.km*CO2.car/3]].filter((g,i)=>[1,opt.train,opt.cov][i]),gm=Math.max(...gaz.map(g=>g[1]));
  const co=`<section><h3>CO₂ par personne</h3><div class="co">${gaz.map(g=>`<div><span>${g[0]}</span><i style="--w:${g[1]/gm*100}%"></i><span>${g[1]<10?num(g[1].toFixed(1)):Math.round(g[1])} kg</span></div>`).join("")}</div><p class="note">Ordre de grandeur à l'usage, d'après les facteurs de l'ADEME : ta voiture avec ${all} personne${all>1?"s":""} à bord, covoiturage dans une voiture thermique à 3, train compté en ${tk}.</p></section>`;
  const g=c=>`${c.la},${c.lo}`,via=P.slice(1,-1).map(g).join("|");
  const nav=`<section class="noprint"><h3>Partir avec un GPS</h3><div class="nav"><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&amp;origin=${g(o)}&amp;destination=${g(d)}${via?`&amp;waypoints=${encodeURIComponent(via)}`:""}&amp;travelmode=driving">Google Maps</a>${P.slice(1).map(c=>`<a target="_blank" rel="noopener" href="https://waze.com/ul?ll=${g(c)}&amp;navigate=yes">Waze${P.length>2?` vers ${esc(c.n)}`:""}</a>`).join("")}${S.length?`<button type="button" data-do="gpx">Tracé GPX</button>`:""}</div><p class="note">Google Maps reprend tes étapes ; Waze ne prend qu'une destination à la fois${P.length>2?" : lance-le de nouveau à chaque étape":""}. Les deux suivent le trafic en direct et peuvent choisir une autre route que la tienne. Le fichier GPX garde exactement la tienne.</p></section>`;
  const path=solo?pathHtml(o,d):"",bud=budgetHtml(C,nt),see=`<section id="see" hidden></section>`;
  let body="";
  if(TM==="train"){const t=opt.train,v=t.via.length;
    const fr=frontHtml(C,dd,nt,false);
    body=panes({sum:`<section><p class="facts"><b>${fT(t.h,t.real)}</b> ${t.real&&!v?"avec le train le plus rapide de la journée, correspondances comprises":"porte à porte estimé"}${P.length>2?", sans compter le temps passé aux étapes":""}${v?`, dont un bout de route : ${esc(t.via.join(", "))}`:""}. ${meteo}</p><div class="opts">${arSeg}</div></section>`+tilesHtml([["cout","Billet",`${Math.round(t.lo)} à ${fE(t.hi)}`,"par personne, estimation"],wTile(w,null),fr&&frTile(C),bedTile(d)]),
      route:path+fr+`<section class="nav noprint"><a target="_blank" rel="noopener" href="https://www.sncf-connect.com/">Voir les vrais billets sur SNCF Connect</a></section>`,
      cout:`<section><h3>Coût du trajet</h3><table class="bill"><tr><td>Billet <small>fourchette estimée par personne, selon la date d'achat</small></td><td>${Math.round(t.lo)} à ${Math.round(t.hi)} €</td></tr><tr><td>En voiture, pour comparer <small>${nb>1?`par personne, à ${nb}`:"ce que tu paierais"}</small></td><td>${fC(per)}</td></tr></table></section>`+bud+co,
      place:see+hebHtml(d,nb,dd,nt)},{sum:"l'essentiel",route:t.via.length?"train et route":"en train",cout:`${Math.round(t.lo)} à ${fE(t.hi)}`,place:d.own?"à l'arrivée":esc(d.n)});
  }else{
    const nS=H.filter(h=>h.min).length;
    const inf=`<section><p class="facts"><b>${fK(R.km)}</b>${R.known?`${R.paid<1?", sans péage":`, dont <b>${fK(R.paid)}</b> à péage`}. ${fT(R.h,true)} de conduite sans trafic${nS?`, plus ${nS} arrêt${nS>1?"s":""} (${mins(Math.round(wait))})`:""}.`:" environ, distance et durée estimées."} Arrivée vers <b>${when(end)}</b>. ${meteo}</p><div class="opts"><div class="f"><label for="dd">Je pars le</label><input type="date" id="dd" min="${iso(TODAY)}" value="${dd||""}"></div><div class="f"><label for="hd">À</label><input type="time" id="hd" value="${st.hd}"></div>${arSeg}</div></section>`;
    const bill=cov?`<section><h3>Coût du trajet</h3><table class="bill"><tr><td>Ta place <small>estimation à ${num(st.cr)} €/km</small></td><td>${fC(opt.cov.cost)}</td></tr><tr><td>Coût de la voiture <small>énergie et péages, pour tout le véhicule</small></td><td>${fC(tot)}</td></tr></table><div class="nav noprint"><a target="_blank" rel="noopener" href="https://www.blablacar.fr/search?${esc(new URLSearchParams({fn:o.n,tn:d.n,...(dd?{db:dd}:{})}))}">Voir les vraies annonces sur BlaBlaCar</a></div></section>`:billHtml(C);
    const aut=W.find(q=>q.id==="aut"),low=W.filter(q=>q.id!=="aut").sort((x,y)=>x.p-y.p)[0],gain=aut&&low?(aut.p-low.p)*E.L:0,M=around(o),med=M&&M.med[fi()];
    const plein=W.length&&!cov?`<section><h3>Où faire le plein</h3><div class="st">
      ${med?`<label><input type="radio" name="pl" value="moy"${PLEIN==="moy"?" checked":""}><span><b>${M.cc?`Prix moyen ${PAYS[M.cc].en}`:`Prix médian autour ${deN(esc(o.n))}`}</b><small>${M.cc?"moyenne nationale de la semaine":`stations à moins de ${M.R} km`}</small></span><span class="px">${fP(med)}</span></label>`:""}
      ${W.map(q=>`<label><input type="radio" name="pl" value="${q.id}"${PLEIN===q.id?" checked":""}><span><b>${q.lb}</b><small>${addr(q.s)}, ${q.d}</small></span><span class="px">${fP(q.p)}</span></label>`).join("")}</div>
      ${gain>=1?`<p class="win">Faire le plein hors autoroute te fait gagner environ ${fE(gain)} sur ce trajet.</p>`:""}
      <p class="note">${FUN(st.fu)}, prix publiés par les stations, relevés ${agoTxt()}${o.cc!==d.cc||o.cc!=="FR"?", en France seulement":""}. Zoome sur la carte pour voir toutes les stations et en choisir une autre. Change de carburant dans <a href="#couts" data-in>Ta voiture et tes coûts</a>.</p></section>`:"";
    const load=`<p class="load">${DET==="err"?`L'itinéraire détaillé n'a pas pu être chargé. <button type="button" class="lk" data-retry>Réessayer</button>`:"Calcul de l'itinéraire…"}</p>`;
    const N=S.length?near(S,P).slice(0,3):[];
    const halt=N.length?`<section class="noprint"><h3>À voir en chemin</h3><div class="halt">${N.map(x=>`<div><button type="button" data-go="${x.c.i}">${photo(x.c)}<b>${esc(x.c.n)}</b><small>à ${fT(timeAt(S,x.k),true)} de route</small></button>${solo?`<button type="button" class="lk" data-add="${x.c.i}" aria-label="Ajouter ${esc(x.c.n)} en étape">Ajouter en étape</button>`:""}</div>`).join("")}</div></section>`:"";
    const pk=cov?"":parkHtml(C),fr=frontHtml(C,dd,nt,true),nV=variants(...legs(o,d)[0]).length,pc=NEAR&&PARKS[NEAR.c.i],lot=pc!==undefined&&pc!==null&&NEAR?LOTS.p[pc]:null,le=lot?parkCost(lot,stayAt(NEAR.c)):null;
    const tiles=tilesHtml([S.length?["dep","Départ conseillé","…","calcul en cours","tbest"]:["dep","Départ",clock(t0),"calcul de la route…"],
      ["cout",cov?"Ta place":"Coût du trajet",cov?fE(opt.cov.cost):fE(per),cov?"en covoiturage, estimation":`${nb>1||A.L.length?"par personne, ":""}${AR?"aller-retour":"aller simple"}`],
      ["route","Route",R.known?fK(R.km):"…",R.known?`${R.all.toll<.01?"sans péage":`péages ${fE(R.all.toll)}`}${nV>1?`, ${nV} routes au choix`:""}`:"calcul en cours"],
      wTile(w,S.length?"dep":null),
      cov||(!lot&&!NEAR?.L.length&&d.cc!=="FR")?0:["place","Parking",lot?(le===0?"Gratuit":le==null?"Choisi":fE(le)):NEAR?.L.length?`${NEAR.L.length} parking${NEAR.L.length>1?"s":""}`:"–",lot?esc(lot[0]):NEAR?.L.length?(NEAR.priced?"prix connus, à choisir":"près de l'arrivée"):d.cc==="FR"?"aucun connu":"France seulement"],
      fr&&frTile(C),bedTile(d)]);
    body=panes({sum:inf+tiles,
      dep:(S.length?`<section id="best"></section>`:"")+busyHtml(dd,t0,nt)+(S.length?`<section id="sky"></section>`:""),
      route:path+(S.length?waysHtml(C):"")+fr+`<section><h3>Feuille de route</h3>${S.length?roadbook(C,H,t0,end):load}</section>`+halt+nav,
      cout:bill+(cov||!solo?"":ridersHtml(C))+plein+(isEV()&&!cov&&S.length?plugsHtml():"")+bud+co,
      place:pk+see+hebHtml(d,nb,dd,nt)},{sum:"l'essentiel",dep:`à ${clock(t0)}`,route:R.known?fK(R.km):"",cout:cov?fE(opt.cov.cost):`${fE(per)}${nb>1||A.L.length?" / pers.":""}`,place:d.own?"à l'arrivée":esc(d.n)});
  }
  const isFav=favAt(o,d)>=0,isHab=habOf(),hTrip=TM==="car"?(end-t0)/60:opt[TM].h;
  CAL1=dd?calOf(o,d,dd,st.hd,hTrip,location.href.split("#")[0]+tripUrl(),AR):null;
  const calBtn=CAL1?`<details class="cal"><summary>Ajouter à l'agenda</summary><div><a href="${esc(CAL1.g)}" target="_blank" rel="noopener">Google Agenda</a><button type="button" data-do="ics">iPhone, Outlook… (fichier .ics)</button></div></details>`:`<button type="button" data-do="nocal">Ajouter à l'agenda</button>`;
  const acts=`<div class="acts noprint"><button type="button" data-do="fav" class="save${isFav?" ok":""}">${isFav?"Enregistré ✓":"Enregistrer le trajet"}</button>${isFav?`<button type="button" class="lk unfav" data-do="unfav">Retirer de mes trajets</button>`:""}${solo&&st.fn==="trajet"?`<button type="button" data-do="hab" aria-pressed="${isHab}">${isHab?"Trajet habituel":"Marquer comme habituel"}</button>`:""}${calBtn}<button type="button" data-do="share">Partager</button><span id="said" role="status"></span></div>`;
  const sk=[o.i,d.i,dd,st.hd,S.length,H.map(h=>h.min)].join("|"),old=$("#sky"),kept=old?.dataset.k===sk?old.innerHTML:"",was=$("#best")?.innerHTML||"",tbw=$("#tbest")?.innerHTML||"",openF=$(".fees")?.open; // la météo déjà affichée reste en place si rien n'a bougé
  $("#trip").innerHTML=tabs0+tabs+acts+body;pill(false);
  const V=TM==="train"?[]:legs(o,d).flatMap(([a,b],i)=>variants(a,b).filter(v=>v.id!==picked(a,b)).map(v=>({id:v.id,leg:i,S:stepsOf(v),h:roadOf(a,b,v).h})));
  VIEW={o,d,P,S:TM==="train"?[]:S,W:TM==="car"?W:[],V,E:TM==="car"&&PLAN?PLAN.out:[],see:VIEW&&VIEW.d===d?VIEW.see:null,heb:HEB&&HEB.i===d.i&&HEB.L||null,bed:bedOf(d)};
  drawMap();fillSights(d);
  if(TM!=="train"&&S.length){const el=$("#sky");el.dataset.k=sk;if(kept)el.innerHTML=kept;else fillSky(S,R,H,t0,dd);
    if(was&&BTRIP===o.i+"|"+d.i){$("#best").innerHTML=was;if(tbw&&$("#tbest"))$("#tbest").innerHTML=tbw}BTRIP=o.i+"|"+d.i;fillBest(S,R,H,t0,dd,nt)}
  if(openF&&$(".fees"))$(".fees").open=true;fillFree();
}
// météo heure par heure, là où la voiture se trouvera
async function fillSky(S,R,H0,t0,dd){
  const el=$("#sky");if(!el)return;
  if(!dd||dd>LAST||dd<iso(TODAY)){el.innerHTML=`<h3>Météo sur la route</h3><p class="note">${dd?"Les prévisions s'arrêtent à 16 jours.":"Choisis une date de départ pour voir la météo heure par heure."}</p>`;return}
  const {o,d}=VIEW,n=R.km<90?3:5,dayOf=m=>addDays(dd,Math.floor(m/1440)),pts=[...Array(n)].map((_,i)=>{const k=R.km*i/(n-1);return {...pointAt(S,k),k,m:t0+timeAt(S,k)*60+waited(H0,k)}}).filter(p=>dayOf(p.m)<=LAST);
  try{
    const H=await roadWeather(pts,dd,dayOf(pts[pts.length-1].m));if(!el.isConnected)return;
    const L=pts.map((p,i)=>{const h=H[i],j=Math.min(h.time.length-1,Math.round(p.m/60));return {p,T:h.temperature_2m[j],r:h.precipitation_probability[j],c:h.weather_code[j],v:h.wind_gusts_10m[j]}}).filter(x=>x.T!==null);
    const bad=L.some(x=>sky(x.c)==="neige"||x.T<=1)?"Risque de neige ou de verglas sur une partie du trajet : regarde les conditions avant de partir.":L.some(x=>x.v>=80)?"Fortes rafales attendues sur une partie du trajet.":"";
    const nm=p=>{if(!p.k)return o.n;if(p.k>=R.km-.1)return d.n;const c=CITIES.slice(0,BASE).map(c=>[hav(c,p),c.n]).sort((a,b)=>a[0]-b[0])[0];return c[0]<22?"vers "+c[1]:"km "+Math.round(p.k)};
    el.innerHTML=`<h3>Météo sur la route, ${dd===iso(TODAY)?"aujourd'hui":day(dd)}</h3><ol class="wx">${L.map(x=>`<li><time>${clock(x.p.m)}${x.p.m>=1440?`, ${day(dayOf(x.p.m),{weekday:"short"})}`:""}</time><b>${Math.round(x.T)} °C</b><span>${sky(x.c)}</span><span>pluie ${x.r??0} %</span><small>${esc(nm(x.p))}</small></li>`).join("")}</ol>${bad?`<p class="win">${bad}</p>`:""}<p class="note">Prévisions Open-Meteo à l'heure de passage. Au-delà de 5 jours, elles restent incertaines.</p>`;
  }catch{if(el.isConnected)el.innerHTML=`<h3>Météo sur la route</h3><p class="note">Prévisions indisponibles pour le moment.</p>`}
}
async function fillSights(d){
  const el=$("#see");if(!el)return;
  try{const L=await sights(d);if(!el.isConnected||CITIES[trip]!==d)return;VIEW.see=L;
    if(L.length){el.hidden=false;el.innerHTML=`<h3>À voir sur place</h3><ul class="see3">${L.map(x=>`<li><a target="_blank" rel="noopener" href="${esc(wiki(x.t))}"><span class="im">${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy">`:`<svg viewBox="0 0 24 24" aria-hidden="true">${PI.place}</svg>`}</span><span class="tx"><b>${esc(x.t)}</b><small>${esc(cap(x.d))}</small><em><svg viewBox="0 0 24 24" aria-hidden="true">${PI.place}</svg>à ${fK(Math.max(.1,hav(d,x)))} du centre</em></span></a></li>`).join("")}</ul><p class="note">D'après les articles de Wikipédia situés à moins de 12 km, avec leur photo principale (licences libres, auteurs sur chaque article).</p>`}
  }catch{}
}
async function fetchRoute(){ // charge le tracé de chaque partie, et en même temps les autres routes possibles
  ABORT?.abort();if(trip===null)return;
  const o=who(),d=CITIES[trip];if(o===d)return;T.on=st.tab==="solo";
  const c=ABORT=new AbortController(),ok=()=>!c.signal.aborted,draw=()=>{if(ok()){applyPend();renderTrip();lead()}};DET="";VDET="load";
  if(isEV()&&!PLUGS)loadPlugs().then(draw).catch(()=>{});
  if(!LOTS)loadLots().then(draw).catch(()=>{});
  let queue=Promise.resolve(),part=false;
  const more=(a,b)=>{queue=queue.then(()=>loadVariants(a,b,draw,c.signal)).catch(()=>{})};
  try{
    for(const [a,b] of [...legs(o,d),...(AR&&direct(2)?[[d,o]]:[])]){let asked=a===d;
      await loadRoute(a,b,s=>{if(!ok())return;part=part||s==="partial";DET=part?"partial":s;if(!asked){asked=true;more(a,b)}draw()},c.signal)}
  }catch(e){if(ok()&&!tour(o,d,params(),1).S.length)DET="err"}
  await queue;if(ok()){VDET="ok";draw();refreshSnap()}
}
const place=c=>c.own?`${c.lb}@${c.la},${c.lo}`:c.n;
const tripUrl=()=>{const q=new URLSearchParams({de:place(who()),vers:place(CITIES[trip])});if(st.tab==="solo")for(const s of T.stops)q.append("par",place(CITIES[s.c])+(s.m===30?"":`~${s.m}`));return "#"+q};
const done=f=>!f.hab&&!!f.dt&&f.dt<iso(TODAY); // trajet passé : gardé tel quel dans l'historique
const favAt=(o,d)=>st.fav.findIndex(f=>!done(f)&&f.a.lb===label(o)&&f.b.lb===label(d));
const pack=c=>({n:c.n,lb:label(c),la:c.la,lo:c.lo,cc:c.cc});
const habOf=()=>trip!==null&&!!st.fav[favAt(who(),CITIES[trip])]?.hab; // trajet habituel : refait souvent, sans date fixe
const favOf=()=>({a:pack(who()),b:pack(CITIES[trip]),s:T.stops.map(s=>({...pack(CITIES[s.c]),m:s.m})),p:T.pas.map(p=>({...p,a:p.a===null?null:label(CITIES[p.a]),b:p.b===null?null:label(CITIES[p.b])})),r:T.back,tm:TM!=="car"?TM:undefined,rt:PEND.length?st.fav[favAt(who(),CITIES[trip])]?.rt:picksOf(),c:costSnap(),id:st.fav[favAt(who(),CITIES[trip])]?.id||Math.random().toString(36).slice(2,10),paid:st.fav[favAt(who(),CITIES[trip])]?.paid,dt:habOf()?null:depDay(),hd:st.hd,hab:habOf()||undefined,ar:AR,nb:st.nb,h:bedOf(CITIES[trip]),hp:bedOf(CITIES[trip])?st.hp:undefined});
function load(f){ // remet les étapes et les passagers d'un trajet enregistré
  const s=(f.s||[]).map(x=>({c:addPlace(x),m:x.m})),at=l=>l===null?null:s.find(x=>label(CITIES[x.c])===l)?.c??null;
  reset({stops:s,pas:(f.p||[]).map(p=>({...p,a:at(p.a),b:at(p.b)})),back:f.r});PEND=f.rt||[];if(f.tm)TM=f.tm;
  if(f.h&&f.b){st.beds={...(st.beds||{}),[f.b.lb]:f.h};if(f.hp)st.hp=f.hp}
  if(f.dt!==undefined){DD=f.dt&&f.dt>=iso(TODAY)?f.dt:null;AR=f.ar;if(f.hd)st.hd=f.hd;if(f.nb){st.nb=f.nb;$("#nb").value=f.nb}}
}
// --- compte facultatif : les trajets enregistrés suivent la personne sur tous ses appareils ---
const ACC={open:false,st:"",at:0,msg:fromLogin?.err?"La connexion n'a pas abouti : "+fromLogin.err:"",mail:false,sent:""};
const keepFav=()=>{st.favAt=Date.now();save();if(session())push(st.fav).then(()=>{ACC.st="ok";ACC.at=Date.now();accUi()},e=>{ACC.st="err";ACC.msg=e.message;accUi()})};
async function syncFavs(){
  const s=session();if(!s?.u)return;ACC.st="sync";accUi();
  try{const R=await pull(),k=f=>f.id||f.a.lb+"|"+f.b.lb;
    if(st.favUser!==s.u.id){ // première connexion sur cet appareil : on réunit les trajets du compte et ceux de l'appareil
      const M=new Map((R?.L||[]).map(f=>[k(f),f]));for(const f of st.fav)if(!M.has(k(f)))M.set(k(f),f);
      st.fav=[...M.values()];st.favUser=s.u.id;st.favAt=Date.now();save();await push(st.fav);
    }else if(!R)await push(st.fav);
    else if(R.t>(st.favAt||0)){st.fav=R.L;st.favAt=R.t;save()} // changé sur un autre appareil
    else if((st.favAt||0)>R.t)await push(st.fav);
    ACC.st="ok";ACC.at=Date.now();ACC.msg="";
  }catch(e){ACC.st="err";ACC.msg=e.message}
  accUi();trip===null?favs():render();
}
function accUi(){
  const el=$("#acc");if(!el)return;const s=session(),me=$("#me");
  me.hidden=!accountsOn;el.hidden=!accountsOn||!ACC.open;me.setAttribute("aria-expanded",String(!el.hidden));$("#accl").hidden=!accountsOn||!!s;if(!accountsOn)return;
  const who=s?.u?.nom||s?.u?.mail||"";$("#mel").textContent=s?(who.split(/[ @]/)[0]||"Mon compte"):"Se connecter";me.classList.toggle("in",!!s);
  $("#mav").innerHTML=s?esc((who.trim()[0]||"?").toUpperCase()):'<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>';
  const msg=ACC.msg?`<p class="note ko" role="alert">${esc(ACC.msg)}</p>`:"";
  if(!s){el.innerHTML=`<div class="acct"><span class="av" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg></span><p><b>Retrouve tes trajets sur tous tes appareils</b><small>Compte gratuit. Sans compte, ils restent sur cet appareil.</small></p></div>
    <div class="accb"><button type="button" class="acc1" data-acc="google"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.2Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.2 1.1 4.6L6.4 14Z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1Z"/></svg>Continuer avec Google</button>
    ${ACC.mail?`<form class="accm" id="accm"><input type="email" id="accmail" required autocomplete="email" placeholder="ton@adresse.fr" aria-label="Ton adresse e-mail"><button type="submit">Recevoir le lien</button></form>`:`<button type="button" data-acc="mail">Avec mon e-mail</button>`}</div>
    ${ACC.sent?`<p class="note" role="status">Lien envoyé à ${esc(ACC.sent)}. Ouvre-le sur cet appareil pour te connecter.</p>`:""}${msg}`;return}
  const nm=s.u?.nom||s.u?.mail||"Ton compte",stx=ACC.st==="sync"?"Synchronisation…":ACC.st==="err"?"Pas synchronisé pour l'instant":ACC.at?`Trajets synchronisés à ${new Date(ACC.at).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}`:"Connexion…";
  el.innerHTML=`<div class="acct"><span class="av on" aria-hidden="true">${esc((nm.trim()[0]||"?").toUpperCase())}</span><p><b>${esc(nm)}</b><small>${s.u?.nom&&s.u?.mail?esc(s.u.mail)+", ":""}${stx}</small></p></div>
    <div class="accb"><button type="button" data-acc="out">Se déconnecter</button><button type="button" class="lk" data-acc="del">Supprimer mon compte</button></div>${msg}`;
}
$("#acc")?.addEventListener("click",async e=>{
  const k=e.target.closest("[data-acc]")?.dataset.acc;if(!k)return;ACC.msg="";
  if(k==="google")return withGoogle();
  if(k==="mail"){ACC.mail=true;accUi();$("#accmail")?.focus();return}
  if(k==="out"){await signOut();st.fav=[];st.favUser=null;st.favAt=0;save();ACC.st="";accUi();favs();$("#kept").textContent="Déconnecté. Tes trajets restent sur ton compte.";return}
  if(k==="del"){if(!confirm("Supprimer ton compte et les trajets qui y sont enregistrés ? C'est définitif. Une copie reste sur cet appareil."))return;
    try{await forget();st.favUser=null;save();ACC.st="";accUi();favs()}catch(x){ACC.msg="Suppression impossible pour l'instant : "+x.message;accUi()}}
});
$("#me").addEventListener("click",()=>{ACC.open=!ACC.open;accUi();if(ACC.open)$("#acc button")?.focus()});
$("#accgo").addEventListener("click",()=>{ACC.open=true;accUi();scrollTo({top:0,behavior:"smooth"});$("#acc button")?.focus({preventScroll:true})});
document.addEventListener("click",e=>{if(ACC.open&&!e.composedPath().some(n=>n.id==="acc"||n.id==="me"||n.id==="accgo")){ACC.open=false;accUi()}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&ACC.open){ACC.open=false;accUi();$("#me").focus()}});
$("#acc")?.addEventListener("submit",async e=>{
  e.preventDefault();const m=$("#accmail").value.trim();if(!m)return;
  try{await byMail(m);ACC.sent=m;ACC.mail=false}catch(x){ACC.msg="Envoi impossible : "+x.message}accUi();
});

function sync(){ // un trajet enregistré suit les changements de date, d'heure, d'étapes, de passagers, d'hébergement ou de route
  const i=trip!==null&&st.tab==="solo"?favAt(who(),CITIES[trip]):-1;if(i>=0){st.fav[i]=favOf();keepFav();favs();saveBar("auto")}else if(trip!==null){DIRTY=true;saveBar()}
}
// --- enregistrer le trajet : un bouton dans la fiche, et une barre en bas de l'écran tant que le trajet n'est pas gardé ---
let DIRTY=false,PEND=[],SBT=0;
const where=()=>session()?"sur ton compte":"sur cet appareil";
let LASTH=null; // [trajet, durée en heures avec pauses et étapes], tirée de la feuille de route
function costSnap(){ // ce que coûte le trajet, comme la fiche l'affiche : gardé avec le trajet enregistré, pour la liste et l'historique
  if(trip===null)return undefined;const C=count(),{A,nb,opt,R,E}=C;if(!R.all.km)return undefined;
  const car=TM==="car",cov=TM==="cov",pk=car?parked(C):[],pe=pk.reduce((t,x)=>t+x.e,0)/nb,tp=car?C.per:cov?opt.cov.cost:(opt.train.lo+opt.train.hi)/2,nt=st.nt+nights(),bed=nt*st.hp/(nb>1?2:1),food=(nt+1)*st.rp,r=v=>Math.round(v*100)/100;
  return {tm:TM,nb,km:Math.round(R.all.km),h:r(car&&LASTH?.[0]===trip?LASTH[1]:opt[TM]?.h??R.h),fuel:r(car?E.cost:0),toll:r(car?R.all.toll:0),pas:r(car?A.sum:0),np:car?A.L.length:0,tp:r(tp),park:r(pe),bed:r(bed),food:r(food),sum:r(tp+pe+bed+food),real:!!R.known,at:Date.now()};
}
function refreshSnap(){ // à l'ouverture d'un trajet enregistré : les prix du jour remplacent les anciens
  const i=trip!==null&&st.tab==="solo"?favAt(who(),CITIES[trip]):-1;if(i<0)return;const c=costSnap(),o=st.fav[i].c;
  if(c&&(!o||Math.abs(o.sum-c.sum)>.5||Math.abs((o.h||0)-c.h)>.05||o.np!==c.np)){st.fav[i]={...st.fav[i],c};keepFav();favs()}
}
function saveTrip(){
  if(trip===null)return;const o=who(),d=CITIES[trip];if(o===d)return;
  if(st.fn!=="trajet"&&st.tab==="solo"){setFn("trajet");fillCities()}
  const i=favAt(o,d);if(i<0)st.fav.push(favOf());else st.fav[i]=favOf();
  keepFav();DIRTY=false;render();saveBar("done");say(`Trajet enregistré ${where()}. Tes prochains changements seront gardés automatiquement.`);
}
function saveBar(m){ // m : "done" juste après l'enregistrement, "auto" quand un changement vient d'être gardé
  const b=$("#savebar");if(!b)return;clearTimeout(SBT);
  const on=trip!==null&&st.tab==="solo"&&who()!==CITIES[trip],saved=on&&favAt(who(),CITIES[trip])>=0;
  if(!on||(saved&&!m)||(!saved&&!DIRTY)){b.classList.remove("show","ok");return}
  b.classList.toggle("ok",saved);$("#sbt").textContent=saved?(m==="done"?`Trajet enregistré ${where()} ✓`:"Modifications enregistrées ✓"):"Ton trajet n'est pas encore enregistré";
  $("#sbb").hidden=saved;b.classList.add("show");if(saved)SBT=setTimeout(()=>b.classList.remove("show","ok"),m==="done"?2600:1400);
}
$("#sbb").addEventListener("click",saveTrip);
const picksOf=()=>{if(trip===null)return undefined;const L=legs(who(),CITIES[trip]).map(([a,b])=>{const id=picked(a,b);if(id==="ign")return null;const v=variants(a,b).find(v=>v.id===id);return v?{a:label(a),b:label(b),id,km:Math.round(roadOf(a,b,v).km)}:null}).filter(Boolean);return L.length?L:undefined};
function applyPend(){ // route choisie dans un trajet enregistré : remise dès que les autres routes sont chargées
  if(!PEND.length||trip===null)return;
  PEND=PEND.filter(p=>{const g=legs(who(),CITIES[trip]).find(([a,b])=>label(a)===p.a&&label(b)===p.b);if(!g)return false;const V=variants(...g);if(!V.length)return true;
    const v=V.find(v=>v.id===p.id&&Math.abs(roadOf(...g,v).km-p.km)<4)||V.find(v=>v.id!=="ign"&&Math.abs(roadOf(...g,v).km-p.km)<2);if(v)pickRoute(...g,v.id);return false});
}
function changed(refetch){ // étapes ou passagers modifiés : l'adresse et le trajet enregistré suivent
  sync();history.replaceState(null,"",tripUrl());renderTrip();lead();if(refetch)fetchRoute();
}
function openTrip(i,o={}){
  if(trip!==i)PANE="sum";DIRTY=false;PEND=[];
  trip=i;PLEIN="moy";PARKS={};PKAT=null;PKM={};ONKEY=null;LEG=0;forgetPicks();if(!o.keep){TM="car";WHO=0;AR=true}
  if(!o.same){const f=o.from||(st.tab==="solo"?st.fav[favAt(who(),CITIES[i])]:null);if(f)load(f);else reset()}
  fillCities();render();fetchRoute();
  if(!o.nav)history.pushState(null,"",tripUrl());
  loadForecast([CITIES[i]]).then(x=>{if(x&&trip===i)render()}).catch(()=>{});
  if(!o.still)$("#res").scrollIntoView({behavior:"smooth"});
}
function closeTrip(o={}){
  if(trip===null)return;const i=trip;ABORT?.abort();trip=null;DD=null;forgetPicks();reset();$("#to").value="";$("#kept").textContent="";render();
  if(!o.nav)history.pushState(null,"",location.pathname+location.search);
  if(o.still||st.fn==="trajet")return;
  const c=$("#c"+i);(c||$("#res")).scrollIntoView({block:c?"center":"start"});
}
function readUrl(){ // lien partagé, ou boutons précédent et suivant du navigateur
  const q=new URLSearchParams(location.hash.slice(1)),find=s=>{
    if(!s)return null;const m=s.match(/^(.+)@(-?[\d.]+),(-?[\d.]+)$/);if(!m)return CITIES.find(c=>c.n===s)?.i??null;
    const la=+m[2],lo=+m[3],lb=m[1].slice(0,120);
    return la>35.5&&la<59&&lo>-11&&lo<19?addPlace({n:lb.replace(/^Ma position, /,"").replace(ccOf({la,lo})==="FR"?/, \d{5}.*$/:/, .*$/,"").slice(0,60),lb,la,lo}):null};
  const a=find(q.get("de")),b=find(q.get("vers"));
  if(b===null){closeTrip({nav:true});return false}
  if(a!==null){const k=st.tab==="grp"?st.ppl.findIndex(p=>p.c===a):-1;if(k>=0)WHO=k;else{if(st.fn==="amis")setFn("trajet");st.dep=a}}
  const via=[];
  for(const s of q.getAll("par").slice(0,8)){const m=s.match(/~(n|\d{1,3})$/),c=find(m?s.slice(0,m.index):s);if(c!==null&&c!==b&&c!==st.dep&&!via.some(v=>v.c===c))via.push({c,m:!m?30:m[1]==="n"?"n":+m[1]})}
  const f=st.fav[favAt(who(),CITIES[b])];if(f&&(f.s||[]).length===via.length)load(f);else reset({stops:via});
  fillCities();openTrip(b,{nav:true,keep:true,same:true});return true;
}

// --- trajets enregistrés ---
const hm=t=>{const [h,m]=(t||"09:00").split(":");return +h*60+ +m};
const coming=()=>st.fav.filter(f=>f.dt&&f.dt>=iso(TODAY)).sort((a,b)=>(a.dt+a.hd).localeCompare(b.dt+b.hd));
function formDate(){ // la date, l'heure et le type de trajet sont aussi dans la fiche : les deux restent d'accord
  for(const [k,v] of [["jd",DD||""],["jh",st.hd],["jr",AR?"1":"0"]]){const e=$("#"+k);if(e!==document.activeElement&&e.value!==v)e.value=v}
  $("#jd").min=iso(TODAY);const has=trip!==null&&st.fn==="trajet"&&favAt(who(),CITIES[trip])>=0;$("#keep").textContent=has?"Enregistré":"Enregistrer le trajet";$("#keep").classList.toggle("on",has);
}
function favs(){
  const n=st.fav.length;$("#nfav").hidden=!n;$("#nfav").textContent=n>1?`${n} trajets enregistrés`:"1 trajet enregistré";
  $("#favs").hidden=st.fn!=="trajet";if(st.fn!=="trajet")return;
  accUi();$("#favn").textContent=n?(session()?"Enregistrés sur ton compte : tu les retrouves sur tous tes appareils.":"Gardés dans ce navigateur, sur cet appareil."):"Rien pour l'instant. Choisis un départ et une arrivée, puis « Enregistrer le trajet » : le trajet t'attendra ici.";
  const up=[],past=[];st.fav.forEach((f,k)=>(done(f)?past:up).push({f,k}));
  const key=f=>f.hab?"!":!f.dt?"1":"0"+f.dt+f.hd;up.sort((x,y)=>key(x.f).localeCompare(key(y.f)));past.sort((x,y)=>(y.f.dt+y.f.hd).localeCompare(x.f.dt+x.f.hd));
  $("#favl").innerHTML=up.map(x=>favRow(x,false)).join("");
  // historique : ce que tes trajets passés t'ont coûté, mois par mois
  const M=new Map();for(const {f} of past){const v=spentOf(f);if(v===null)continue;const m=f.dt.slice(0,7),o=M.get(m)||{v:0,r:0,n:0};M.set(m,{v:o.v+v,r:o.r+(f.paid?1:0),n:o.n+1})}
  const spent=[...M.values()].reduce((a,b)=>a+b.v,0),nr=past.filter(({f})=>f.paid).length,km=past.reduce((t,{f})=>t+(f.c?.km||0),0),soon=up.filter(({f})=>f.dt&&f.c&&!f.paid).reduce((t,{f})=>t+f.c.sum,0);
  const kind=(r,n)=>r===n?"réel":r?"en partie estimé":"estimé";
  const mo=m=>cap(new Date(m+"-15T12:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"}));
  const chips=[soon?`<div><b>${fC(soon)}</b><small>prévus sur tes prochains trajets</small></div>`:"",past.length?`<div><b>${fC(spent)}</b><small>dépensés sur ${past.length} trajet${past.length>1?"s":""} passé${past.length>1?"s":""}${km?`, ${fK(km)}`:""}, ${kind(nr,past.length)}</small></div>`:"",...[...M].sort().reverse().slice(0,6).map(([m,o])=>`<div><b>${fC(o.v)}</b><small>${mo(m)}, ${kind(o.r,o.n)}</small></div>`)].join("");
  $("#hist").innerHTML=(chips?`<h3>Tes dépenses</h3><div class="spend">${chips}</div><p class="note">Réel : ce que tu as saisi après le trajet. Estimé : ta part calculée dans la fiche (transport, parking, hébergement, sur place), aux prix du jour où le trajet a été enregistré pour la dernière fois.</p>`:"")
    +(past.length?`<h3>Tes trajets passés</h3><ul class="favl past">${past.map(x=>favRow(x,true)).join("")}</ul>`:"");
}
const costRows=(c,one)=>`<details class="cdet"><summary>Détail des coûts</summary><table class="bill">${c.tm==="car"?`<tr><td>Carburant</td><td>${fC(c.fuel)}</td></tr><tr><td>Péages</td><td>${fC(c.toll)}</td></tr>${c.pas?`<tr><td>Payé par ${c.np>1?`tes ${c.np} passagers`:"ton passager"} <small>covoiturage</small></td><td>− ${fC(c.pas)}</td></tr>`:""}<tr class="tot"><td>Transport${c.nb>1?` <small>ta part, à ${c.nb}</small>`:""}</td><td>${fC(c.tp)}</td></tr>`:`<tr class="tot"><td>${c.tm==="train"?"Train <small>estimation</small>":"Covoiturage <small>estimation</small>"}</td><td>${fC(c.tp)}</td></tr>`}${c.park?`<tr><td>Parking</td><td>${fC(c.park)}</td></tr>`:""}${c.bed?`<tr><td>Hébergement</td><td>${fC(c.bed)}</td></tr>`:""}${c.food?`<tr><td>Sur place</td><td>${fC(c.food)}</td></tr>`:""}<tr class="tot"><td>Total par personne</td><td>${fC(c.sum)}</td></tr></table><p class="note">${fK(c.km)}, ${one?"aller simple":"aller-retour"}. Calculé le ${new Date(c.at).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"})}${c.real?"":", en partie estimé"}.</p></details>`;
// ce que tu as vraiment payé, saisi après le trajet : remplace l'estimation dans tes dépenses
const PK=[["fuel","Carburant"],["toll","Péages"],["oth","Autres frais","parking, hôtel, repas…"],["pas","Reçu de tes passagers"]];
const dec=v=>(+v).toFixed(2).replace(".",",");
const paidSum=p=>(p.fuel||0)+(p.toll||0)+(p.oth||0)-(p.pas||0);
const spentOf=f=>f.paid?paidSum(f.paid):f.c?f.c.sum:null;
const paidNum=v=>{const n=parseFloat(String(v).replace(",",".").replace(/[^\d.]/g,""));return Number.isFinite(n)&&n>=0?Math.round(n*100)/100:0};
const paidForm=(f,k)=>{const p=f.paid||{},c=f.c||{};return `<details class="cdet paid"${f.paid?"":""}><summary>${f.paid?"Modifier ce que tu as payé":"Saisir ce que tu as vraiment payé"}</summary><div class="pf">${PK.map(([id,lb,hint])=>`<label><span>${lb}${hint?` <small>${hint}</small>`:""}</span><input type="text" inputmode="decimal" data-pk="${id}" value="${p[id]!==undefined?dec(p[id]):""}" placeholder="${id==="oth"?"0,00":(v=>v===undefined?"":dec(v))(id==="fuel"?c.fuel:id==="toll"?c.toll:c.pas)}"></label>`).join("")}<button type="button" class="now" data-paid="${k}">Enregistrer</button>${f.paid?`<button type="button" class="lk" data-unpaid="${k}">Effacer</button>`:""}</div><p class="note">Ce que tu as payé toi-même, en euros. Une case laissée vide garde l'estimation de la fiche, écrite en gris.</p></details>`};
function favRow({f,k},old){
  const a=CITIES[addPlace(f.a)],b=CITIES[addPlace(f.b)],nb=f.nb||st.nb,s=f.s||[],one=f.ar===false,c=f.c,x=c?null:options(a,b,{...params(),nb}).car;
  const h=c?c.h:x.h,real=c?true:x.real,pd=f.paid?paidSum(f.paid):null,price=pd!==null?`${fC(pd)} payés, réel${c?` (${c.nb>1?"ta part estimée":"estimé"} : ${fC(c.sum)})`:""}`:c?`${fC(c.sum)} par pers., tout compris, estimé`:`${s.length?"sans les étapes, ":""}environ ${fE(one?x.cost/2:x.cost)} par pers.`;
  const left=f.dt?Math.round((new Date(f.dt+"T12:00")-TODAY)/864e5):null,q=f.dt&&left>=0&&CAL&&busy(f.dt),on=!old&&trip===b.i&&st.dep===a.i;
  const what=`<div class="t"><button type="button" class="lk" data-fav="${k}">${esc(a.n)} → ${esc(b.n)}</button><small>${s.length?`par ${esc(et(s.map(x=>x.n)))}, `:""}${one?"aller simple":"aller-retour"}, ${nb} voyageur${nb>1?"s":""}${c?.np?`, ${c.np} passager${c.np>1?"s":""}`:""}</small></div>`;
  const del=`<button type="button" class="x" data-unfav="${k}" aria-label="Supprimer ${esc(a.n)} vers ${esc(b.n)}">✕</button>`;
  if(f.hab)return `<li class="hab${on?" on":""}"><div class="d"><b>Habituel</b><span>Quand tu veux</span></div>${what}
    <div class="p"><b>${fT(h,real)}</b><small>${price}</small>${c?costRows(c,one):""}<button type="button" class="now" data-now="${k}">Partir maintenant</button></div>${del}</li>`;
  if(old)return `<li class="was"><div class="d"><b>${day(f.dt,{weekday:"short",day:"numeric",month:"short"})}</b><span>${f.dt.slice(0,4)!==iso(TODAY).slice(0,4)?f.dt.slice(0,4)+", ":""}à ${clock(hm(f.hd))}</span></div>${what}
    <div class="p"><b>${fT(h,real)}</b><small>${price}</small>${c?costRows(c,one):""}${paidForm(f,k)}<button type="button" class="now redo" data-fav="${k}">Refaire ce trajet</button></div>${del}</li>`;
  const cal=f.dt&&left>=0?calOf(a,b,f.dt,f.hd,h,location.href.split("#")[0]+"#"+new URLSearchParams({de:place(a),vers:place(b)}),!one):null;if(cal)CALS[k]=cal;
  const when=left===null?"Date à choisir":left===0?"Aujourd'hui":left===1?"Demain":`Dans ${left} jours`;
  return `<li class="${on?"on":""}"><div class="d">${f.dt?`<b>${day(f.dt,{weekday:"short",day:"numeric",month:"short"})}</b>`:""}<span>${when}${f.dt?`, ${clock(hm(f.hd))}`:""}</span></div>${what}
    <div class="p"><b>${fT(h,real)}</b><small>${price}</small>${q&&q.go>1?`<small class="ko">route : jour ${LV[q.go]}</small>`:""}${c?costRows(c,one):""}${left===0?paidForm(f,k):""}${cal?`<details class="cal"><summary>Ajouter à l'agenda</summary><div><a href="${esc(cal.g)}" target="_blank" rel="noopener">Google Agenda</a><button type="button" data-ics="${k}">iPhone, Outlook… (.ics)</button></div></details>`:""}</div>${del}</li>`;
}

// --- carte routière interactive ---
function drawTrip(){
  if(!VIEW)return;
  if(!TMAP)TMAP=new RoadMap($("#tmap"),layTrip);
  const {P,S,V}=VIEW,all=S.flatMap(g=>g.p);TMAP.world(P.some(c=>c.cc!=="FR"));const k=[P.map(c=>c.i),all.length>0,V.length].join("|");
  TMAP.lines(all.length?[...V.map(v=>({p:v.S.flatMap(g=>g.p),c:"v"})),{p:all,c:"u"},...S.map(g=>({p:g.p,c:"r"+(g.pay>g.km/2?" p":"")}))]:[{p:P,c:"alt"}]);
  $("#tleg").hidden=!S.length;
  if(TMAP.k!==k){TMAP.k=k;TMAP.moved=false;TMAP.fit(all.length?[...all,...V.flatMap(v=>v.S.flatMap(g=>g.p))].filter((_,i)=>i%6===0).concat(P):P)}else TMAP.draw(true);
}
function layTrip(M){ // étiquettes : départ, étapes, arrivée, autres routes, stations ou bornes, numéros de route, visites
  if(!VIEW||trip===null)return;
  const {o,d,P,S,W,V,E}=VIEW,Wd=M.el.clientWidth,Hd=M.el.clientHeight,used=[[0,Hd-46,210,Hd],[Wd-60,0,Wd,150]];
  const put=(x,y,w,h)=>{const b=[x-w/2,y-h/2,x+w/2,y+h/2];if(b[0]<2||b[2]>Wd-2||b[1]<2||b[3]>Hd-2||used.some(u=>b[0]<u[2]&&b[2]>u[0]&&b[1]<u[3]&&b[3]>u[1]))return false;used.push(b);return true};
  const pos=(x,y)=>`left:${x}px;top:${y}px`;let h="";
  P.forEach((c,i)=>{const k=i===0?"":i===P.length-1?" to":" mid",[x,y]=M.px(c),wn=c.n.length*8+34,ot=M.px(c===o?d:o),l=(ot[0]>x&&x>wn)||x+wn>Wd-(y<170?66:0)&&x>wn;used.push(l?[x-wn,y-14,x+12,y+14]:[x-12,y-14,x+wn,y+14]);h+=`<div class="from${k}${l?" l":""}" style="${pos(x,y)}"><span>${esc(c.n)}</span></div>`});
  if(V.length){const main=S.flatMap(g=>g.p).filter((_,i)=>i%8===0).map(p=>M.px(p)); // durée des autres routes, là où elles s'écartent le plus de la tienne
    for(const v of V){const q=v.S.flatMap(g=>g.p),t=fT(v.h,true),C=[.5,.4,.6,.3,.7,.2,.8].map(f=>M.px(q[Math.floor((q.length-1)*f)])).map(p=>({p,m:main.reduce((m,a)=>Math.min(m,Math.hypot(a[0]-p[0],a[1]-p[1])),1e9)})).filter(x=>x.m>22).sort((a,b)=>b.m-a.m);
      for(const {p:[x,y]} of C)if(put(x,y,t.length*7.6+22,30)){h+=`<button type="button" class="pin way2" data-rt="${v.id}" data-l="${v.leg}" style="${pos(x,y)}" aria-label="Prendre l'autre route, ${t}">${t}</button>`;break}}}
  const pin=(s,id,on,low)=>{const [x,y]=M.px({la:s[0],lo:s[1]}),p=s[5][fi()];if(!p||(!put(x,y-23,62,30)&&!on))return;h+=`<button type="button" class="pump${on?" on":""}${low?" low":""}" data-pl="${id}" style="${pos(x,y)}" aria-label="${esc(s[2])}, ${esc(s[3])}, ${fP(p)}" title="${esc(s[2])}, ${esc(s[3])}">${fP(p)}</button>`};
  if(M.z>=11&&TM==="car"&&NEAR)for(const x of NEAR.L){const [a,b]=M.px({la:x.p[1],lo:x.p[2]}),on=PARKS[NEAR.c.i]===x.j,t=x.e===null?"P":x.e===0?"P gratuit":"P "+fC(x.e);if(!put(a,b-23,t.length*8+18,30)&&!on)continue;h+=`<${x.e===null?"span":`button type="button" data-pk="${x.j}"`} class="pump park${on?" on":""}" style="${pos(a,b)}" title="${esc(x.p[0])}" aria-label="Parking ${esc(x.p[0])}, ${t.slice(2)}">${t}</${x.e===null?"span":"button"}>`}
  for(const q of [...W].sort((a,b)=>(b.id===PLEIN)-(a.id===PLEIN)))pin(q.s,q.id,PLEIN===q.id,q.id!=="aut");
  if(M.z>=9.6&&FUEL&&W.length){const b=M.bounds(),f=fi();inBox(b.s,b.w,b.n,b.e).filter(j=>FUEL.S[j][5][f]&&!W.some(q=>q.j===j)).sort((x,y)=>FUEL.S[x][5][f]-FUEL.S[y][5][f]).slice(0,60).forEach(j=>pin(FUEL.S[j],"s"+j,false,false))}
  const plug=(s,low)=>{const [x,y]=M.px({la:s[0],lo:s[1]});if(!put(x,y-23,64,30)&&!low)return;h+=`<span class="pump${low?" low":""}" style="${pos(x,y)}" title="${esc(s[2])}, ${esc(s[3])}">${s[4]} kW</span>`};
  for(const c of E)plug(c.s,true);
  if(M.z>=9.6&&isEV()&&PLUGS&&TM==="car"){const b=M.bounds();plugBox(b.s,b.w,b.n,b.e).filter(j=>!E.some(c=>c.j===j)).map(j=>PLUGS.S[j]).sort((x,y)=>y[4]-x[4]).slice(0,60).forEach(s=>plug(s,false))}
  const k=2**M.z*256/4e4*1.4; // pixels par kilomètre, environ
  for(const g of S.filter(g=>g.n&&g.km*k>60).sort((a,b)=>b.km-a.km).slice(0,9))for(const f of [.5,.35,.65]){const [x,y]=M.px(g.p[Math.floor((g.p.length-1)*f)]);if(put(x,y,g.n.length*8+16,22)){h+=shield(g.n).replace("<span",`<span style="${pos(x,y)}"`);break}}
  if(VIEW.bed){const [a,b]=M.px(VIEW.bed);put(a,b-23,26,30);h+=`<span class="pump lodge pick" style="${pos(a,b)}" title="Ton hébergement : ${esc(VIEW.bed.n)}">H</span>`}
  if(M.z>=12&&VIEW.heb)VIEW.heb.forEach((x,j)=>{if(VIEW.bed&&x.o===VIEW.bed.o)return;const [a,b]=M.px(x),on=HEB?.on===j;if(put(a,b-23,26,30)||on)h+=`<span class="pump lodge${on?" on":""}" style="${pos(a,b)}" title="${esc(x.n)}, ${HK[x.k]||"hébergement"}">H</span>`});
  if(M.z>=11)for(const x of VIEW.see||[]){const [a,b]=M.px(x);if(put(a,b,20,20))h+=`<a class="spot" target="_blank" rel="noopener" href="${esc(wiki(x.t))}" style="${pos(a,b)}" aria-label="${esc(x.t)}" title="${esc(x.t)}"></a>`}
  M.marks.innerHTML=h;
}
const say=t=>{const e=$("#said");if(e)e.textContent=t};
// --- agenda : un événement à l'heure du départ, avec un rappel 30 min avant ; aucun compte ni service tiers ---
let CAL1=null;const CALS={};
function calOf(a,b,dt,hd,h,url,ar){
  const s=new Date(dt+"T"+(hd||"09:00")),e=new Date(+s+Math.max(30,Math.round(h*60))*6e4),f=x=>iso(x).replace(/-/g,"")+"T"+String(x.getHours()).padStart(2,"0")+String(x.getMinutes()).padStart(2,"0")+"00";
  const t=`Trajet ${a.n} → ${b.n}`,x=`Environ ${fT(h,true)} de route${ar?", aller-retour":""}. Itinéraire, coûts et météo sur En route :\n${url}`;
  return {t,x,s:f(s),e:f(e),loc:a.n,file:`${a.n}-${b.n}`.replace(/[^\p{L}\d-]+/gu,"-"),
    g:"https://calendar.google.com/calendar/render?"+new URLSearchParams({action:"TEMPLATE",text:t,dates:f(s)+"/"+f(e),details:x,location:a.n,ctz:"Europe/Paris"})};
}
function icsFile(c){
  if(!c)return;const q=v=>String(v).replace(/[\\;,]/g,m=>"\\"+m).replace(/\n/g,"\\n");
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//En route//FR","CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",`UID:${c.s}-${c.file}@en-route`,"DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z",
    "DTSTART:"+c.s,"DTEND:"+c.e,"SUMMARY:"+q(c.t),"LOCATION:"+q(c.loc),"DESCRIPTION:"+q(c.x),"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+q("Départ bientôt : "+c.t),"TRIGGER:-PT30M","END:VALARM","END:VEVENT","END:VCALENDAR"];
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([L.join("\r\n")+"\r\n"],{type:"text/calendar;charset=utf-8"}));a.download=c.file+".ics";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);
}
function gpx(){ // tracé exact, pour un GPS ou une application qui lit les fichiers GPX
  const {o,d,P,S}=VIEW,t=`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="En route" xmlns="http://www.topografix.com/GPX/1/1">\n${P.map(c=>`<wpt lat="${c.la}" lon="${c.lo}"><name>${esc(c.n)}</name></wpt>`).join("\n")}\n<trk><name>${esc(o.n)} - ${esc(d.n)}</name><trkseg>\n${S.flatMap(g=>g.p).map(p=>`<trkpt lat="${p.la.toFixed(5)}" lon="${p.lo.toFixed(5)}"/>`).join("\n")}\n</trkseg></trk>\n</gpx>`;
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"application/gpx+xml"}));a.download=`${o.n}-${d.n}`.replace(/[^\p{L}\d-]+/gu,"-")+".gpx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);
}
async function act(k){
  const o=who(),d=CITIES[trip];
  if(k==="ics")return icsFile(CAL1);
  if(k==="nocal"){showPane("dep",true);say("Choisis d'abord le jour du départ, ici dans « Départ ».");return}
  if(k==="hab"){
    const i=favAt(o,d);if(i<0){st.fav.push({...favOf(),hab:true,dt:null})}else{st.fav[i].hab=!st.fav[i].hab;if(st.fav[i].hab)st.fav[i].dt=null}
    const on=st.fav[favAt(o,d)].hab;keepFav();renderTrip();favs();$("[data-do=hab]")?.focus({preventScroll:true});say(on?"Ajouté à tes trajets habituels : tu le relances d'un geste depuis tes trajets.":"Ce n'est plus un trajet habituel.");return}
  if(k==="gpx")return gpx();
  if(k==="pkmap"){if(NEAR&&TMAP){TMAP.moved=true;TMAP.fit([NEAR.c,...NEAR.L.map(x=>({la:x.p[1],lo:x.p[2]}))],false,15.5);$("#tmap").scrollIntoView({block:"center",behavior:"smooth"})}return}
  if(k==="stop")return finder({id:"stop",dataset:{}});
  if(k==="heb")return findBeds(d);
  if(k==="hebmore"){HEB.n+=20;renderTrip();$("#heb [data-do=hebmore]")?.focus({preventScroll:true});return}
  if(k==="pas"){T.pas.push({n:"",a:null,b:null,p:null,r:"ar"});changed();$("#pn"+(T.pas.length-1))?.focus({preventScroll:true});return}
  if(k==="fav"){
    saveTrip();$("[data-do=fav]")?.focus({preventScroll:true});return;
  }
  if(k==="unfav"){
    const i=favAt(o,d);if(i>=0){st.fav.splice(i,1);keepFav();renderTrip();favs();saveBar();say("Retiré de tes trajets prévus.")}return;
  }
  const url=location.href.split("#")[0]+tripUrl();
  try{if(navigator.share&&matchMedia("(pointer:coarse)").matches)await navigator.share({title:`${o.n} → ${d.n}`,url});else{await navigator.clipboard.writeText(url);say("Lien copié.")}}
  catch(e){if(e.name!=="AbortError")say("Copie impossible : recopie l'adresse de la page.")}
}
const take=(leg,id)=>{const L=legs(who(),CITIES[trip])[leg];if(!L)return;LEG=leg;pickRoute(...L,id);PLEIN="moy";sync();renderTrip();lead()};
function stepIn(i){ // ajoute un lieu comme étape
  if(!addStop(i,who(),CITIES[trip])){say(T.stops.length>=8?"8 étapes au maximum.":"Ce lieu est déjà sur ton parcours.");return}
  LEG=0;PANE="route";fillCities();changed(true);$(".path")?.scrollIntoView({block:"center",behavior:"smooth"});
}
const setPark=j=>{const c=NEAR?.c;if(!c)return;if(j===null||PARKS[c.i]===j)delete PARKS[c.i];else PARKS[c.i]=j;renderTrip()};
$("#res").addEventListener("click",e=>{
  if(e.target.closest("[data-in]")){e.preventDefault();$("#couts").scrollIntoView({behavior:"smooth"});return} // sans toucher à l'adresse du trajet
  const b=e.target.closest("button");if(!b)return;const D=b.dataset,S=T.stops,swap=(i,j)=>{[S[i],S[j]]=[S[j],S[i]];LEG=0;changed(true)};
  if(b.id==="back")closeTrip();
  else if(D.open)openTrip(+D.open);
  else if(D.go)openTrip(+D.go);
  else if(trip===null)return;
  else if(D.pane)showPane(D.pane,!b.closest(".ptabs"));
  else if(D.hf){HEB.f=D.hf;HEB.n=10;HEB.on=null;renderTrip();$(`[data-hf="${D.hf}"]`)?.focus({preventScroll:true})}
  else if(D.pickbed){const x=HEB?.L?.[+D.pickbed],d=CITIES[trip];if(!x)return;const was=bedOf(d)?.o===x.o;setBed(d,was?null:x);renderTrip();
    if(was){say("Hébergement retiré.");$(`[data-pickbed="${D.pickbed}"]`)?.focus({preventScroll:true})}else{say(`${x.n} : choisi. Indique son prix pour le budget.`);$("#hpb")?.focus({preventScroll:true});$("#heb .mybed")?.scrollIntoView({block:"nearest",behavior:"smooth"})}}
  else if(D.bed){const d=CITIES[trip],x=bedOf(d);if(!x)return;if(D.bed==="off"){setBed(d,null);renderTrip();say("Hébergement retiré.");$("#heb [data-do=heb]")?.focus({preventScroll:true})}
    else if(TMAP){TMAP.moved=true;TMAP.fit([x],false,16);if(matchMedia("(min-width:761px)").matches)$("#tmap")?.scrollIntoView({block:"nearest",behavior:"smooth"})}}
  else if(D.hm){const x=HEB?.L?.[+D.hm];if(x&&TMAP){HEB.on=+D.hm;VIEW.heb=HEB.L;TMAP.moved=true;TMAP.fit([x],false,16);$$("#heb li").forEach(l=>l.classList.toggle("on",l.contains(b)));if(matchMedia("(min-width:761px)").matches)$("#tmap")?.scrollIntoView({block:"nearest",behavior:"smooth"})}}
  else if(D.do)act(D.do);
  else if("retry" in D)fetchRoute();
  else if(D.add)stepIn(+D.add);
  else if(D.up)swap(+D.up,+D.up-1);
  else if(D.down)swap(+D.down,+D.down+1);
  else if(D.del){S.splice(+D.del,1);if(!S.length)T.back="same";LEG=0;changed(true)}
  else if(D.back){T.back=D.back;changed(true)}
  else if(D.rmp){T.pas.splice(+D.rmp,1);changed()}
  else if(D.leg){LEG=+D.leg;renderTrip();$(`[data-leg="${LEG}"]`)?.focus({preventScroll:true})}
  else if(D.rt)take(+D.l,D.rt);
  else if(D.go2){const [x,m]=D.go2.split("|");DD=x;st.hd=String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");save();sync();renderTrip();($(`#best [data-go2="${D.go2}"]`)||$("#hd"))?.focus({preventScroll:true})}
  else if(D.pkat){PKAT=+D.pkat;renderTrip();$(`[data-pkat="${PKAT}"]`)?.focus({preventScroll:true})}
  else if(D.pk){setPark(+D.pk)}
  else if(D.day){DD=D.day;sync();renderTrip();$(`[data-day="${DD}"]`)?.focus({preventScroll:true})}
  else if(D.m){TM=D.m;sync();renderTrip();lead()}
  else if(D.ar){AR=D.ar==="1";sync();renderTrip();lead();if(AR&&direct(2))fetchRoute()}
  else if(D.who){WHO=+D.who;PLEIN="moy";history.replaceState(null,"",tripUrl());render();fetchRoute()}
  else if(D.pl){PLEIN=PLEIN===D.pl?"moy":D.pl;renderTrip()}
});
$("#res").addEventListener("keydown",e=>{ // onglets de la fiche : flèches, début, fin
  const b=e.target.closest(".ptabs button");if(!b||!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();
  const L=$$("#trip .ptabs button"),i=L.indexOf(b),j=e.key==="Home"?0:e.key==="End"?L.length-1:(i+(e.key==="ArrowRight"?1:-1)+L.length)%L.length;showPane(L[j].dataset.pane,true);
});
$("#res").addEventListener("change",e=>{
  const t=e.target,D=t.dataset,back=()=>$("#"+t.id)?.focus({preventScroll:true});
  if(t.name==="rt"){take(LEG,t.value);$("#ways input:checked")?.focus({preventScroll:true})}
  if(D.st!==undefined){T.stops[+D.st].m=t.value==="n"?"n":+t.value;changed();$(`[data-st="${D.st}"]`)?.focus({preventScroll:true})}
  if(D.p!==undefined){const p=T.pas[+D.p],v=t.value.trim();p[D.f]=D.f==="p"?(v===""||!(+v>=0)?null:Math.min(300,+v)):D.f==="a"||D.f==="b"?(v===""?null:+v):v;changed();back()}
  if(t.name==="pl"){const v=t.value;PLEIN=v;renderTrip();$(`#trip input[name=pl][value="${v}"]`)?.focus({preventScroll:true})}
  if(t.name==="pk"){const v=t.value,c=NEAR?.c;if(c){if(v==="")delete PARKS[c.i];else PARKS[c.i]=+v;renderTrip();$(`#park input[value="${v}"]`)?.focus({preventScroll:true})}}
  if(t.id==="pkm"&&NEAR){PKM[NEAR.c.i]=+t.value;renderTrip();back()}
  if(t.id==="hd"&&t.value){st.hd=t.value;save();sync();renderTrip();back()}
  if(t.id==="dd"){DD=t.value||null;sync();renderTrip();back()}
  if(D.vig){st.vig=t.checked?[...st.vig,D.vig]:st.vig.filter(x=>x!==D.vig);save();renderTrip();lead();$(`[data-vig="${D.vig}"]`)?.focus({preventScroll:true})}
  if(t.id==="hpb"){const v=+t.value;if(v>=0&&v<1000){st.hp=v;save();sync();renderTrip();$("#hpb")?.focus({preventScroll:true})}return}
  if(["nt","hp","rp"].includes(t.id)){const v=+t.value;if(t.value!==""&&v>=0&&v<1000)st[t.id]=t.id==="nt"?Math.min(14,Math.round(v)):v;save();renderTrip();back()}
});
$("#favs").addEventListener("click",e=>{
  const D=e.target.closest("button")?.dataset;if(D?.ics!==undefined)return icsFile(CALS[+D.ics]);
  if(D?.now!==undefined){ // trajet habituel : on part aujourd'hui, dès que possible
    const f=st.fav[+D.now];setFn("trajet");st.dep=addPlace(f.a);$("#kept").textContent="";fillCities();openTrip(addPlace(f.b));
    const m=new Date().getHours()*60+new Date().getMinutes()+10,r=Math.ceil(m/5)*5;if(r<1440){DD=iso(TODAY);st.hd=String(Math.floor(r/60)).padStart(2,"0")+":"+String(r%60).padStart(2,"0")}else DD=addDays(iso(TODAY),1);save();render();return}
  if(D?.paid!==undefined||D?.unpaid!==undefined){const k=+(D.paid??D.unpaid),f=st.fav[k];if(!f)return;
    if(D.unpaid!==undefined)delete f.paid;else{const p={};for(const i of e.target.closest(".pf").querySelectorAll("[data-pk]"))p[i.dataset.pk]=i.value.trim()===""?(i.dataset.pk==="oth"?0:f.c?.[i.dataset.pk]||0):paidNum(i.value);p.at=Date.now();f.paid=p}
    keepFav();favs();const t=$("#favn");if(t)t.textContent=D.unpaid!==undefined?"Montant effacé : l'estimation reprend sa place.":`Enregistré : ${fC(paidSum(f.paid))} payés pour ${f.a.n} → ${f.b.n}.`;return}
  if(!D||(D.fav===undefined&&D.unfav===undefined))return;
  if(D.unfav){st.fav.splice(+D.unfav,1);keepFav();trip===null?favs():render();return}
  const f=st.fav[+D.fav],old=done(f);setFn("trajet");st.dep=addPlace(f.a);$("#kept").textContent="";fillCities();openTrip(addPlace(f.b),old?{from:{...f,id:undefined}}:{});if(old){showPane("dep");DIRTY=true;saveBar();$("#sbt").textContent="Trajet repris : choisis la date, puis enregistre-le"}
});

function totem(){
  const o=who(),v=around(o),ev=isEV();
  $("#totem").hidden=ev;$("#totem").innerHTML=FU.map(([k,n],i)=>`<button type="button" data-fu="${k}" aria-pressed="${st.fu===k}"${v&&!v.med[i]?" disabled":""}><span>${n}</span><b>${v&&v.med[i]?fP(v.med[i]):"–"}</b></button>`).join("");
  $("#totemt").textContent=ev?"Règle ta batterie et tes prix de recharge : les trajets, les arrêts et les coûts se recalculent.":!v?o.cc==="FR"?"Relevé des prix en cours…":`Pas de prix moyen publié ${PAYS[o.cc].en} : saisis ton prix au litre ci-dessous.`:v.cc?`Prix moyens ${PAYS[v.cc].en}, publiés par la Commission européenne le ${day(NATIONAL.date,{day:"numeric",month:"long"})}. Choisis ton carburant : tous les trajets se recalculent.`:`Prix médians autour ${deN(o.n)}, publiés par les stations et relevés ${agoTxt()}. Choisis ton carburant : tous les trajets se recalculent.`;
  $("#px").placeholder=(v&&v.med[fi()]||1.8).toFixed(3).replace(".",",");
  $$(".pg [data-v]").forEach(e=>e.hidden=!e.dataset.v.split(" ").includes(st.veh));
}
$("#totem").addEventListener("click",e=>{const b=e.target.closest("[data-fu]");if(!b)return;st.fu=b.dataset.fu;st.px=null;$("#px").value="";render();$(`#totem [data-fu="${st.fu}"]`).focus({preventScroll:true})});

function lead(){ // phrase d'accroche quand un trajet est ouvert
  if(trip===null)return;
  const d=CITIES[trip],o=who(),C=st.tab==="solo"&&o!==d?count():null,m=C&&(C.opt[TM]?TM:"car"),x=C&&C.opt[m];
  $("#lead").innerHTML=x?`${cap(deN(esc(o.n)))} ${aN(esc(d.n)).replace(/^(à l'|à |au |aux )/,"$1<b>")}</b>${T.stops.length?` par ${esc(et(T.stops.map(s=>CITIES[s.c].n)))}`:""} : ${fT(x.h,x.real)} ${IN[m]}, ${euro(x,m)} <span class="nw">${AR?"aller-retour":"aller simple"}</span> par personne.`:`<b>${esc(d.n)}</b>, au départ de ${esc(et(ORIG.map(c=>c.n)))}.`;
}
const et=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" et "+a[a.length-1];
const paintRange=r=>r.style.setProperty("--p",((r.value-r.min)/(r.max-r.min)*100).toFixed(1)+"%"); // partie remplie du curseur
document.addEventListener("input",e=>{if(e.target.type==="range")paintRange(e.target)});
function render(){$$("input[type=range]").forEach(paintRange);
  read();save();
  const solo=st.tab==="solo",plan=st.fn==="trajet";
  $$("#form [data-fn]").forEach(e=>e.hidden=!e.dataset.fn.split(" ").includes(st.fn));$("#form").dataset.f=st.fn;
  $$("#fns button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.f===st.fn));$("#tol").textContent=plan?"Arrivée":"Lieu déjà choisi ?";formDate();
  $("#mho").textContent=fT(st.mh);$("#buo").textContent=fE(st.bu);
  LIST=solo?computeSolo():computeGrp();
  ORIG=solo?[CITIES[st.dep]]:[...new Map(st.ppl.map(p=>[p.c,CITIES[p.c]])).values()];
  sel=null;all=false;
  const n=LIST.length,s=n>1?"s":"",r=LIST[0];
  $("#go").textContent=n?(n>1?`Voir les ${n} ${solo?"destinations":"lieux"}`:"Voir le résultat"):"Aucun résultat";
  $("#rh").textContent=!n?"Aucune destination possible":solo?`${n} destination${s} depuis ${CITIES[st.dep].n}`:`${n} point${s} de rencontre`;
  $("#lead").innerHTML=!n?"Rien ne colle à ces critères. Laisse un peu plus de temps de trajet ou de budget."
    :solo?`Depuis ${esc(CITIES[st.dep].n)}, commence par <b>${esc(r.d.n)}</b> : ${fT(r.b.h,r.b.real)} ${IN[r.b.m]}, ${euro(r.b,r.b.m)} <span class="nw">aller-retour</span> par personne.`
    :`${esc(et(st.ppl.map(p=>p.n||"?")))}, votre point de rencontre : <b>${esc(r.d.n)}</b>. Personne ne voyage plus de ${fT(r.mx,mxReal(r))}.`;
  if(plan){const f=coming()[0];$("#lead").innerHTML=f?`Prochain départ : <b>${esc(f.a.n)} → ${esc(f.b.n)}</b>, ${day(f.dt)} à ${clock(hm(f.hd))}.`:"Calcule ta route, son coût et la meilleure heure de départ, puis garde-la pour le jour J."}
  if(trip===null){cards();setHero(plan&&coming()[0]?CITIES[addPlace(coming()[0].b)]:r&&r.d)}
  $("#res").hidden=plan&&trip===null;$("#back").textContent=plan?"Fermer ce trajet":solo?"Retour aux destinations":"Retour aux points de rencontre";if(plan)$("#go").textContent="Voir l'itinéraire";
  const on=trip!==null;$("#list").hidden=on;$("#trip").hidden=!on;$("#back").hidden=!on;$("#src").hidden=on;$("#map").hidden=on;$("#tmap").hidden=!on;$("#tleg").hidden=true;$("#res").classList.toggle("intrip",on);
  totem();favs();sources();busyNote();
  if(on){
    setHero(CITIES[trip]);$("#go").textContent="Voir l'itinéraire";lead();
    renderTrip();
  }else drawMap();
}


$("#net").innerHTML=`<path d="${net().map(l=>"M"+l.map(c=>{const [x,y]=xy(c);return x.toFixed(1)+" "+y.toFixed(1)}).join("L")).join("")}"/>`;
$("#form").addEventListener("input",e=>{
  const t=e.target,city=t.id==="dep"||t.dataset.k==="c";
  if(t.value==="?"&&t.tagName==="SELECT"){t.value=t.id==="dep"?st.dep:t.id==="to"?trip??"":st.ppl[+t.dataset.i].c;finder(t);return}
  if(t.id==="to"){if(t.value==="")closeTrip();else openTrip(+t.value,{still:st.fn==="trajet"});return}
  if(t.id==="jd"){if(t.value&&t.value<iso(TODAY))return;DD=t.value||null}
  if(t.id==="jh"){if(!t.value)return;st.hd=t.value}
  if(t.id==="jr"){AR=t.value==="1";if(AR&&trip!==null&&direct(2))fetchRoute()}
  if(t.dataset.k){const p=st.ppl[+t.dataset.i];p[t.dataset.k]=t.dataset.k==="c"?+t.value:t.value}
  if(t.id==="mo")DD=null;
  if(t.name==="veh"){st.veh=t.value;ONKEY=null;fillCar();if(isEV())loadPlugs().then(()=>{if(trip!==null)render()}).catch(()=>{})}
  if(city)moved();else render();
  if(["jd","jh","jr","nb"].includes(t.id))sync();
});
function moved(){ // une ville de départ a changé
  PLEIN="moy";render();loadForecast().then(x=>x&&render()).catch(()=>{});
  if(trip!==null){history.replaceState(null,"",tripUrl());fetchRoute()}
}

// --- recherche d'un lieu ---
const dlg=$("#finder"),hint="Tape au moins 3 lettres : une commune, une adresse ou un lieu.";let FOR=null,FT=0,FA=null,FL=[];
function finder(t){FOR={id:t.id,i:t.dataset.i};$("#fq").value="";$("#fl").innerHTML="";FL=[];$("#fm").textContent=hint;dlg.showModal();$("#fq").focus()}
function chosen(p){
  const i=addPlace(p);dlg.close();
  if(FOR.id==="to"){openTrip(i,{still:st.fn==="trajet"});return}
  if(FOR.id==="stop"){stepIn(i);return}
  if(FOR.id==="dep")st.dep=i;else st.ppl[+FOR.i].c=i;
  fillCities();moved();
}
$("#fq").addEventListener("input",()=>{
  clearTimeout(FT);FA?.abort();FL=[];const q=$("#fq").value.trim();if(q.length<3){$("#fl").innerHTML="";$("#fm").textContent=hint;return}
  FT=setTimeout(async()=>{const c=FA=new AbortController();
    try{const L=await places(q,c.signal);FL=L;$("#fl").innerHTML=L.map((p,k)=>`<li><button type="button" data-k="${k}">${esc(p.lb)}</button></li>`).join("");$("#fm").textContent=L.length?"":"Aucun lieu trouvé."}
    catch(e){if(!c.signal.aborted)$("#fm").textContent="Recherche indisponible pour le moment."}},220);
});
$("#fq").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();if(FL[0])chosen(FL[0])}if(e.key==="ArrowDown"){e.preventDefault();$("#fl button")?.focus()}});
$("#fl").addEventListener("keydown",e=>{const L=$$("#fl button"),k=L.indexOf(document.activeElement);if(e.key==="ArrowDown"){e.preventDefault();L[k+1]?.focus()}if(e.key==="ArrowUp"){e.preventDefault();(L[k-1]||$("#fq")).focus()}});
$("#fl").addEventListener("click",e=>{const b=e.target.closest("[data-k]");if(b)chosen(FL[+b.dataset.k])});
$("#fg").addEventListener("click",async()=>{$("#fm").textContent="Localisation…";try{chosen(await whereAmI())}catch{$("#fm").textContent="Position indisponible. Autorise la localisation ou tape le nom de ta commune."}});
$("#fx").addEventListener("click",()=>dlg.close());


$(".par").addEventListener("input",render);
$("#ppl").addEventListener("click",e=>{const b=e.target.closest("[data-rm]");if(!b)return;st.ppl.splice(+b.dataset.rm,1);WHO=0;renderPpl();moved()});
$("#addp").addEventListener("click",()=>{st.ppl.push({n:"Ami·e "+(st.ppl.length+1),c:0});renderPpl();render()});
$("#fns").addEventListener("click",e=>{
  const f=e.target.closest("button")?.dataset.f;if(!f||f===st.fn)return;
  const same=st.fn==="idee"&&f==="trajet"&&trip!==null; // une destination trouvée devient un trajet à préparer
  if(same)DD=depDay();else{if(trip!==null)closeTrip({still:true});DD=null}
  setFn(f);WHO=0;$("#kept").textContent="";fillCities();moved();
});
const need=()=>{if(trip!==null)return false;$("#kept").textContent="Choisis d'abord ta destination.";$("#to").focus();return true};
$("#go").addEventListener("click",()=>{if(st.fn==="trajet"&&need())return;$("#res").scrollIntoView({behavior:"smooth"})});
$("#keep").addEventListener("click",()=>{
  if(need())return;const o=who(),d=CITIES[trip];if(o===d){$("#kept").textContent="Le départ et l'arrivée sont au même endroit.";return}
  const i=favAt(o,d);if(i<0)st.fav.push(favOf());else st.fav[i]=favOf();keepFav();render();
  $("#kept").textContent=`${i<0?"Enregistré":"Mis à jour"} : ${o.n} → ${d.n}${DD?`, ${day(DD)}`:", sans date pour l'instant"}.`;
});
$("#more").addEventListener("click",()=>{all=true;cards()});
$("#reset").addEventListener("click",()=>{ // repart des réglages d'origine ; on garde les trajets enregistrés, les lieux, le départ et l'usage choisi
  const keep={fav:st.fav,own:st.own,base:st.base,favAt:st.favAt,favUser:st.favUser,dep:st.dep,fn:st.fn,tab:st.tab};
  Object.assign(st,JSON.parse(JSON.stringify(DEF)),keep);save();history.replaceState(null,"",location.pathname+location.search);location.reload();
});
$("#cards").addEventListener("pointerover",e=>{const c=e.target.closest(".c");if(c)pick(+c.dataset.c)});
$("#cards").addEventListener("pointerleave",()=>pick(null));
$("#pins").addEventListener("pointerover",e=>{const p=e.target.closest("[data-c]");if(p)pick(+p.dataset.c)});
$("#pins").addEventListener("pointerleave",()=>pick(null));
$("#pins").addEventListener("focusin",e=>{const p=e.target.closest("[data-c]");if(p)pick(+p.dataset.c)});
$("#pins").addEventListener("click",e=>{
  const p=e.target.closest("[data-c]");if(!p)return;
  openTrip(+p.dataset.c);
});

// week-end choisi : prévenir si la route s'annonce chargée
function busyNote(){
  const e=$("#busyw"),d=st.wk!==null&&trip===null?WEEKENDS[st.wk]:null,a=d&&CAL&&busy(d[0]),b=d&&d[1]&&CAL&&busy(d[1]);e.hidden=!(a&&a.go>1||b&&b.bk>1);if(e.hidden)return;
  e.innerHTML=[a&&a.go>1?`<b>Départs du ${day(d[0])} : ${LV[a.go]}s.</b> ${esc(cap(a.why.join(", ")))}.`:"",b&&b.bk>1?`<b>Retours du ${day(d[1])} : ${LV[b.bk]}s.</b> ${esc(cap(b.why.join(", ")))}.`:""].filter(Boolean).join(" ")+" Pars tôt, ou regarde le train.";
}

// --- sources ---
function sources(){const M=DATA.meta;$("#src").textContent=`Sources : itinéraires IGN en France et OpenStreetMap à l'étranger ; ${FUEL?`carburants relevés ${agoTxt()}`:"carburants en cours de relevé"} ; horaires SNCF, Eurostar, Renfe et Trenitalia (${M.train||"indisponibles"}) ; météo : ${LIST.some(r=>r.w.F)?"prévisions Open-Meteo":"moyennes "+(M.climat||"approximatives")} ; péages : grilles officielles Vinci Autoroutes et APRR-AREA, estimation ailleurs. Prix du train et covoiturage : estimations.`}

// --- démarrage ---
fillCities();
if(FRESH&&st.fn==="idee"&&location.hash.includes("vers="))setFn("trajet"); // lien partagé : on arrive sur le trajet
const OUV=new URLSearchParams(location.search).get("ouvrir"); // raccourcis de l'icône et lancement de l'application installée
if(!location.hash&&OUV){if(["trajets","nouveau"].includes(OUV))setFn("trajet");else if(OUV==="idee"||OUV==="amis")setFn(OUV);
  const u=new URL(location.href);u.searchParams.delete("ouvrir");history.replaceState(null,"",u)}
if(!location.hash||!readUrl())render();
if(!location.hash&&OUV)requestAnimationFrame(()=>{
  if(OUV==="trajets"&&st.fav.length)$("#favs").scrollIntoView({block:"start"});
  else if(OUV==="trajets"||OUV==="nouveau"){$("#to").scrollIntoView({block:"center"});$("#to").focus({preventScroll:true})}});
if(session())whoIsIt().then(s=>{if(s){syncFavs();if(fromLogin?.ok){ACC.open=true;accUi();if(st.fn!=="trajet"&&trip===null){setFn("trajet");render()}}}else accUi()});else accUi();
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&session()?.u&&Date.now()-ACC.at>6e4)syncFavs()}); // trajets changés sur un autre appareil
addEventListener("popstate",readUrl);
new ResizeObserver(()=>{if(trip===null)drawMap()}).observe($("#map"));
const fuel=()=>loadFuel().then(()=>{ONKEY=null;render()}).catch(()=>{if(!isEV())$("#totemt").textContent="Prix des stations indisponibles : saisis ton prix au litre."});
loadCalendar().then(()=>{busyNote();if(trip!==null)renderTrip()}).catch(()=>{});
fuel();loadForecast().then(()=>render()).catch(()=>{});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&FUEL&&Date.now()-FUEL.at>30*6e4)fuel()}); // prix rafraîchis au retour sur l'application
// --- titre de l'onglet du navigateur, selon ce qui est à l'écran ---
function tabTitle(){
  const h=($("#rh")?.textContent||"").trim();let t;
  if(trip!==null&&h)t=h+(PANE!=="sum"&&PL[PANE]?" · "+PL[PANE]:"");
  else if(h&&!/^Destinations$/.test(h))t=st.fn==="amis"?"Entre amis · "+h:h;
  document.title=t?t+" · En route":"En route, compagnon de trajets et planificateur de voyages";
}
new MutationObserver(tabTitle).observe($("#rh"),{childList:true,characterData:true,subtree:true});tabTitle();
// --- les photos suivent un peu la souris (ordinateur seulement) ---
if(!CALM.matches&&matchMedia("(hover:hover) and (pointer:fine)").matches){
  let el=null,ev=null,q=0;
  const clear=e=>{if(e){e.style.removeProperty("--mx");e.style.removeProperty("--my");e.classList.remove("tilt")}};
  addEventListener("pointermove",e=>{ev=e;if(!q)q=requestAnimationFrame(()=>{q=0;const z=ev.target.closest?.(".c, .see3 a, #hero"),t=z?.classList.contains("c")?z.querySelector(".ph"):z; // la carte entière est cliquable : on incline sa photoif(t!==el){clear(el);el=t}
    if(!t)return;const r=t.getBoundingClientRect();t.classList.add("tilt");
    const k=v=>Math.max(-.5,Math.min(.5,v)).toFixed(3);t.style.setProperty("--mx",k((ev.clientX-r.left)/r.width-.5));t.style.setProperty("--my",k((ev.clientY-r.top)/r.height-.5))})},{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>{clear(el);el=null});
}
if(!CALM.matches&&"IntersectionObserver" in window){ // apparition douce des blocs plus bas dans la page, une seule fois
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("shown");io.unobserve(e.target)}}),{rootMargin:"0px 0px -6% 0px"});
  $$(".resh, #couts .wrap>div, #favs>h2, #favs>p, footer .wrap>*").forEach(el=>{if(el.getBoundingClientRect().top>innerHeight){el.classList.add("rv");el.style.setProperty("--d",[...el.parentNode.children].indexOf(el)%3*90+"ms");io.observe(el)}});
  let q=0;addEventListener("scroll",()=>{if(!q)q=requestAnimationFrame(()=>{q=0;$$(".rv:not(.shown)").forEach(el=>{if(el.getBoundingClientRect().top<innerHeight){el.classList.add("shown");io.unobserve(el)}})})},{passive:true}); // si on saute plus bas d'un coup
}
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
let ask=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();ask=e;$("#inst").hidden=false});
$("#inst").addEventListener("click",async()=>{await ask?.prompt();$("#inst").hidden=true});
addEventListener("appinstalled",()=>{$("#inst").hidden=true});

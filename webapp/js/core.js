// Données, réglages et calculs : aucune écriture dans la page ici.
import {stations,forecast,quickRoute,fullRoute,osmRoutes,holidays,chargers} from "./live.js";
import {loadTolls,tollParts} from "./tolls.js";
import {PAYS,NATIONAL,ccOf} from "./pays.js";

const get=(u)=>fetch(u).then(r=>r.ok?r.json():null).catch(()=>null);
export const [DATA,ROUTES]=await Promise.all([get("data/donnees.json").then(d=>d||{meta:{}}),get("data/routes.json").then(r=>r||{soc:[],tar:[],fix:{},r:{},net:[],defaut:.105})]);
export const PHOTOS=DATA.photos||{};

// --- villes ---
const Z={ // normales approximatives : Tmax °C, jours de pluie / mois
atl_n:[[10,10,12,14,17,19,21,21,19,16,12,10],[16,13,13,12,11,8,8,8,10,14,16,16]],
atl:[[10,11,14,16,20,23,25,25,23,19,13,10],[12,10,10,10,9,7,6,6,7,11,12,12]],
sw:[[10,12,15,17,21,24,27,27,24,19,14,11],[12,10,11,11,10,8,6,7,8,11,12,12]],
bas:[[13,13,16,17,20,22,24,25,24,21,16,13],[14,12,12,14,13,10,8,9,10,12,14,14]],
nord:[[7,8,11,14,18,21,23,23,20,15,10,7],[12,10,11,10,10,9,9,9,9,11,12,12]],
par:[[7,9,13,16,20,23,25,25,21,16,11,8],[10,9,10,9,10,8,8,7,8,10,10,10]],
cen:[[8,10,14,16,20,24,26,26,22,17,12,9],[11,9,10,10,10,8,7,6,8,10,11,11]],
est:[[4,7,12,16,20,24,26,26,21,15,9,5],[10,9,10,10,12,11,10,10,9,10,10,10]],
rho:[[6,9,13,17,21,25,28,27,23,17,11,7],[8,7,8,9,11,8,6,7,7,10,9,9]],
mon:[[5,7,12,15,20,23,26,25,21,16,9,6],[10,9,10,11,13,11,9,9,9,10,10,10]],
med:[[12,13,16,19,23,27,30,30,26,21,16,12],[6,5,5,6,5,3,2,3,4,6,6,6]],
mc:[[7,9,12,15,19,23,25,25,21,16,10,7],[10,9,10,11,12,10,8,8,9,10,10,10]]};
// nom, lat, lon, zone climatique, gare (g = grande vitesse, c = classique, n = pas de gare), axe, envies, destination ?
const RAW=[
["Paris",48.857,2.352,"par","g","*","ville patrimoine culture gastronomie"],
["Lyon",45.760,4.836,"rho","g","SE","ville gastronomie culture"],
["Marseille",43.296,5.370,"med","g","SE","mer ville culture"],
["Bordeaux",44.838,-0.579,"sw","g","SO","ville gastronomie vin"],
["Toulouse",43.605,1.444,"sw","g","SO","ville culture"],
["Nantes",47.218,-1.554,"atl","g","O","ville culture"],
["Rennes",48.111,-1.680,"atl_n","g","O","ville"],
["Lille",50.629,3.057,"nord","g","N","ville gastronomie"],
["Strasbourg",48.573,7.752,"est","g","E","ville patrimoine"],
["Montpellier",43.611,3.877,"med","g","SE","ville mer"],
["Nice",43.710,7.262,"med","g","SE","mer ville"],
["La Rochelle",46.160,-1.151,"atl","g","SO","mer patrimoine"],
["Saint-Malo",48.649,-2.026,"atl_n","g","O","mer patrimoine"],
["Biarritz",43.483,-1.559,"bas","g","SO","mer nature"],
["Arcachon",44.658,-1.168,"sw","c","SO","mer nature calme"],
["Annecy",45.899,6.129,"mon","g","SE","montagne nature"],
["Avignon",43.949,4.806,"med","g","SE","patrimoine culture"],
["Aix-en-Provence",43.529,5.447,"med","g","SE","ville patrimoine"],
["Dijon",47.322,5.041,"est","g","SE","gastronomie patrimoine vin"],
["Tours",47.394,0.685,"cen","g","SO","patrimoine vin"],
["Angers",47.478,-0.563,"cen","g","O","patrimoine calme"],
["Le Mans",48.007,0.199,"cen","g","O","patrimoine"],
["Orléans",47.903,1.909,"cen","c","","patrimoine calme"],
["Rouen",49.443,1.099,"nord","c","","patrimoine culture"],
["Caen",49.183,-0.371,"nord","c","","patrimoine culture"],
["Deauville",49.360,0.075,"nord","c","","mer"],
["Étretat",49.707,0.205,"nord","n","","mer nature"],
["Amiens",49.894,2.296,"nord","c","","patrimoine calme"],
["Reims",49.258,4.032,"est","g","E","vin patrimoine"],
["Metz",49.119,6.176,"est","g","E","ville culture"],
["Colmar",48.079,7.358,"est","g","E","patrimoine vin calme"],
["Grenoble",45.188,5.725,"mon","g","SE","montagne ville"],
["Chamonix",45.924,6.869,"mon","c","","montagne nature"],
["Clermont-Ferrand",45.778,3.087,"mc","c","","nature montagne"],
["Limoges",45.834,1.262,"mc","c","","calme"],
["Poitiers",46.580,0.340,"atl","g","SO","patrimoine calme"],
["Quimper",47.996,-4.102,"atl_n","c","","mer calme"],
["Brest",48.390,-4.486,"atl_n","g","O","mer"],
["Vannes",47.658,-2.760,"atl_n","g","O","mer patrimoine"],
["Les Sables-d'Olonne",46.497,-1.784,"atl","c","","mer"],
["Pornic",47.115,-2.103,"atl","c","","mer calme"],
["Île de Ré",46.203,-1.367,"atl","n","","mer calme nature"],
["Perpignan",42.699,2.895,"med","g","SE","mer"],
["Carcassonne",43.212,2.354,"sw","c","","patrimoine"],
["Albi",43.928,2.146,"sw","c","","patrimoine calme"],
["Sarlat",44.890,1.216,"sw","c","","patrimoine gastronomie nature"],
["Gorges du Verdon",43.846,6.221,"med","n","","nature montagne"],
["Pau",43.295,-0.370,"sw","g","SO","montagne"],
["Mont-Saint-Michel",48.636,-1.511,"atl_n","n","","patrimoine"],
["La Roche-sur-Yon",46.670,-1.426,"atl","c","","calme",0],
["Cholet",47.060,-0.879,"cen","c","","calme",0],
["Les Herbiers",46.871,-1.013,"atl","n","","calme",0]];

export const CITIES=RAW.map((r,i)=>({i,n:r[0],la:r[1],lo:r[2],z:r[3],r:r[4],ax:r[5],t:r[6].split(" "),dest:r[7]!==0,cc:"FR"}));
for(const v of DATA.voisines||[]) CITIES.push({i:CITIES.length,n:v.nom,la:v.lat,lo:v.lon,z:v.zone,r:v.gare,ax:"",t:v.envies.split(" "),dest:true,cc:v.pays}); // pays voisins (villes_voisines.json)
export const BASE=CITIES.length;
export const abroad=(a,b)=>a.cc!=="FR"||b.cc!=="FR"; // l'IGN s'arrête à la frontière : ces trajets passent par OpenStreetMap
export const TAGS=["mer","montagne","nature","ville","patrimoine","culture","gastronomie","vin","calme"];
export const MOIS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const PARIS=CITIES[0];
export const hav=(a,b)=>{const R=6371,r=Math.PI/180,dl=(b.la-a.la)*r,dg=(b.lo-a.lo)*r,x=Math.sin(dl/2)**2+Math.cos(a.la*r)*Math.cos(b.la*r)*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
const sameAxis=(a,b)=>a.ax&&b.ax&&(a.ax==="*"||b.ax==="*"||a.ax===b.ax);
// heures ajoutées pour les gares au bout de lignes classiques (TGV qui finit sur voie normale)
const PEN={"Nice":2.2,"Perpignan":1.4,"Toulouse":1.2,"Pau":1.3,"Annecy":1.3,"Brest":.8,"Biarritz":.7,"La Rochelle":.8,"Grenoble":.5,"Vannes":.4,"Montpellier":.3,"Saint-Malo":.3};
function rail1(a,b){ // trajet direct estimé, en heures
  const d=hav(a,b)*1.15, gg=a.r==="g"&&b.r==="g", ax=gg&&sameAxis(a,b);
  let v;
  if(ax) v=d<200?200:250; else if(d<150) v=80; else if(gg) v=120; else if(a.r==="g"||b.r==="g") v=110; else v=85;
  return d/v+.25+(PEN[a.n]||0)+(PEN[b.n]||0);
}
function railReal(a,b){ // minutes réelles -> heures ; undefined = pas de donnée, null = pas de train dans la plage
  const T=DATA.train; if(!T) return undefined;
  const m=(T[a.n]||{})[b.n]??(T[b.n]||{})[a.n];
  if(m!==undefined&&m!==null) return m/60;
  return (a.n in T&&b.n in T&&!abroad(a,b))?null:undefined; // les deux villes ont des horaires mais aucun trajet trouvé
}
const HUBS=["Paris","Lille","Bruxelles","Luxembourg","Strasbourg","Bâle","Genève","Turin","Barcelone","Biarritz"];
const viaHub=(a,b)=>{ // trains intérieurs des pays voisins inconnus : train réel jusqu'à une grande gare, puis estimation
  const leg=(x,y)=>Math.min(railReal(x,y)??9e9,rail1(x,y)*1.25);let m=leg(a,b);
  for(const n of HUBS){const x=CITIES.find(c=>c.n===n);if(x&&x!==a&&x!==b)m=Math.min(m,leg(a,x)+leg(x,b)+.35)}return m};
const foreign=c=>c.cc!=="FR"&&c.cc!=="MC"; // Monaco est desservi par la SNCF
const GAPS=["Berne","Trèves","Cologne"]; // villes où beaucoup de trains manquent dans les horaires ouverts
/** Temps réel, sauf entre deux villes étrangères ou vers GAPS quand il est sans commune mesure avec la distance. */
const railSure=(a,b)=>{const r=railReal(a,b);return r!=null&&(foreign(a)&&foreign(b)||GAPS.includes(a.n)||GAPS.includes(b.n))&&r>viaHub(a,b)*1.35+.4?undefined:r};
function railH(a,b){
  const r=railSure(a,b); if(r!==undefined) return r;
  if(abroad(a,b)) return viaHub(a,b);
  let h=rail1(a,b);
  if(a!==PARIS&&b!==PARIS){const p=rail1(a,PARIS)+rail1(PARIS,b)+.75; if(p<h) h=p}
  return h;
}
const nearestRail=c=>{ // gare grande vitesse à moins de 70 km, sinon la gare la plus proche
  let best=null,bd=1e9,bg=null,bgd=1e9;
  for(const o of CITIES){if(o.r==="n"||o===c)continue;const d=hav(c,o);if(d<bd){bd=d;best=o}if(o.r==="g"&&d<bgd){bgd=d;bg=o}}
  return bgd<=70?[bg,bgd]:[best,bd];
};
const carH=km=>km/(km>120?110:70)+.15;


/** Ajoute une commune ou une adresse choisie par l'utilisateur, et renvoie son rang. */
export function addPlace(p){
  const same=CITIES.find(c=>hav(c,p)<(c.i<BASE?4:.3)&&(c.n===p.n||c.lb===p.lb));
  if(same) return same.i;
  const near=CITIES.slice(0,BASE).reduce((a,c)=>hav(c,p)<hav(a,p)?c:a);
  const c={i:CITIES.length,n:p.n,lb:p.lb||p.n,la:p.la,lo:p.lo,z:near.z,cl:near.n,r:"n",ax:"",t:[],dest:false,own:true,cc:p.cc||ccOf(p)};
  CITIES.push(c);
  if(!st.own.some(o=>o.lb===c.lb)) st.own=[...st.own,{n:c.n,lb:c.lb,la:c.la,lo:c.lo,cc:c.cc}];
  return c.i;
}
export const label=c=>c.lb||c.n;

// --- réglages, gardés dans le navigateur ---
export const st={dep:5,mo:new Date().getMonth(),wk:0,mh:4,bu:150,nb:2,modes:["train","car","cov"],tags:[],wx:"mild",fu:"e10",px:null,pe:null,veh:"th",fc:6.5,fh:4.9,fp:5.8,er:50,bat:60,ec:18,pw:120,ph:.2,pp:.55,cr:.065,hd:"09:00",nt:1,hp:0,rp:0,beds:{},ou:["fr","etr"],vig:[],own:[],fav:[],tab:"solo",ppl:[{n:"Léa",c:5},{n:"Hugo",c:3},{n:"Inès",c:0}]};
export const DEF=JSON.parse(JSON.stringify(st)); // réglages de départ, pour « Réinitialiser »
try{Object.assign(st,JSON.parse(localStorage.getItem("voyage-inverse")||"null")||{})}catch{}
if(st.bv!==2){if(st.hp===90)st.hp=0;if(st.rp===35)st.rp=0;st.bv=2} // anciens montants proposés d'office : le budget part maintenant de 0
{ // les rangs enregistrés avant l'ajout de villes proposées sont recalculés à partir des lieux de l'utilisateur
  const old=st.base||RAW.length,own=st.own;st.own=[];const at=own.map(p=>addPlace(p)),fix=i=>i>=old?at[i-old]??5:CITIES[i]?i:5;st.dep=fix(st.dep);for(const p of st.ppl)p.c=fix(p.c);st.base=BASE}
export const save=()=>{try{localStorage.setItem("voyage-inverse",JSON.stringify(st))}catch{}};
export const params=()=>({pe:st.pe,cr:st.cr});

// --- véhicule : thermique, hybride, hybride rechargeable ou électrique ---
export const VEH=[["th","Essence ou diesel"],["hy","Hybride"],["ph","Hybride rechargeable"],["ev","Électrique"]];
export const CONSO={th:"fc",hy:"fh",ph:"fp"}; // réglage qui porte la consommation de chaque véhicule
export const isEV=()=>st.veh==="ev";
const PLEINE=.85; // part de la batterie utilisée entre le départ chargé à fond et la première recharge
/** Énergie d'un voyage entier (aller et retour compris dans `km`). La première charge se fait à la maison, le reste en route. */
export function energy(km,lp){
  if(st.veh==="ev"){const e=km*st.ec/100,h=Math.min(e,PLEINE*st.bat),p=e-h;return {cost:h*st.ph+p*st.pp,h,p,L:0}}
  const el=st.veh==="ph"?Math.min(km,st.er):0,h=el*st.ec/100,L=(km-el)*st[CONSO[st.veh]]/100*(SUR[st.fu]||1);
  return {cost:L*lp+h*st.ph,h,p:0,L};
}
export const chargeH=km=>isEV()?Math.max(0,km*st.ec/100-PLEINE*st.bat)/(Math.min(150,st.pw)*.65):0; // heures de recharge rapide sur un aller
export const co2Car=km=>{ // kg pour la voiture entière : l'essence au prorata des litres, l'électricité au facteur de l'ADEME
  if(isEV()) return km*CO2.ev;const el=st.veh==="ph"?Math.min(km,st.er):0;
  return el*CO2.ev+(km-el)*CO2.car*(st.veh==="th"?1:st[CONSO[st.veh]]/6.5)};

// --- dates : week-ends à venir et prévisions ---
export const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export const day=(s,o={weekday:"long",day:"numeric",month:"long"})=>new Date(s+"T12:00").toLocaleDateString("fr-FR",o);
const plus=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
export const TODAY=new Date(new Date().setHours(12,0,0,0)), LAST=iso(plus(TODAY,15));
export const WEEKENDS=[0,1,2].map(k=>{const w=TODAY.getDay(),sat=plus(TODAY,w===0?-1:6-w);return [plus(sat,7*k),plus(sat,7*k+1)].filter(d=>d>=TODAY).map(iso)}).filter(w=>w[w.length-1]<=LAST);
if(st.wk!==null&&!WEEKENDS[st.wk]) st.wk=0;
export const weekendMonth=k=>+WEEKENDS[k][0].slice(5,7)-1;
if(st.wk!==null) st.mo=weekendMonth(st.wk);
const FORE=new Map();
export async function loadForecast(list=CITIES){
  const L=list.filter(c=>!FORE.has(c.i)); if(!L.length) return false;
  (await forecast(L)).forEach((f,k)=>FORE.set(L[k].i,f)); return true;
}
export const dayForecast=(c,d)=>FORE.get(c.i)?.[d];
function weekendForecast(c){
  if(st.wk===null) return null;
  const D=WEEKENDS[st.wk].map(d=>dayForecast(c,d)).filter(Boolean); if(!D.length) return null;
  return {T:D.reduce((s,x)=>s+x[0],0)/D.length,p:D.reduce((s,x)=>s+(x[1]??0),0)/D.length,code:Math.max(...D.map(x=>x[2]))};
}
export const sky=c=>c===0?"grand soleil":c<3?"éclaircies":c===3?"couvert":c<50?"brouillard":c<60?"bruine":c<68||(c>79&&c<83)?"pluie":c<78||c===85||c===86?"neige":"orages";

// --- carburants ---
export const FU=[["gazole","Gazole"],["e10","SP95-E10"],["sp95","SP95"],["sp98","SP98"],["e85","E85"],["gplc","GPL"]];
export const FUN=k=>FU.find(f=>f[0]===k)[1], fi=()=>FU.findIndex(f=>f[0]===st.fu);
const SUR={e85:1.25,gplc:1.2}; // litres en plus par rapport au sans-plomb
export let FUEL=null; // {S: stations, at: date du relevé, live}
const STEP=.05;let GRID=null,AROUND=new Map();
const index=S=>{const g=new Map();S.forEach((s,i)=>{const k=Math.floor(s[0]/STEP)+"|"+Math.floor(s[1]/STEP);g.has(k)?g.get(k).push(i):g.set(k,[i])});return g};
const boxOf=(G,S,s,w,n,e)=>{const o=[];if(G)for(let y=Math.floor(s/STEP);y<=Math.floor(n/STEP);y++)for(let x=Math.floor(w/STEP);x<=Math.floor(e/STEP);x++)for(const i of G.get(y+"|"+x)||[]){const t=S[i];if(t[0]>=s&&t[0]<=n&&t[1]>=w&&t[1]<=e)o.push(i)}return o};
export async function loadFuel(){
  const f=await stations();GRID=index(f.S);AROUND.clear();
  FUEL=f;return f;
}
let FRMED={};
/** Prix médian de toutes les stations françaises hors autoroute, pour comparer avec les pays voisins ; 0 si inconnu. */
export function frPrice(){const f=fi(),k=FUEL?.at+"|"+f;if(!FUEL)return 0;if(!(k in FRMED)){const v=FUEL.S.filter(s=>!s[4]&&s[5][f]).map(s=>s[5][f]).sort((a,b)=>a-b);FRMED={[k]:v.length?median(v):0}}return FRMED[k]}
export const inBox=(s,w,n,e)=>FUEL?boxOf(GRID,FUEL.S,s,w,n,e):[];
const median=v=>{const m=v.length>>1;return v.length%2?v[m]:(v[m-1]+v[m])/2};
export function around(c){ // prix médian et station la moins chère à moins de 15 km (30 km si la zone est vide)
  if(c.cc!=="FR"){const p=NATIONAL.p[c.cc];return p?{med:[p[0],p[1],p[1],0,0,p[2]],bas:FU.map(()=>null),R:0,n:0,cc:c.cc}:null} // à l'étranger : moyenne du pays
  if(!FUEL) return null; if(AROUND.has(c.i)) return AROUND.get(c.i);
  const at=r=>inBox(c.la-r/111,c.lo-r/75,c.la+r/111,c.lo+r/75).map(i=>[i,hav(c,{la:FUEL.S[i][0],lo:FUEL.S[i][1]})]).filter(x=>x[1]<=r&&!FUEL.S[x[0]][4]);
  let R=15,L=at(R); if(L.length<3){R=30;L=at(R)}
  const med=[],bas=[];
  FU.forEach((_,f)=>{const v=L.filter(x=>FUEL.S[x[0]][5][f]).sort((x,y)=>FUEL.S[x[0]][5][f]-FUEL.S[y[0]][5][f]||x[1]-y[1]);med.push(v.length?median(v.map(x=>FUEL.S[x[0]][5][f])):0);bas.push(v[0]||null)});
  const o={med,bas,R,n:L.length};AROUND.set(c.i,o);return o;
}
/** Points d'une liste à moins de 2 km du tracé : [{j, s, k: km depuis le départ, d: distance, side: 1 du bon côté}]. */
function beside(S,list,box){
  const near=new Map();
  for(const g of S){const P=g.p;let len=0;const L=[0];for(let i=1;i<P.length;i++){len+=hav(P[i-1],P[i]);L.push(len)}const f=len?g.km/len:1;
    for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],kx=111.32*Math.cos(a.la*Math.PI/180),dx=(b.lo-a.lo)*kx,dy=(b.la-a.la)*110.54,n2=dx*dx+dy*dy;
      for(const j of box(Math.min(a.la,b.la)-.02,Math.min(a.lo,b.lo)-.03,Math.max(a.la,b.la)+.02,Math.max(a.lo,b.lo)+.03)){
        const s=list[j],px=(s[1]-a.lo)*kx,py=(s[0]-a.la)*110.54,t=n2?Math.max(0,Math.min(1,(px*dx+py*dy)/n2)):0,d=Math.hypot(px-t*dx,py-t*dy);
        if(d<=2&&(!near.has(j)||d<near.get(j).d)) near.set(j,{j,s,d,k:g.k0+(L[i-1]+t*Math.sqrt(n2))*f,side:d<.03?0:dx*py-dy*px<0?1:-1});
      }}}
  return [...near.values()].sort((x,y)=>x.k-y.k);
}
export const along=S=>FUEL?beside(S,FUEL.S,inBox).filter(o=>!o.s[4]||o.d<=.5):[]; // stations-service

// --- recharge d'une voiture électrique ---
export let PLUGS=null;let PGRID=null;
export async function loadPlugs(){if(!PLUGS){const f=await chargers();PGRID=index(f.bornes);PLUGS={S:f.bornes,date:f.date}}return PLUGS}
export const plugBox=(s,w,n,e)=>PLUGS?boxOf(PGRID,PLUGS.S,s,w,n,e):[];
const aire=s=>/\baires?\b/i.test(s[3]+" "+s[2]);
/** Arrêts de recharge d'un aller : départ à 100 %, jamais sous 10 %, arrivée avec au moins 15 %. */
export function chargeStops(S,km){
  const R=st.bat/st.ec*100,out=[],near=beside(S,PLUGS.S,plugBox).filter(o=>aire(o.s)&&o.d<.5?o.side>=0:true);let pos=0,soc=100;
  while(km-pos>(soc-15)/100*R&&out.length<12){
    const at=q=>pos+(soc-q)/100*R,val=o=>Math.min(o.s[4],st.pw)+Math.min(8,o.s[5])*3-o.d*25,pick=(a,b)=>near.filter(o=>o.k>=a&&o.k<=b).sort((x,y)=>val(y)-val(x))[0];
    const o=pick(at(35),at(12))||pick(Math.max(pos+15,at(60)),at(10));if(!o) return {out,fail:true,near};
    const a=soc-(o.k-pos)/R*100,b=Math.min(80,Math.max(a+10,(km-o.k)/R*100+15)),kwh=(b-a)/100*st.bat;
    out.push({...o,a,b,kwh,min:Math.ceil(kwh/(Math.min(o.s[4],st.pw)*.65)*60)+5});pos=o.k;soc=b;
  }
  return {out,end:soc-(km-pos)/R*100,near};
}
export function literPrice(o){ // prix saisi, sinon prix médian réel autour du lieu
  if(st.px!==null) return st.px;
  return around(o)?.med[fi()]||1.8;
}

// --- itinéraires : calculés à l'avance entre les villes proposées, en direct pour le reste ---
const LIVE=new Map(), FILES=new Map(), PICK=new Map(), VARS=new Map();
const key=(a,b)=>a.i+"|"+b.i;
export const road=(a,b)=>{const v=PICK.get(key(a,b));return v?wrap(v.x,false):mainRoad(a,b)}; // itinéraire choisi, sinon celui de l'IGN
export function mainRoad(a,b){ // itinéraire connu entre deux lieux, null sinon
  if(a===b) return null;
  let x=LIVE.get(key(a,b)),rev=false;
  if(!x&&LIVE.has(key(b,a))){x=LIVE.get(key(b,a));rev=true}
  if(!x){rev=a.i>b.i;x=ROUTES.r[rev?key(b,a):key(a,b)]}
  return x?wrap(x,rev):null;
}
const wrap=(x,rev)=>({x,rev,km:x[0]/1000,h:x[1]/3600,paid:x[2].reduce((s,p)=>s+p[1],0)/1000,soon:!!x[4]});
const summer=()=>+(st.mo>4&&st.mo<9);
/** Péages d'un itinéraire : [{ ok: prix officiel ou non, e: euros, km, n: gares, ouvrage ou société }]. */
export const tolls=(r,P)=>[...r.x[2].filter(([c])=>ROUTES.fix[c]).map(([c,m])=>{const f=ROUTES.fix[c],two=P.rt!==false&&f[2];return {ok:true,fix:true,two:!!two,e:two||f[summer()],km:m/1000,n:ROUTES.soc[c]}}), // 3e prix : la moitié d'un aller-retour
  ...(r.x[5]&&P.pe==null?(r.rev?r.x[5].slice().reverse():r.x[5]).map(([ok,c,m,n])=>({ok:!!ok,e:c/100,km:m/1000,n:ok&&r.rev?n.split(" > ").reverse().join(" > "):n})).sort((a,b)=>b.ok-a.ok)
    :r.x[2].filter(([c])=>!ROUTES.fix[c]).map(([c,m])=>({ok:false,e:m/1000*(P.pe??rate(ROUTES.soc[c])),km:m/1000,n:ROUTES.soc[c]})))];
const LOCAL="Autoroutes ",rate=n=>(n.startsWith(LOCAL)?Object.values(PAYS).find(p=>LOCAL+p.en===n)?.r:ROUTES.tar[ROUTES.soc.indexOf(n)])??ROUTES.defaut;
/** Pays traversés hors de France : { BE: [mètres, mètres d'autoroute] } ; ferry : traversée en bateau ou en navette. */
export const crossed=r=>r?.x[6]?.c||{};
export const ferry=r=>!!r?.x[6]?.f;
/** Vignettes d'autoroute à acheter pour ces routes : [{ cc, n, e: euros pour la voiture }]. */
export const vignettes=L=>Object.entries(PAYS).filter(([cc,p])=>p.vig&&!st.vig.includes(cc)&&L.some(r=>(crossed(r)[cc]?.[1]||0)>2000)).map(([cc,p])=>({cc,n:p.vig.n,e:p.vig.e,s:p.vig.s}));
export const vigE=L=>vignettes(L).reduce((s,v)=>s+v.e,0);
export const tollOf=(r,P)=>tolls(r,P).reduce((s,x)=>s+x.e,0);
export const works=r=>r.x[2].filter(([c])=>ROUTES.fix[c]).map(([c])=>ROUTES.soc[c]);
export function drive(a,b,P){ // un aller en voiture : km, heures et péage en euros pour la voiture entière
  const r=road(a,b),km=r?r.km:hav(a,b)*1.25,h=r?r.h:carH(km);
  return {r,km,h,toll:r?tollOf(r,P):km>60?km*.6*(P.pe??.1):0,real:!!r};
}
const dec=s=>{const o=[];let i=0,y=0,x=0;while(i<s.length){const d=[];for(let k=0;k<2;k++){let r=0,b=0,c;do{c=s.charCodeAt(i++)-63;r|=(c&31)<<b;b+=5}while(c>=32);d.push(r&1?~(r>>1):r>>1)}y+=d[0];x+=d[1];o.push({la:y/1e5,lo:x/1e5})}return o};
export const net=()=>ROUTES.net.map(s=>dec(s).map(p=>({la:p.la*100,lo:p.lo*100})));
export function steps(r){ // routes empruntées, dans le sens du voyage ; vide tant que le détail n'est pas chargé
  if(!r||!r.x[3]) return [];
  let s=r.x[3].map(g=>({n:g[0],nom:g[1],km:g[2]/1000,h:g[3]/3600,pay:g[4]/1000,p:typeof g[5]==="string"?dec(g[5]):g[5]}));
  if(r.rev) s=s.reverse().map(g=>({...g,p:g.p.slice().reverse()}));
  let k=0,t=0;for(const g of s){g.k0=k;g.t0=t;k+=g.km;t+=g.h}
  return s;
}
const work=(num,soc)=>soc==="Charente-Maritime"&&num==="D735"?"le pont de l'île de Ré":soc==="CCI du Havre"?num==="N182"?"le pont de Tancarville":"le pont de Normandie":soc==="CEVM"?"le viaduc de Millau":soc==="COFIROUTE"&&num.startsWith("A86")?"le tunnel Duplex A86":soc;
const socId=n=>{let i=ROUTES.soc.indexOf(n);if(i<0){i=ROUTES.soc.push(n)-1;ROUTES.tar[i]=ROUTES.defaut}return i};
/** Découpe un tronçon là où la route ou le péage change. `at(p, route)` renvoie { n: numéro, pay: société ou null }. */
function cutParts(pts,m,sec,nom,at){
  const L=[0],out=[];for(let k=1;k<pts.length;k++)L.push(L[k-1]+hav(pts[k-1],pts[k]));const tot=L[L.length-1]||1;
  let a=0,cur=at(pts[0],""),seen=0;
  const cut=k=>{if(k<=a)return;const q=(L[k]-L[a])/tot,t=cur.n?"":nom;out.push({q:cur.n||t,n:cur.n,nom:t,m:m*q,s:sec*q,pay:cur.pay,cc:cur.cc,p:thin(pts.slice(a,k+1))});a=k};
  for(let k=1;k<pts.length;k++)if(L[k]-seen>1.2){seen=L[k];const w=at(pts[k],cur.n);if(w.n!==cur.n||w.pay!==cur.pay||w.cc!==cur.cc){cut(k);cur=w}}
  cut(pts.length-1);return out;
}
function shape(r,full){ // réponse de l'IGN -> liste de tronçons
  let last="";
  return gather(r.distance,r.duration,r.portions.flatMap(p=>p.steps).flatMap(s=>{
    const a=s.attributes||{},pts=s.geometry.coordinates.map(([lo,la])=>({la,lo}));
    if(full){const num=a.cpx_numero||"",nom=(a.cpx_toponyme_route_nommee||"").split("/")[0];return [{q:num,n:num,nom,m:s.distance,s:s.duration,pay:a.acces_vehicule_leger==="A péage"?work(num,a.cpx_gestionnaire||""):null,p:pts}]}
    // réponse rapide : ni numéro ni péage, on les retrouve dans la table des tronçons connus
    const m=(a.name||"").match(REF),num=m?m[1]+m[2]:"",nom=num?"":(a.name||"").split("/")[0].replace(/^l'(?=\p{Lu})/u,"L'"),v=s.distance/Math.max(1,s.duration),fast=v>22||v>12&&/^Autoroute/i.test(a.name||"");
    if(pts.length<2)return [];
    const C=cutParts(pts,s.distance,s.duration,nom,(p,l)=>{const n=num||(fast?motorway(p,l||last):""),c=n?payee(n,p):-1;return {n,pay:c===undefined||c===-1?null:ROUTES.soc[c]}});
    last=C[C.length-1]?.n||last;return C;
  }),!full);
}
function gather(dist,time,parts,loose){ // tronçons -> même format que les trajets calculés à l'avance (voir allege() dans build_webapp.py)
  const G=[],pay={};
  for(const s of parts){
    if(s.pay!==null)pay[s.pay]=(pay[s.pay]||0)+s.m;
    const g=G[G.length-1],paid=s.pay!==null?s.m:0;
    if(g&&g.q===s.q){g.m+=s.m;g.s+=s.s;g.pay+=paid;g.p.push(...s.p.slice(1));g.N[s.nom]=(g.N[s.nom]||0)+s.m}
    else G.push({q:s.q,n:s.n,N:{[s.nom]:s.m},m:s.m,s:s.s,pay:paid,p:s.p.slice()});
  }
  const fuse=(a,b)=>{a.m+=b.m;a.s+=b.s;a.pay+=b.pay;a.p=a.p.concat(b.p.slice(1))};
  const town=L=>{let n=0;while(n<L.length&&!(L[n].q&&L[n].m>2500))n++;return n};
  let i=town(G),j=town([...G].reverse());if(i+j>=G.length)i=j=0;
  const B=[];
  G.forEach((g,k)=>{g.nom=Object.entries(g.N).sort((a,b)=>b[1]-a[1])[0][0];
    const v=k<i?1:k>=G.length-j?2:0,l=B[B.length-1];
    if(v){g.q=g.n=g.nom="";if(l&&l.v===v)fuse(l,g);else B.push({...g,v})}
    else if(l&&!l.v&&(g.m<Math.max(2500,dist*.012)||l.q===g.q))fuse(l,g);else B.push(g)});
  const out=[];for(const g of B){const l=out[out.length-1];if(l&&l.q===g.q&&g.q)fuse(l,g);else out.push(g)}
  return [dist,time,Object.entries(pay).map(([n,m])=>[socId(n),m]),out.map(g=>[g.n,g.nom,g.m,g.s,g.pay,g.p]),0,tollParts(parts.map(s=>({...s,pay:ROUTES.fix[ROUTES.soc.indexOf(s.pay)]?null:s.pay})),rate,loose)];
}
/** Charge le détail d'un trajet. `step` est appelé à chaque progrès ; les péages peuvent arriver après le tracé. */
export async function loadRoute(a,b,step,signal){
  let r=road(a,b);
  if(abroad(a,b)){
    if(r&&r.x[3])return step("ok");
    const [T]=await Promise.all([osmRoutes(a,b,{alternates:2},signal),loadTolls()]);
    LIVE.set(key(a,b),fromOsm(T[0],PACE,true));return step("ok");
  }
  if(r&&!r.x[3]){
    const [i,j]=a.i<b.i?[a.i,b.i]:[b.i,a.i];
    if(!FILES.has(i)) FILES.set(i,get(`data/routes/${i}.json`));
    const f=await FILES.get(i); if(!f) FILES.delete(i);
    if(f&&f[j]) r.x[3]=f[j];
  }
  if(r&&r.x[3]&&!r.soon) return step("ok");
  const [q]=await Promise.all([quickRoute(a,b,signal),loadTolls()]),x=shape(q,false);x[4]=true;LIVE.set(key(a,b),x);step("soon");
  const f=await fullRoute(a,b,q,signal);
  if(f) LIVE.set(key(a,b),shape(f,true));
  step(f?"ok":"partial");
}

// --- variantes : d'autres routes pour le même trajet ---
const PG=new Map(), WHERE=new Map(); // WHERE : case -> autoroutes qui y passent ; PG : { route: Map(case -> société, -1 si gratuit) }, préparé par build_webapp.py
for(const [n,q] of Object.entries(ROUTES.pg||{})){const m=new Map();for(const [k,l] of Object.entries(q)){let c=0;for(const d of l){c+=d;m.set(c,+k);if(n[0]==="A")WHERE.has(c)?WHERE.get(c).add(n):WHERE.set(c,new Set([n]))}}PG.set(n,m)}
function payee(n,p){ // société à payer ici, -1 si la route est gratuite, undefined si on ne sait pas
  const m=PG.get(n);if(!m)return undefined;const y=p.la/.02,x=p.lo/.02;let best,d0=9;
  for(let i=-2;i<3;i++)for(let j=-2;j<3;j++){const a=Math.round(y)+i,b=Math.round(x)+j,v=m.get(a*1000+b+300);if(v===undefined)continue;const d=(a-y)**2+((b-x)*.7)**2;if(d<d0){d0=d;best=v}}
  return best;
}
const motorway=(p,last)=>{ // numéro de l'autoroute connue à cet endroit ; on garde la même tant que c'est possible
  const y=Math.round(p.la/.02),x=Math.round(p.lo/.02);let first="";
  for(const [i,j] of [[0,0],[0,1],[1,0],[0,-1],[-1,0]]){const s=WHERE.get((y+i)*1000+x+j+300);if(!s)continue;if(s.has(last))return last;first=first||[...s][0]}
  return first};
const dec6=s=>{const o=[];let i=0,y=0,x=0;while(i<s.length){for(const k of [0,1]){let r=0,b=0,c;do{c=s.charCodeAt(i++)-63;r|=(c&31)<<b;b+=5}while(c>=32);const v=r&1?~(r>>1):r>>1;if(k)x+=v;else y+=v}o.push({la:y/1e6,lo:x/1e6})}return o};
const REF=/^([ANDM]) ?(\d+[A-Za-z]*)/;
const PACE=.93; // les durées de Valhalla sont un peu plus longues que celles de l'IGN
const SIGN=/^([A-Z]{1,3})[- ]?(\d+[A-Za-z]?)$/,sign=(L,cc)=>{const R=L.map(n=>n.match(SIGN)).filter(Boolean),eu=R.find(m=>m[1]==="E"),nat=R.filter(m=>m[1]!=="E"&&m[1]!=="CR").sort((x,y)=>(x[1][0]==="A"?0:1)-(y[1][0]==="A"?0:1))[0],m=cc==="BE"?eu||nat:nat||eu;return m?m[1]==="E"?"E"+(+m[2]||m[2]):(cc==="ES"&&m[1].length>1?m[1]+"-":m[1])+m[2]:""}; // numéro affiché sur les panneaux du pays
const byBorder=p=>p.la<42.75&&p.lo>2.6?"A9":p.la<44&&p.lo>7.2?"A8":p.la<43.55&&p.lo<-1.45?"A63":p.la>45&&p.la<45.35&&p.lo>6.3?"A43":""; // bouts d'autoroute entre la dernière grande ville et la frontière
const FREE_ES=/^(AP-7|AP-2|E15|E90)$/; // gratuites depuis 2021, mais confondues avec l'A9 par le moteur
const TUNNELS=[["le tunnel du Mont-Blanc",45.862,6.909],["le tunnel du Fréjus",45.113,6.69]]; // à cheval sur la frontière, prix fixe
// sociétés des autoroutes payantes proches des frontières, absentes des trajets préparés
const EDGE={A1:"SANEF",A2:"SANEF",A4:"SANEF",A26:"SANEF",A16:"SANEF",A29:"SANEF",A8:"ESCOTA",A9:"ASF",A63:"ASF",A36:"APRR",A40:"ATMB",A41:"AREA",A43:"SFTRF"};
export function fromOsm(t,f,out){ // trajet OpenStreetMap -> même format que l'IGN ; f : facteur de durée pour comparer avec l'IGN ; out : le trajet sort de France
  const parts=[];let here=null;
  for(const l of t.legs){const P=dec6(l.p);
    for(const [names,km,s,toll,i,j] of l.m){
      const pts=P.slice(i,j+1);if(pts.length<2)continue;
      const refs=names.map(n=>n.match(REF)).filter(Boolean).map(m=>m[1]+m[2]).sort(),euro=/^E ?\d/.test(names[0]||"")||!refs.length&&km>8;
      // une route européenne (E 602) couvre plusieurs routes françaises : on retrouve laquelle, point par point
      const at=(p,last)=>{
        here=out?ccOf(p,here):"FR";const tun=out&&toll&&TUNNELS.find(x=>hav(p,{la:x[1],lo:x[2]})<7.5);
        if(here!=="FR"){const n=sign(names,here);return {n,cc:here,pay:tun?tun[0]:toll&&PAYS[here].r&&!(here==="ES"&&FREE_ES.test(n))?LOCAL+PAYS[here].en:null}}
        const w=atFr(p,last);w.cc=here;if(out&&euro&&!w.n){w.n=byBorder(p);if(w.n&&toll)w.pay="";else if(!w.n)w.n=(names.find(n=>/^E ?\d/.test(n))||"").replace(" ","").replace(/^E0/,"E")}if(tun)w.pay=tun[0];else if(w.pay===""&&out)w.pay=EDGE[w.n]||"";return w};
      const atFr=(p,last)=>{const n=euro?motorway(p,last)||refs[0]||"":refs[0]||"",c=toll?payee(n,p):-1;return {n,pay:c===-1||(c===undefined&&/^[NDM]/.test(n))?null:c===undefined?"":ROUTES.soc[c]}};
      parts.push(...cutParts(pts,km*1000,s*f,/^E ?\d/.test(names[0]||"")?"":names[0]||"",at));
    }}
  const x=gather(t.km*1000,t.s*f,parts,true);
  if(out){const c={};for(const g of parts)if(g.cc!=="FR"){const q=c[g.cc]||=[0,0];q[0]+=g.m;if(/^A\d|^S\d/.test(g.n))q[1]+=g.m}x[6]={c,...(t.f?{f:1}:{})}}
  return x;
}
const thin=P=>{const o=[P[0]];for(let i=1;i<P.length-1;i++)if(hav(o[o.length-1],P[i])>.05)o.push(P[i]);o.push(P[P.length-1]);return o};
const cellsOf=S=>{const c=new Set();for(const g of S)for(let i=1;i<g.p.length;i++){const a=g.p[i-1],b=g.p[i],n=Math.max(1,Math.ceil(hav(a,b)/.6));for(let k=0;k<n;k++)c.add(Math.round((a.la+(b.la-a.la)*k/n)/.01)*10000+Math.round((a.lo+(b.lo-a.lo)*k/n)/.014))}return c};
const shared=(A,B)=>{let n=0;for(const c of A){let h=false;for(const y of [0,-10000,10000])for(const x of [0,-1,1])if(B.has(c+y+x))h=true;n+=h}return n/A.size}; // part de A commune avec B
export const variants=(a,b)=>VARS.get(key(a,b))||[];
export const picked=(a,b)=>PICK.get(key(a,b))?.id||"ign";
export function pickRoute(a,b,id){const v=variants(a,b).find(v=>v.id===id);if(v&&id!=="ign")PICK.set(key(a,b),v);else PICK.delete(key(a,b))}
export const forgetPicks=()=>PICK.clear();
export const roadOf=(a,b,v)=>v.id==="ign"?mainRoad(a,b):wrap(v.x,false);
export const stepsOf=v=>v.S||(v.S=steps({x:v.x,rev:false}));
// carrefours autoroutiers par où passer pour trouver une autre route, en plus des villes proposées
const NODES=[["Troyes",48.297,4.074],["Langres",47.862,5.333],["Bourges",47.081,2.398],["Auxerre",47.798,3.573],["Nevers",46.99,3.159],["Niort",46.323,-.464],["Saintes",45.746,-.633],["Angoulême",45.648,.156],["Brive",45.159,1.533],["Montauban",44.017,1.355],["Valence",44.933,4.892],["Saint-Étienne",45.439,4.387],["Narbonne",43.184,3.003],["Nancy",48.692,6.184],["Mulhouse",47.75,7.339],["Besançon",47.237,6.024],["Alençon",48.432,.091],["Laval",48.07,-.77],["Chartres",48.443,1.489],["Évreux",49.027,1.151],["Arras",50.291,2.777],["Saint-Quentin",49.846,3.287],["Millau",44.1,3.078],["Mont-de-Marsan",43.894,-.5]].map(([n,la,lo])=>({n,la,lo}));
/** Cherche d'autres routes. `step` est appelé à chaque nouvelle variante. */
export async function loadVariants(a,b,step,signal){
  const k=key(a,b);if(VARS.get(k)?.done)return;
  const r0=mainRoad(a,b);if(!r0||!r0.x[3])return;
  const L=[{id:"ign",x:r0.x,S:steps(r0)}],seen=[cellsOf(steps(r0))];VARS.set(k,L);
  let f=.93,n=0;
  const add=(t,kind)=>{
    const h=t.s*f/3600,easy=kind==="free"||kind==="small";
    if(h>r0.h*(easy?1.9:1.2)+.25||t.km>r0.km*(easy?1.6:1.35)+10)return;
    const x=fromOsm(t,f,abroad(a,b)),v={id:"v"+(++n),kind,x},c=cellsOf(stepsOf(v));
    if(seen.some(s=>shared(c,s)>(easy?.85:.78)))return;
    if(kind==="free"&&x[2].reduce((s,p)=>s+p[1],0)>r0.paid*300)return;
    seen.push(c);L.push(v);step();
  };
  const ask=(o,kind)=>osmRoutes(a,b,o,signal).then(T=>T.forEach(t=>add(t,kind))).catch(e=>{if(e.name==="AbortError")throw e;L.miss=true});
  try{
    const [T]=await Promise.all([osmRoutes(a,b,{alternates:2},signal),loadTolls()]);
    if(abroad(a,b))f=PACE;else if(Math.abs(T[0].km/r0.km-1)<.05)f=Math.max(.75,Math.min(1.15,r0.x[1]/T[0].s)); // même route des deux côtés : on aligne les durées
    T.forEach(t=>add(t,"alt"));
  }catch(e){if(e.name==="AbortError")throw e;L.miss=true;return step()}
  if(r0.paid>5)await ask({tolls:false},"free");
  const D=hav(a,b),side=c=>Math.sign((b.lo-a.lo)*(c.la-a.la)-(b.la-a.la)*(c.lo-a.lo)); // une ville de passage de chaque côté de la route
  if(D>90){const C=[...CITIES.slice(0,BASE),...NODES].map(c=>({c,d:hav(a,c)+hav(c,b),q:hav(a,c)})).filter(x=>x.d<D*1.12&&x.q>D*.18&&x.q<D*.85&&!near1(x.c,r0)).sort((x,y)=>x.d-y.d);
    const T=[1,-1].map(s=>C.filter(x=>side(x.c)===s));for(let i=0;i<2;i++)for(const t of T)if(t[i]&&L.length<4+i-1)await ask({via:t[i].c},"alt")}
  if(r0.km<350&&L.length<5)await ask({highways:false},"small");
  L.done=!L.miss;step();
}
const near1=(c,r)=>steps(r).some(g=>g.p.some((p,i)=>i%2===0&&hav(p,c)<18));

// --- jours chargés : estimation maison d'après les vacances scolaires, les jours fériés et le jour de la semaine ---
export let CAL=null;
export async function loadCalendar(){const a=new Date(TODAY);a.setDate(a.getDate()-25);const b=new Date(TODAY);b.setDate(b.getDate()+340);CAL=await holidays(iso(a),iso(b));return CAL}
export const LV=["fluide","un peu chargé","chargé","très chargé"];
const shift=(d,n)=>{const x=new Date(d+"T12:00");x.setDate(x.getDate()+n);return iso(x)};
export function busy(d){ // { go: niveau des départs, bk: niveau des retours, why: [raisons], wd: jour }
  if(!CAL) return null;const wd=new Date(d+"T12:00").getDay(),why=[];let go=0,bk=0;
  const up=(g,b,t)=>{if(g>go||b>bk)why.unshift(t);else if(g||b)why.push(t);go=Math.max(go,g);bk=Math.max(bk,b)};
  if(wd===5)up(1,0,"vendredi, départs en week-end");if(wd===0)up(0,1,"dimanche, retours de week-end");
  const zones=L=>L.length===3?"toutes les zones":`zone${L.length>1?"s":""} ${L.map(v=>v.z).sort().join(" et ")}`;
  for(const n of new Set(CAL.V.map(v=>v.n))){
    const V=CAL.V.filter(v=>v.n===n),ete=/Été/.test(n),lb=n.replace("Vacances d","vacances d");
    const deb=V.filter(v=>[-1,0,1].some(q=>shift(v.a,q)===d)&&(wd===5||wd===6||shift(v.a,0)===d)),fin=V.filter(v=>(wd===6||wd===0)&&[1,2].some(q=>shift(v.b,-q)===d));
    if(deb.length)up(deb.length>1?3:2,0,`début des ${lb} (${zones(deb)})`);
    if(fin.length)up(0,fin.length>1?3:2,`fin des ${lb} (${zones(fin)})`);
    const mid=V.filter(v=>d>v.a&&d<v.b);
    if(mid.length&&wd===6&&!deb.length){const m=d.slice(5);if(ete)up(m>="07-25"&&m<="08-08"?3:2,m>="07-25"?(m<="08-08"?3:2):1,m>="07-25"&&m<="08-08"?"chassé-croisé de l'été":"samedi de grandes vacances");else up(1,1,`samedi de ${lb} (${zones(mid)})`)}
    if(mid.length&&ete&&wd===5)up(2,1,"vendredi de grandes vacances");
  }
  for(const [f,n] of Object.entries(CAL.F)){ // ponts et week-ends prolongés
    const w=new Date(f+"T12:00").getDay(),lb=n==="Jour de Noël"?"Noël":n,first={1:shift(f,-3),2:shift(f,-4),4:shift(f,-1),5:shift(f,-1)}[w],last={1:f,2:f,4:shift(f,3),5:shift(f,2)}[w];
    if(!first)continue;if(d===first)up(2,0,`départs du week-end prolongé (${lb})`);if(d===shift(first,1)&&w!==3)up(1,0,`week-end prolongé (${lb})`);if(d===last)up(0,2,`retours du week-end prolongé (${lb})`);
  }
  return {go,bk,why:[...new Set(why)],wd,off:!!CAL.F[d]};
}
export const rush=(wd,go)=>wd===5?[15,20]:wd===6?(go?[8,15]:[10,18]):wd===0?[15,20]:[16,19]; // heures les plus denses, ordre de grandeur

// --- comparaison des transports et classement ---
export const CO2={car:.177,ev:.0193,TGV:.0023,TER:.0229}; // kg CO2e par km, à l'usage (ADEME, Impact CO2) : par voiture, puis par passager
export function options(o,d,P){ // tous les modes, aller : h ; coût A/R par personne
  const res={};
  const D=drive(o,d,P),km=D.km;
  // voiture
  const A=(x,y,D)=>energy(D.km*2,literPrice(x)).cost+2*D.toll+vigE([D.r]);
  res.car={h:D.h+chargeH(km),cost:A(o,d,D)/P.nb,km,real:D.real};
  // covoiturage
  if(km>=60) res.cov={h:D.h*1.1+.25,cost:2*Math.max(5,km*P.cr),km};
  // train (+ trajet en voiture jusqu'à la gare si besoin)
  let oR=o,dR=d,acc=0,accC=0,via=[];
  if(o.r==="n"){const [s,dd]=nearestRail(o);oR=s;const D=drive(o,s,P);acc+=D.h;accC+=A(o,s,D)/P.nb;via.push("voiture jusqu'à "+s.n)}
  if(d.r==="n"){const [s,dd]=nearestRail(d);dR=s;const D=drive(s,d,P);acc+=D.h;accC+=A(s,d,D)/P.nb;via.push("voiture depuis "+s.n)}
  const rh=oR!==dR?railH(oR,dR):null;
  if(rh!==null){
    const rk=hav(oR,dR)*1.15;
    const lo=2*Math.max(10,rk*.06),hi=2*Math.max(15,rk*.18);
    res.train={h:rh+acc,cost:(lo+hi)/2+accC,lo:lo+accC,hi:hi+accC,via,real:railSure(oR,dR)!==undefined};
  }
  return res;
}
export function wxScore(c,m,pref){ // prévision du week-end choisi si elle existe, sinon normale du mois
  const cl=DATA.climat&&DATA.climat[c.cl||c.n],F=weekendForecast(c);
  const T=F?F.T:cl?cl.tmax[m]:Z[c.z][0][m],R=F?null:cl?cl.pluie[m]:Z[c.z][1][m];
  const rs=F?1-F.p/100:Math.max(0,Math.min(1,1-(R-3)/13));
  let ts=1;
  if(pref==="mild") ts=T<18?Math.max(0,1-(18-T)/12):T>27?Math.max(0,1-(T-27)/8):1;
  if(pref==="hot") ts=Math.max(0,Math.min(1,(T-14)/12));
  return {s:.5*ts+.5*rs,T,R,F};
}
function best(opts){ // option admissible la plus rapide
  let b=null;
  for(const m of st.modes){const o=opts[m];if(!o)continue;if(o.h>st.mh||o.cost>st.bu)continue;if(!b||o.h<b.h)b={...o,m}}
  return b;
}
function tagScore(c){
  if(!st.tags.length) return {s:1,hit:[]};
  const hit=st.tags.filter(t=>c.t.includes(t));
  return {s:hit.length/st.tags.length,hit};
}

const wanted=d=>st.ou.includes(d.cc==="FR"?"fr":"etr"); // France, pays voisins, ou les deux
export function computeSolo(){
  const o=CITIES[st.dep],P={...params(),nb:st.nb};
  const out=[];
  for(const d of CITIES){
    if(!d.dest||d===o||hav(o,d)<25||!wanted(d)) continue;
    const ts=tagScore(d); if(st.tags.length&&!ts.hit.length) continue;
    const opts=options(o,d,P), b=best(opts); if(!b) continue;
    const w=wxScore(d,st.mo,st.wx);
    const tS=1-(b.h/st.mh)**2, cS=1-b.cost/st.bu; // un trajet moyen est peu pénalisé, un trajet au maximum beaucoup
    const s=st.wx==="any"? .5*tS+.35*cS+.15*ts.s : .35*tS+.35*w.s+.2*cS+.1*ts.s;
    out.push({d,opts,b,w,ts,score:Math.round(100*Math.max(0,s))});
  }
  return out.sort((a,b)=>b.score-a.score);
}
export function computeGrp(){
  const P={...params(),nb:1};
  const or=st.ppl.map(p=>CITIES[p.c]);
  const out=[];
  for(const d of CITIES){
    if(!d.dest||!wanted(d)) continue;
    const ts=tagScore(d); if(st.tags.length&&!ts.hit.length) continue;
    const legs=or.map(o=>o===d||hav(o,d)<25?{h:0,cost:0,m:"home"}:best(options(o,d,P)));
    if(legs.some(l=>!l)) continue;
    const hs=legs.map(l=>l.h),mx=Math.max(...hs),sp=mx-Math.min(...hs),avgC=legs.reduce((a,l)=>a+l.cost,0)/legs.length;
    const w=wxScore(d,st.mo,st.wx);
    const s=st.wx==="any"? .45*(1-(mx/st.mh)**2)+.3*(1-sp/st.mh)+.15*(1-avgC/st.bu)+.1*ts.s : .35*(1-(mx/st.mh)**2)+.2*(1-sp/st.mh)+.25*w.s+.1*(1-avgC/st.bu)+.1*ts.s;
    out.push({d,legs,mx,sp,w,ts,score:Math.round(100*Math.max(0,s))});
  }
  return out.sort((a,b)=>b.score-a.score);
}


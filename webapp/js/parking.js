// Parkings à l'arrivée : lieux et prix préparés par build_parkings.py, places libres lues en direct.
import {hav} from "./core.js";
import {freePlaces} from "./live.js";

export let LOTS=null;
const FREE=new Map(), asked=new Map(); // FREE : "source|clé" -> places libres en ce moment
export const loadLots=()=>fetch("data/parkings.json").then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>LOTS=j);

/** Prix en euros pour une durée en minutes : la première durée publiée qui couvre le besoin. null si inconnu. */
export function parkCost(p,min){
  const L=p[4];if(!L)return null;const d=L.find(q=>q[0]>=min);if(d)return d[1]/100;
  const day=L.find(q=>q[0]===1440);if(!day)return null;
  const n=Math.floor(min/1440),r=min-n*1440;return n*day[1]/100+(r>0?Math.min(day[1]/100,parkCost(p,r)):0);
}
/** Parkings à proposer autour d'un lieu, triés par prix (puis distance) pour cette durée. */
export function lotsNear(c,min){
  const A=[];LOTS.p.forEach((p,j)=>{const km=hav(c,{la:p[1],lo:p[2]});if(km<8)A.push({p,j,km,e:parkCost(p,min),free:FREE.get(p[5]+"|"+p[6])})});
  A.sort((a,b)=>a.km-b.km);const town=A.filter(x=>!x.p[7]);let R=1.2;while(R<8&&town.filter(x=>x.km<R).length<4)R*=1.6;
  const near=town.filter(x=>x.km<R),paid=near.filter(x=>x.e!==null).sort((a,b)=>a.e-b.e||a.km-b.km),pr=A.filter(x=>x.p[7]&&x.e!==null).sort((a,b)=>a.e-b.e||a.km-b.km).slice(0,1);
  const by=paid.slice().sort((a,b)=>a.km-b.km),L=paid.length?[...[...new Set([...paid.slice(0,3),...by])].slice(0,5),...pr].sort((a,b)=>a.e-b.e||a.km-b.km):[...near.slice(0,5),...pr];
  const src=[...new Set(L.map(x=>x.p[5]))].map(i=>LOTS.src[i]);
  return {L,src,best:paid[0]?.j,close:by[0]?.j,priced:paid.length>0,live:L.some(x=>x.free!==undefined)};
}
/** Demande les places libres pour les parkings affichés ; vrai si quelque chose de nouveau est arrivé. */
export async function refreshFree(L){
  const src=[...new Set(L.filter(x=>x.p[6]!=="").map(x=>x.p[5]))].filter(i=>Date.now()-(asked.get(i)||0)>12e4);let got=false;
  await Promise.all(src.map(async i=>{asked.set(i,Date.now());try{for(const [k,n] of await freePlaces(LOTS.src[i][0])){FREE.set(i+"|"+k,n);got=true}}catch{}}));
  return got;
}

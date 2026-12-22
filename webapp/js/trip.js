// Le voyage en préparation : étapes, passagers, arrêts et horaires. Calculs seulement, aucune écriture dans la page.
import {CITIES,hav,drive,steps,options,energy,works,tolls} from "./core.js";

/** stops : [{ c: rang du lieu, m: minutes sur place, ou "n" pour une nuit }] ; pas : passagers en covoiturage ; back : retour par les étapes ("same") ou "direct". */
export const T={on:true,stops:[],pas:[],back:"same",bb:""}; // bb : lien du trajet sur BlaBlaCar, s'il vient de là
export const reset=o=>{T.stops=o?.stops||[];T.pas=o?.pas||[];T.back=o?.back||"same";T.bb=o?.bb||""};
export const stops=()=>T.on?T.stops:[];
export const points=(o,d)=>[o,...stops().map(s=>CITIES[s.c]),d];
export const legs=(o,d)=>{const P=points(o,d);return P.slice(1).map((b,i)=>[P[i],b])};
export const nights=()=>stops().filter(s=>s.m==="n").length;
export const direct=n=>n>1&&T.back==="direct"&&stops().length>0;

/** Place une étape là où elle allonge le moins le trajet. */
export function addStop(i,o,d){
  const P=points(o,d),c=CITIES[i];if(P.includes(c)||T.stops.length>=8) return false;
  let at=0,m=1e9;for(let k=1;k<P.length;k++){const x=hav(P[k-1],c)+hav(c,P[k])-hav(P[k-1],P[k]);if(x<m){m=x;at=k-1}}
  T.stops.splice(at,0,{c:i,m:30});return true;
}

/** Trajet complet en voiture. n : 2 pour un aller-retour. */
export function tour(o,d,P,n){
  const L=legs(o,d).map(([a,b])=>({a,b,...drive(a,b,P)})),S=[];let k=0,h=0,toll=0,paid=0;
  const ready=L.every(x=>x.r&&x.r.x[3]);
  L.forEach((x,i)=>{
    if(ready){const G=steps(x.r);G.forEach((g,j)=>S.push({...g,k0:g.k0+k,t0:g.t0+h,leg:i,first:j===0,last:j===G.length-1}))}
    k+=x.km;h+=x.h;toll+=x.toll;paid+=x.r?x.r.paid:0;x.k1=k;x.t1=h;
  });
  const R=direct(n)?drive(d,o,P):null,bk=n<2?{km:0,toll:0,paid:0}:R?{km:R.km,toll:R.toll,paid:R.r?R.r.paid:0,h:R.h}:{km:k,toll,paid,h};
  return {L,S,km:k,h,paid,roads:[...L.map(x=>x.r),R?.r].filter(Boolean),known:L.every(x=>x.r),soon:L.some(x=>x.r?.soon)||!!R?.r?.soon,works:[...new Set(L.flatMap(x=>x.r?works(x.r):[]))],
    fees:n<2||!direct(n)?L.flatMap(x=>x.r?tolls(x.r,P).map(t=>({...t,n2:n<2?1:2})):[]):[...L.flatMap(x=>x.r?tolls(x.r,P):[]),...(R?.r?tolls(R.r,P):[])].map(t=>({...t,n2:1})),
    all:{km:k+bk.km,toll:toll+bk.toll,paid:paid+bk.paid},bk};
}
/** Train et covoiturage sur tout le parcours, étapes comprises, pour n trajets. */
export function others(o,d,P,n){
  const sum=(m,L)=>{let r={h:0,lo:0,hi:0,cost:0,via:[],real:true,km:0,rk:0};
    for(const [a,b] of L){const x=options(a,b,P)[m];if(!x)return null;r.h+=x.h;r.lo+=(x.lo||0)/2;r.hi+=(x.hi||0)/2;r.cost+=x.cost/2;r.km+=x.km||0;r.rk+=hav(a,b)*1.15;r.via.push(...(x.via||[]));r.real=r.real&&!!x.real}return r};
  const out={};
  for(const m of ["train","cov"]){const g=sum(m,legs(o,d));if(!g)continue;const b=n<2?null:direct(n)?sum(m,[[d,o]]):g;if(n>1&&!b)continue;
    out[m]={...g,via:[...new Set(g.via)],lo:g.lo+(b?.lo||0),hi:g.hi+(b?.hi||0),cost:g.cost+(b?.cost||0)}}
  return out;
}

export const timeAt=(S,k)=>{const g=S.find(g=>k<=g.k0+g.km)||S[S.length-1];return g.t0+g.h*Math.min(1,Math.max(0,(k-g.k0)/g.km))};
const kmAt=(S,t)=>S.reduce((k,g)=>t>=g.t0?g.k0+g.km*Math.min(1,(t-g.t0)/Math.max(1e-6,g.h)):k,0);
/** Arrêts d'un aller, dans l'ordre : étapes, recharges, et une pause de 15 min toutes les 2 h sinon. Chaque arrêt reçoit son heure d'arrivée `at`, en minutes. */
export function timeline(S,R,t0,aires,charge){
  if(!S.length) return [];
  const H=stops().map((s,i)=>({type:"stop",c:CITIES[s.c],k:R.L[i].k1,t:R.L[i].t1,m:s.m}));
  for(const c of charge?.out||[])H.push({type:"ev",k:c.k,t:timeAt(S,c.k),m:c.min,c});
  const rest=[0,...H.filter(h=>h.m==="n"||h.m>=15).map(h=>h.t),R.h].sort((a,b)=>a-b);
  for(let i=1;i<rest.length;i++)for(let t=rest[i-1]+2;t<rest[i]-.5;t+=2){ // sur une aire avec services si possible
    const c=(aires||[]).map(a=>({a,t:timeAt(S,a.k)})).filter(x=>x.t>t-.6&&x.t<=t+.1).sort((x,y)=>(y.a.s[6][0]+y.a.s[6][1])-(x.a.s[6][0]+x.a.s[6][1])||Math.abs(x.t-t)-Math.abs(y.t-t))[0];
    H.push(c?{type:"rest",k:c.a.k,t:c.t,s:c.a.s,m:15}:{type:"rest",k:kmAt(S,t),t,m:15});
  }
  H.sort((a,b)=>a.k-b.k);let add=0;
  for(const h of H){h.at=t0+h.t*60+add;if(h.m==="n")h.min=(Math.floor((h.at-300)/1440)+1)*1440+t0%1440-h.at;else h.min=h.m;add+=h.min} // une nuit : on repart le lendemain à la même heure
  return H;
}
export const waited=(H,k)=>H.filter(h=>h.k<k-.01).reduce((s,h)=>s+h.min,0);

/** Passagers : ce que chacun paie, au partage équitable si aucun prix n'est saisi. tot : coût de tout le voyage pour la voiture. */
export function riders(o,d,R,tot,n,nb){
  const P=points(o,d),K=[0,...R.L.map(x=>x.k1)],all=nb+T.pas.length,L=(T.on?T.pas:[]).map(p=>{
    let a=p.a===null?0:P.findIndex((c,i)=>i&&c.i===p.a),b=p.b===null?P.length-1:P.findIndex((c,i)=>i&&c.i===p.b);if(a<0)a=0;if(b<=a){a=0;b=P.length-1}
    const f=(K[b]-K[a])/(R.km||1),ways=n>1&&p.r==="ar"&&!(direct(n)&&(a||b<P.length-1))?2:1,fair=Math.floor(tot/n*f/all*2)/2,price=p.p??fair;
    return {...p,ia:a,ib:b,ways,fair,price,sum:price*ways}});
  const sum=L.reduce((s,p)=>s+p.sum,0);
  return {L,sum,max:tot*L.length/all,over:L.length>0&&sum>tot*L.length/all+1};
}
export {energy};

// Meilleure heure de départ : estimation maison. On compare chaque demi-heure d'un jour sur l'affluence probable, la nuit et la météo.
import {busy,rush} from "./core.js";

const SLOW=[.02,.07,.16,.28]; // temps perdu par minute de route aux heures chargées, selon le niveau du jour
const RAD=Math.PI/180;
/** Lever et coucher du soleil en heures locales (France), à quelques minutes près. */
export function sun(date,c){
  const d=new Date(date+"T12:00"),n=Math.round((d-new Date(d.getFullYear(),0,0))/864e5),B=2*Math.PI*(n-81)/364,dec=23.44*Math.sin(B)*RAD;
  const w=Math.acos(Math.max(-1,Math.min(1,(Math.sin(-.833*RAD)-Math.sin(c.la*RAD)*Math.sin(dec))/(Math.cos(c.la*RAD)*Math.cos(dec)))))/RAD/15;
  const noon=12-c.lo/15-(9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B))/60-d.getTimezoneOffset()/60;return [noon-w,noon+w];
}
/** Minutes perdues dans le trafic pour un départ à t0 (minutes). drive : minutes de conduite ; pos(t) : minutes écoulées, arrêts compris, après t minutes de conduite. */
function traffic(b,back,t0,drive,pos){
  const lv=back?b.bk:b.go,[h1,h2]=rush(b.wd,lv>1),work=b.wd>0&&b.wd<6&&!b.off;let x=0;
  for(let t=0;t<drive;t+=10){const h=(t0+pos(t))/60%24,m=Math.min(10,drive-t);
    x+=m*SLOW[lv]*(h>=h1&&h<h2?1:h>=h1-1&&h<h2+1?.45:.08);
    if(work&&(t<25||t>drive-25)&&(h>=7.5&&h<9.25||h>=16.75&&h<19))x+=m*.4} // entrée et sortie des villes aux heures de bureau
  return x*Math.min(1,.4+drive/400); // un trajet court reste loin des grands axes de vacances
}
/** Compare les départs d'un jour, de 5 h à 22 h. trip : {drive, pos, total, end: lieu d'arrivée}. wx(m) : météo moyenne sur la route pour un départ à la minute m, ou null. */
export function dayOptions(date,trip,{back=false,from=0,wx=()=>null}={}){
  const b=busy(date);if(!b)return [];
  const [up,down]=sun(date,trip.end),O=[];
  for(let t0=Math.max(300,Math.ceil(from/30)*30);t0<=1320;t0+=30){
    const lost=traffic(b,back,t0,trip.drive,trip.pos),end=t0+trip.total+lost,w=wx(t0),he=end/60;
    let night=0;for(let t=0;t<trip.drive;t+=10){const h=(t0+trip.pos(t))/60%24;if(h>=23||h<5.5)night+=10}
    const dark=he%24<up-.3||he%24>down+.5;
    const cost=lost+night*.5+(he>24?70:he>22.5?30:0)+(t0<360?40:t0<390?18:t0<420?7:0)+(dark?6:0)+(w?w.bad:0)+Math.abs(t0/60-9.5)*.7;
    O.push({date,t0,lost,end,w,dark,night,cost});
  }
  return O;
}
export const pick=O=>O.reduce((m,x)=>!m||x.cost<m.cost?x:m,null);
/** Météo d'un départ, de 0 (rien à signaler) à pénible, d'après les prévisions horaires aux points de passage. P : [{m: minutes depuis le départ}], H : séries horaires, off : heures entre le début des séries et le jour. */
export function weatherAt(P,H,off,t0){
  let bad=0,rain=0,snow=false,wind=false,n=0;
  P.forEach((p,i)=>{const j=off+Math.round((t0+p.m)/60),h=H[i],T=h.temperature_2m[j];if(T==null)return;n++;const c=h.weather_code[j],r=h.precipitation_probability[j]||0,s=c>=71&&c<=77||c===85||c===86||c===66||c===67||c===56||c===57||T<=0&&r>30,v=h.wind_gusts_10m[j]>=80;
    rain=Math.max(rain,r);snow=snow||s;wind=wind||v;bad+=r*.12+(s?45:0)+(v?20:0)+(c===45||c===48?15:0)+(c>=95?20:0)});
  return n?{bad:bad/n,rain,snow,wind}:null;
}

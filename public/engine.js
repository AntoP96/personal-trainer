// Motore del trainer: funzioni pure, nessun accesso alla pagina.
if(typeof require!=='undefined'&&typeof MUS==='undefined')Object.assign(globalThis,require('./data.js'));
const DAY=864e5;
const BIG=['petto','dorso','quadricipiti','femorali','glutei'];
const HALF=m=>BIG.includes(m)?34:24; // ore per dimezzare la fatica
const RANGE={massa:{c:[8,12,120],i:[10,15,75]},forza:{c:[5,8,150],i:[8,12,90]},dimagrimento:{c:[10,15,75],i:[12,15,60]},salute:{c:[10,12,90],i:[12,15,60]}};
const work=it=>(it.sets||[]).filter(s=>!s.warm);
const rnd=(w,inc)=>Math.max(0,Math.round(w/inc)*inc);
const e1=s=>s.w*(1+Math.min(s.r+(s.rir||0),20)/30);
const kg=n=>String(Math.round(n*10)/10).replace('.',',');
function weekStart(t){const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return +d}
function exHistory(id,ss){const o=[];for(const s of ss)for(const it of s.items)if(it.ex===id&&work(it).length)o.push({t:s.start,sid:s.id,sets:work(it),pain:it.pain});return o.sort((a,b)=>b.t-a.t)}
function recovery(ss,now,sore=[]){const f=Object.fromEntries(Object.keys(MUS).map(m=>[m,0]));
 for(const s of ss){const h=(now-(s.end||s.start))/36e5;if(h>240||h<0)continue;
  for(const it of s.items){const e=BY[it.ex];if(!e)continue;const n=e.q==='cardio'?1:work(it).reduce((a,x)=>a+(x.rir==null?1:x.rir<=1?1.2:x.rir>=4?.6:1),0);
   f[e.m]+=n*Math.pow(.5,h/HALF(e.m));for(const m of e.s)f[m]+=.5*n*Math.pow(.5,h/HALF(m))}}
 const r={};for(const m in f)r[m]=Math.max(5,Math.round(100-f[m]*(BIG.includes(m)?9:11))-(sore.includes(m)?45:0));
 for(const m in r)r[m]=Math.max(0,Math.min(100,r[m]));return r}
function weekSets(ss,now){const a=weekStart(now),o=Object.fromEntries(Object.keys(MUS).map(m=>[m,0]));
 for(const s of ss)if(weekStart(s.start)===a)for(const it of s.items){const e=BY[it.ex];if(!e||e.q==='cardio')continue;const n=work(it).length;o[e.m]+=n;for(const m of e.s)o[m]+=n/2}return o}
function weekTarget(m,p){let b=[8,11,14][p.level]*({massa:1,forza:.85,dimagrimento:.8,salute:.7}[p.goal])*Math.min(1,.55+p.days*.12);
 if(!BIG.includes(m))b*=.6;if(['adduttori','lombari'].includes(m))b*=.5;if((p.focus||[]).includes(m))b*=1.35;return Math.max(2,Math.round(b))}
function usable(e,p,ss,now,extra=[]){if(!p.eq.includes(e.q)||(p.off||[]).includes(e.id))return false;
 if(e.no.some(x=>p.lim.includes(x)||extra.includes(x)))return false;
 const h=exHistory(e.id,ss)[0];return !(h&&h.pain&&now-h.t<14*DAY)}
// Obiettivo: proposta del motore, oppure il carico scelto a mano se più recente dell'ultima seduta
function target(e,p,ss,now,energy=2){const b=suggest(e,p,ss,now,energy);if(p.rests?.[e.id]&&b.rest)b.rest=p.rests[e.id];const o=p.loads&&p.loads[e.id],l=exHistory(e.id,ss)[0];
 if(!o||now-o.t>21*DAY||(l&&l.t>=o.t))return b;return{...b,w:o.w,reps:o.reps,sets:o.sets,man:1,sug:{w:b.w,reps:b.reps,sets:b.sets},why:'Carico scelto da te.'}}
function suggest(e,p,ss,now,energy=2){
 if(e.q==='cardio'){const l=exHistory(e.id,ss)[0],m=l&&l.sets.at(-1).r;return{w:0,reps:m?Math.min(40,m<20?m+1:m):p.goal==='dimagrimento'?15:8,lo:5,hi:40,sets:1,rest:0,why:m?`Ultima volta ${m} minuti. Tieni un ritmo in cui riesci ancora a parlare.`:'Ritmo in cui riesci ancora a parlare.'}}
 let[lo,hi,rest]=RANGE[p.goal][e.c?'c':'i'];if(p.goal==='forza'&&(p.level===0||e.q!=='bilanciere')&&e.c)[lo,hi]=[6,8];
 if(e.u==='sec')[lo,hi]=[20,60];else if(e.u==='rip')[lo,hi]=e.rg||[8,20];
 let sets=energy===1?2:(p.level===2&&e.c&&energy===3?4:3);const T=o=>({lo,hi,sets,rest,...o});const un=e.u==='sec'?'secondi':'ripetizioni';
 const H=exHistory(e.id,ss),L=H[0];
 if(!L){if(e.u!=='kg')return T({w:0,reps:lo,first:1,why:`Prima volta: fermati quando la tecnica peggiora.`});
  const w=Math.max(e.inc,Math.floor(p.kg*e.w*[.55,.9,1.2][p.level]*(p.sex==='f'?.65:1)*.85/e.inc)*e.inc);
  return T({w,reps:lo+1,first:1,why:'Stima prudente per la prima volta. Se è troppo leggero o pesante, correggo dalla serie dopo.'})}
 const cnt={};L.sets.forEach(s=>cnt[s.w]=(cnt[s.w]||0)+1);const w=+Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]||b-a)[0];
 const at=L.sets.filter(s=>s.w===w),mn=Math.min(...at.map(s=>s.r)),rir=at.reduce((a,s)=>a+(s.rir??2),0)/at.length,gap=(now-L.t)/DAY;
 const txt=`ultima volta ${e.u==='kg'?kg(w)+' kg × ':''}${at.map(s=>s.r).join(', ')}`;
 if(e.u!=='kg'){const st=e.u==='sec'?5:1;
  if(gap>21)return T({w,reps:Math.max(lo,Math.round(mn*.8)),why:`Riprendi più leggero: sono passati ${Math.round(gap)} giorni.`});
  if(rir<.5)return T({w,reps:mn,why:`Stesso obiettivo: ${txt}, al limite.`});
  return T({w,reps:Math.min(hi,mn+st),why:`+${st} ${un}: ${txt}.`})}
 const dn=k=>Math.max(e.inc,Math.min(rnd(w*k,e.inc),w-e.inc)),lower=k=>w<=e.inc?w:dn(k);
 if(L.pain)return T({w:lower(.8),reps:lo,why:'Riprendi più leggero: l\'ultima volta avevi segnalato fastidio.'});
 if(gap>21)return T({w:lower(.85),reps:lo,why:`Riduco del 15%: ${Math.round(gap)} giorni di pausa da questo esercizio.`});
 const best=H.slice(0,3).map(h=>Math.max(...h.sets.map(e1)));
 if(best.length===3&&best[0]<best[1]*.97&&best[1]<best[2]*.97){sets=2;return T({w:lower(.9),reps:lo+1,why:'Scarico: due cali di fila. Meno peso e meno serie per recuperare.'})}
 if(energy===1)return T({w:lower(.95),reps:lo,why:'Oggi energia bassa: una serie in meno e carico più leggero.'});
 if(mn<lo)return T({w:lower(.95),reps:lo,why:`Scendo di poco: ${txt}, sotto le ${lo} previste.`});
 if((mn>=hi&&rir>=1)||(rir>=3.5&&mn>=lo)){
  if(e.inc/w>.12&&mn<hi+2&&rir<3)return T({w,reps:mn+1,why:`Una ripetizione in più: ${kg(e.inc)} kg in più sarebbe un salto troppo grande.`});
  return T({w:w+e.inc,reps:lo,why:`+${kg(e.inc)} kg: ${txt}, con ${kg(rir)} di margine.`})}
 if(rir<.5)return T({w,reps:Math.min(mn,hi),why:`Stesso obiettivo: ${txt}, al limite.`});
 return T({w,reps:Math.min(hi,mn+1),why:mn>=hi?`Consolida: ${txt}.`:`Una ripetizione in più: ${txt}.`})}
// Dopo ogni serie: cosa fare nella prossima
function adapt(e,tg,set,prev=[]){const n={w:set.w,reps:tg.reps,msg:''};
 if(e.u!=='kg'){if(set.rir===0){n.reps=Math.max(e.u==='sec'?15:5,Math.round(set.r*.85));n.msg='Eri al limite: accorcio la prossima serie.'}else if(set.rir>=4){n.reps=set.r+(e.u==='sec'?10:3);n.msg='Facile: allungo la prossima serie.'}else n.msg='Bene così, stesso obiettivo.';return n}
 const hard=prev.some(x=>x.w>set.w&&(x.rir===0||x.r<tg.lo));
 if(set.rir>=4&&set.r>=tg.lo&&!hard){const k=tg.first?2:1,cap=Math.max(e.inc,set.w*.2);n.w=set.w+(e.inc*k<=cap?e.inc*k:e.inc);n.msg=`Troppo leggero: salgo a ${kg(n.w)} kg.`}
 else if(set.rir===0&&set.r>=tg.lo){n.reps=Math.max(tg.lo,set.r-1);n.msg=`Eri al limite: stesso peso, punta a ${n.reps}.`}
 else if(set.r<tg.lo){const w=set.w<=e.inc?set.w:Math.max(e.inc,Math.min(set.w-e.inc,rnd(set.w*.93,e.inc)));n.w=w;n.msg=w<set.w?`Troppo pesante: scendo a ${kg(w)} kg.`:'Sei già al minimo: riduci le ripetizioni.';if(w===set.w)n.reps=Math.max(5,set.r-1)}
 else n.msg=set.rir<=2?'Carico giusto, continua così.':'Buon margine: tieni il peso e cura la tecnica.';
 return n}
const secs=t=>t.sets*(40+t.rest)+80;
const FOC={full:Object.keys(MUS),upper:['petto','dorso','spalle','bicipiti','tricipiti','addome'],lower:['quadricipiti','femorali','glutei','adduttori','polpacci','addome','lombari'],push:['petto','spalle','tricipiti'],pull:['dorso','bicipiti','lombari','addome'],legs:['quadricipiti','femorali','glutei','polpacci','adduttori']};
const FNAME={full:'Tutto il corpo',upper:'Parte alta',lower:'Parte bassa',push:'Spinta',pull:'Tirata',legs:'Gambe'};
function plan(p,ss,now,o={}){const min=o.min||p.min,energy=o.energy||2,sore=o.sore||[],avoid=o.avoid||[];
 const rec=recovery(ss,now,sore),done=weekSets(ss,now),tgt={};for(const m in MUS)tgt[m]=weekTarget(m,p);
 const need=m=>Math.max(0,1-done[m]/tgt[m]),score=m=>need(m)*.55+rec[m]/100*.45;
 let f=o.focus;if(!f||f==='auto'){const c=p.days<=3?['full']:p.days===4?['upper','lower']:['push','pull','legs'];
  const main={full:BIG,upper:['petto','dorso','spalle'],lower:['quadricipiti','femorali','glutei'],push:['petto','spalle','tricipiti'],pull:['dorso','bicipiti'],legs:['quadricipiti','femorali','glutei']};
  f=c.map(k=>[k,main[k].reduce((a,m)=>a+score(m),0)/main[k].length]).sort((a,b)=>b[1]-a[1])[0][0]}
 const ms=o.muscles&&o.muscles.length?o.muscles:FOC[f],cnt={},items=[],used=new Set();let left=min*60-240;
 const cardio=p.goal==='dimagrimento'&&min>=45&&p.eq.includes('cardio')&&!o.muscles;if(cardio)left-=900;
 const lastS=[...ss].sort((a,b)=>b.start-a.start);
 const pick=m=>EX.filter(e=>e.m===m&&e.q!=='cardio'&&!used.has(e.id)&&usable(e,p,ss,now,avoid)).map(e=>{const h=exHistory(e.id,ss);
   let v=(e.c?(cnt[m]?0:3):(cnt[m]?1.2:0))+(e.q==='macchina'?(p.level===0?1.5:.6):0)+(h.length?1.2:0);
   if(h[0]&&lastS[0]&&h[0].sid===lastS[0].id)v-=.8;if((p.fav||[]).includes(e.id))v+=2;if(e.adv&&p.level===0)v-=4;if(e.m==='addome'&&h[0]&&now-h[0].t<8*DAY)v-=2;return[e,v]}).sort((a,b)=>b[1]-a[1])[0]?.[0];
 for(let g=0;g<14;g++){const cand=ms.map(m=>{if(rec[m]<45||(cnt[m]||0)>=(ms.length<=4?3:2))return null;const e=pick(m);if(!e)return null;
    return[e,(score(m)+(BIG.includes(m)?.35:0)+((p.focus||[]).includes(m)?.15:0)+(m==='spalle'?.2:m==='adduttori'?-.25:0))/(1+(cnt[m]||0)*1.5)*(1-.25*items.filter(i=>BY[i.ex].s.includes(m)).length/2)]}).filter(Boolean).sort((a,b)=>b[1]-a[1]);
  if(!cand.length)break;const e=cand[0][0],t=target(e,p,ss,now,energy);if(secs(t)>left&&items.length>=2)break;
  left-=secs(t);used.add(e.id);cnt[e.m]=(cnt[e.m]||0)+1;items.push({ex:e.id,sets:[],tgt:t});if(items.length>=9)break}
 items.sort((a,b)=>(BY[b.ex].c||0)-(BY[a.ex].c||0));
 const abs=items.filter(i=>['addome','lombari'].includes(BY[i.ex].m)),rest=items.filter(i=>!abs.includes(i));const out=[...rest,...abs];
 if(cardio&&!avoid.length){const e=['treadmill','elliptical','bike','inclinewalk','run'].map(i=>BY[i]).filter(x=>usable(x,p,ss,now)&&(x.id!=='run'||(p.fav||[]).includes('run'))).map(x=>[x,((p.fav||[]).includes(x.id)?1e14:0)-(exHistory(x.id,ss)[0]?.t||0)]).sort((a,b)=>b[1]-a[1])[0]?.[0];if(e)out.push({ex:e.id,sets:[],tgt:target(e,p,ss,now)})}
 if(o.super)pairUp(out);
 const tired=ms.filter(m=>rec[m]<45),top=[...new Set(out.map(i=>BY[i.ex].m))].slice(0,3);
 const wk=ss.filter(s=>weekStart(s.start)===weekStart(now)).length,last=lastS[0]?Math.floor((now-lastS[0].start)/DAY):null;
 const why=[];if(last===null)why.push('Prima seduta: carichi prudenti, poi li calibro sulle tue risposte.');else if(last>10)why.push(`Rientro dopo ${last} giorni: riparto più leggero dove serve.`);
 if(tired.length)why.push(`Lascio riposare: ${tired.map(m=>MUS[m].toLowerCase()).join(', ')}.`);
 if(energy===1)why.push('Energia bassa: meno serie e carichi ridotti.');
 const dow=(new Date(now).getDay()+6)%7,miss=p.days-wk-(7-dow);if(last!==null&&miss>0&&wk<p.days)why.push('Settimana corta: concentro il lavoro sui muscoli più indietro.');
 if(lastS[0]&&now-lastS[0].start<12*36e5)why.unshift('Ti sei già allenato oggi: meglio riposare. Se vuoi comunque continuare, qui c\'è quello che è meno affaticato.');
 else if(wk>=p.days)why.unshift(`Hai già fatto le ${p.days} sedute della settimana: il riposo fa parte del programma. Questa è facoltativa.`);
 if(!why.length&&top.length)why.push(`Priorità a ${top.map(m=>MUS[m].toLowerCase()).join(', ')}: recuperati e indietro sul volume settimanale.`);
 return{focus:f,title:o.muscles&&o.muscles.length?o.muscles.map(m=>MUS[m]).join(' e '):FNAME[f],items:out,why,rec,mins:estMins(out)}}
// Superserie: esercizi con lo stesso ss, senza pausa tra uno e l'altro
function fixSS(items){const n={};for(const i of items)if(i.ss)n[i.ss]=(n[i.ss]||0)+1;for(const i of items)if(i.ss&&n[i.ss]<2)delete i.ss;return items}
const newSS=items=>{let k=1;while(items.some(i=>i.ss==='g'+k))k++;return'g'+k};
function estMins(items){return Math.round((items.reduce((a,i,k)=>a+(BY[i.ex].q==='cardio'?i.tgt.reps*60:secs(i.ss&&items[k+1]?.ss===i.ss?{...i.tgt,rest:10}:i.tgt)),0)+240)/60)}
const OPP=[['petto','dorso'],['bicipiti','tricipiti'],['quadricipiti','femorali'],['glutei','adduttori'],['polpacci','addome'],['spalle','bicipiti'],['spalle','tricipiti'],['polpacci','spalle'],['addome','spalle']];
const HEAVY=['squat','rdl','hipthrust','hack','bench','deadlift'];
function pairUp(items){for(const[a,b]of OPP){const f=m=>items.find(i=>!i.ss&&BY[i.ex].m===m&&BY[i.ex].q!=='cardio'&&!HEAVY.includes(i.ex)),x=f(a),y=f(b);if(!x||!y)continue;
  x.ss=y.ss=newSS(items);const n=Math.max(x.tgt.sets,y.tgt.sets);x.tgt.sets=y.tgt.sets=n;const[p,q]=items.indexOf(x)<items.indexOf(y)?[x,y]:[y,x];items.splice(items.indexOf(q),1);items.splice(items.indexOf(p)+1,0,q)}return items}
function alternatives(id,p,ss,now,used=[],avoid=[]){const e=BY[id];return EX.filter(x=>x.id!==id&&x.m===e.m&&(x.q==='cardio')===(e.q==='cardio')&&!used.includes(x.id)&&usable(x,p,ss,now,avoid)).sort((a,b)=>(b.c===e.c)-(a.c===e.c)||(b.q===e.q)-(a.q===e.q))}
function record(id,ss){let b=null;for(const h of exHistory(id,ss))for(const s of h.sets)if(!b||(BY[id].u==='kg'?s.w>b.w||(s.w===b.w&&s.r>b.r):s.r>b.r))b={...s,t:h.t};return b}
function volume(s){return s.items.reduce((a,it)=>a+(BY[it.ex]?.u==='kg'?work(it).reduce((x,y)=>x+y.w*y.r*(BY[it.ex].per&&it.ex!=='goblet'?2:1),0):0),0)}
function nSets(s){return s.items.reduce((a,it)=>a+work(it).length,0)}
if(typeof module!=='undefined')module.exports={plan,target,adapt,recovery,weekSets,weekTarget,alternatives,record,volume,exHistory,weekStart,nSets,usable,estMins,pairUp,fixSS};

// Motore del trainer: funzioni pure, nessun accesso alla pagina.
if(typeof require!=='undefined'&&typeof MUS==='undefined')Object.assign(globalThis,require('./data.js'));
const DAY=864e5;
const BIG=['petto','dorso','quadricipiti','femorali','glutei'];
const HALF=m=>BIG.includes(m)?34:24; // ore per dimezzare la fatica
const RANGE={massa:{c:[8,12,120],i:[10,15,75]},forza:{c:[5,8,150],i:[8,12,90]},dimagrimento:{c:[10,15,75],i:[12,15,60]},salute:{c:[10,12,90],i:[12,15,60]}};
const work=it=>(it.sets||[]).filter(s=>!s.warm);
const rnd=(w,inc)=>Math.max(0,Math.round(w/inc)*inc);
const e1=s=>s.w*(1+Math.min(s.r+(s.rir||0),20)/30);
const kg=n=>dec(Math.round(n*10)/10);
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
// Esercizi esclusi dal trainer
const ban=new Set();
function usable(e,p,ss,now,extra=[]){if(ban.has(e.id)||!p.eq.includes(e.q)||(p.off||[]).includes(e.id))return false;
 if(e.no.some(x=>p.lim.includes(x)||extra.includes(x)))return false;
 const h=exHistory(e.id,ss)[0];return !(h&&h.pain&&now-h.t<14*DAY)}
// Obiettivo: proposta del motore, oppure il carico scelto a mano se più recente dell'ultima seduta
// c: esercizio della scheda del trainer, con serie, ripetizioni, recupero e, se fissato, carico
function target(e,p,ss,now,energy=2,c){let b=suggest(e,p,ss,now,energy,c);if(!c&&p.rests?.[e.id]&&b.rest)b.rest=p.rests[e.id];const o=p.loads&&p.loads[e.id],l=exHistory(e.id,ss)[0];
 if(c&&c.w!=null&&e.q!=='cardio'&&!l?.pain)b={...b,reps:b.w===c.w&&!b.first?b.reps:c.lo,w:c.w,fix:1,first:0,why:tx('pages.engine.weightSetByYourTrainer')};
 if(!o||now-o.t>21*DAY||(l&&l.t>=o.t)||(c&&c.at>=o.t))return b;return{...b,w:o.w,reps:o.reps,sets:o.sets,man:1,sug:{w:b.w,reps:b.reps,sets:b.sets},why:tx('pages.engine.weightChosenByYou')}}
function suggest(e,p,ss,now,energy=2,c){
 if(e.q==='cardio'){if(c)return{w:0,reps:c.hi,lo:c.lo,hi:c.hi,sets:1,rest:0,why:tx('pages.engine.durationChosenByYourTrainer')};const l=exHistory(e.id,ss)[0],m=l&&l.sets.at(-1).r;return{w:0,reps:m?Math.min(40,m<20?m+1:m):p.goal==='dimagrimento'?15:8,lo:5,hi:40,sets:1,rest:0,why:m?tx('pages.engine.lastTimeMinutesKeepA', { minutes: m }):tx('pages.engine.aPaceAtWhichYou')}}
 let[lo,hi,rest]=RANGE[p.goal][e.c?'c':'i'];if(p.goal==='forza'&&(p.level===0||e.q!=='bilanciere')&&e.c)[lo,hi]=[6,8];
 if(e.u==='sec')[lo,hi]=[20,60];else if(e.u==='rip')[lo,hi]=e.rg||[8,20];
 let sets=energy===1?2:(p.level===2&&e.c&&energy===3?4:3);if(c){lo=c.lo;hi=c.hi;rest=c.rest;sets=energy===1?Math.max(1,c.sets-1):c.sets}const T=o=>({lo,hi,sets,rest,...o});const un=e.u==='sec'?tx('pages.engine.seconds'):tx('shared.reps');
 const H=exHistory(e.id,ss),L=H[0];
 if(!L){if(e.u!=='kg')return T({w:0,reps:lo,first:1,why:tx('pages.engine.firstTimeStopWhenYour')});
  const w=Math.max(e.inc,Math.floor(p.kg*e.w*[.55,.9,1.2][p.level]*(p.sex==='f'?.65:1)*.85/e.inc)*e.inc);
  return T({w,reps:Math.min(hi,lo+1),first:1,why:tx('pages.engine.aCautiousEstimateForThe')})}
 const cnt={};L.sets.forEach(s=>cnt[s.w]=(cnt[s.w]||0)+1);const w=+Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]||b-a)[0];
 const at=L.sets.filter(s=>s.w===w),mn=Math.min(...at.map(s=>s.r)),rir=at.reduce((a,s)=>a+(s.rir??2),0)/at.length,gap=(now-L.t)/DAY;
 const txt=tx('pages.engine.lastTime', { weight: e.u==='kg'?kg(w)+' kg × ':'', reps: at.map(s=>s.r).join(', ') });
 if(e.u!=='kg'){const st=e.u==='sec'?5:1;
  if(gap>21)return T({w,reps:Math.max(lo,Math.round(mn*.8)),why:tx('pages.engine.startLighterDaysHavePassed', { days: Math.round(gap) })});
  if(rir<.5)return T({w,reps:mn,why:tx('pages.engine.sameTargetMaxedOut', { last: txt })});
  return T({w,reps:Math.min(hi,mn+st),why:`+${st} ${un}: ${txt}.`})}
 const dn=k=>Math.max(e.inc,Math.min(rnd(w*k,e.inc),w-e.inc)),lower=k=>w<=e.inc?w:dn(k);
 if(L.pain)return T({w:lower(.8),reps:lo,why:tx('pages.engine.startLighterYouReportedDiscomfort')});
 if(gap>21)return T({w:lower(.85),reps:lo,why:tx('pages.engine.reducedBy15DaysOff', { days: Math.round(gap) })});
 const best=H.slice(0,3).map(h=>Math.max(...h.sets.map(e1)));
 if(best.length===3&&best[0]<best[1]*.97&&best[1]<best[2]*.97){sets=Math.min(sets,2);return T({w:lower(.9),reps:Math.min(hi,lo+1),why:tx('pages.engine.deloadTwoDropsInA')})}
 if(energy===1)return T({w:lower(.95),reps:lo,why:tx('pages.engine.lowEnergyTodayOneSet')});
 if(mn<lo)return T({w:lower(.95),reps:lo,why:tx('pages.engine.slightlyLessBelowThePlanned', { last: txt, min: lo })});
 if((mn>=hi&&rir>=1)||(rir>=3.5&&mn>=lo)){
  if(e.inc/w>.12&&mn<hi+2&&rir<3)return T({w,reps:mn+1,why:tx('pages.engine.oneMoreRepAddingKg', { kg: kg(e.inc) })});
  return T({w:w+e.inc,reps:lo,why:tx('pages.engine.kgWithInReserve', { kg: kg(e.inc), last: txt, reserve: kg(rir) })})}
 if(rir<.5)return T({w,reps:Math.min(mn,hi),why:tx('pages.engine.sameTargetMaxedOut', { last: txt })});
 return T({w,reps:Math.min(hi,mn+1),why:mn>=hi?tx('pages.engine.consolidate', { last: txt }):tx('pages.engine.oneMoreRep', { last: txt })})}
// Dopo ogni serie: cosa fare nella prossima
function adapt(e,tg,set,prev=[]){const n={w:set.w,reps:tg.reps,msg:''};
 if(e.u!=='kg'){if(set.rir===0){n.reps=Math.max(e.u==='sec'?15:5,Math.round(set.r*.85));n.msg=tx('pages.engine.youWereMaxedOutShortening')}else if(set.rir>=4){n.reps=set.r+(e.u==='sec'?10:3);n.msg=tx('pages.engine.easyExtendingTheNextSet')}else n.msg=tx('pages.engine.goodSameTarget');return n}
 if(tg.fix){n.msg=set.r<tg.lo?tx('pages.engine.belowThePlannedRestWell', { min: tg.lo }):set.rir>=4?tx('pages.engine.easyTellYourTrainerThey'):tx('pages.engine.goodSameWeight');return n}
 const hard=prev.some(x=>x.w>set.w&&(x.rir===0||x.r<tg.lo));
 if(set.rir>=4&&set.r>=tg.lo&&!hard){const k=tg.first?2:1,cap=Math.max(e.inc,set.w*.2);n.w=set.w+(e.inc*k<=cap?e.inc*k:e.inc);n.msg=tx('pages.engine.tooLightGoingUpTo', { kg: kg(n.w) })}
 else if(set.rir===0&&set.r>=tg.lo){n.reps=Math.max(tg.lo,set.r-1);n.msg=tx('pages.engine.youWereMaxedOutSame', { reps: n.reps })}
 else if(set.r<tg.lo){const w=set.w<=e.inc?set.w:Math.max(e.inc,Math.min(set.w-e.inc,rnd(set.w*.93,e.inc)));n.w=w;n.msg=w<set.w?tx('pages.engine.tooHeavyGoingDownTo', { kg: kg(w) }):tx('pages.engine.youreAlreadyAtTheMinimum');if(w===set.w)n.reps=Math.max(5,set.r-1)}
 else n.msg=set.rir<=2?tx('pages.engine.rightWeightKeepGoing'):tx('pages.engine.goodReserveKeepTheWeight');
 return n}
const secs=t=>t.sets*(40+t.rest)+80;
const FOC={full:Object.keys(MUS),upper:['petto','dorso','spalle','bicipiti','tricipiti','addome'],lower:['quadricipiti','femorali','glutei','adduttori','polpacci','addome','lombari'],push:['petto','spalle','tricipiti'],pull:['dorso','bicipiti','lombari','addome'],legs:['quadricipiti','femorali','glutei','polpacci','adduttori']};
const FNAME=txEnum('Focus',['full','upper','lower','push','pull','legs']);
// I titoli automatici si salvano come id e si traducono qui; le sedute vecchie hanno ancora il titolo in italiano
const OLDT={'Tutto il corpo':'full','Parte alta':'upper','Parte bassa':'lower',Spinta:'push',Tirata:'pull',Gambe:'legs','Allenamento libero':'free',Allenamento:'workout'};
const titleTxt=t=>{const k=Object.hasOwn(OLDT,t)?OLDT[t]:t;return['free','workout'].includes(k)?tx('enums.SessionTitle.'+k):Object.hasOwn(FNAME,k)?FNAME[k]:t};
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
 const why=[];if(last===null)why.push(tx('pages.engine.firstSessionCautiousWeightsThen'));else if(last>10)why.push(tx('pages.engine.backAfterDaysIStart', { days: last }));
 if(tired.length)why.push(tx('pages.engine.lettingTheseRest', { muscles: tired.map(m=>MUS[m].toLowerCase()).join(', ') }));
 if(energy===1)why.push(tx('pages.engine.lowEnergyFewerSetsAnd'));
 const dow=(new Date(now).getDay()+6)%7,miss=p.days-wk-(7-dow);if(last!==null&&miss>0&&wk<p.days)why.push(tx('pages.engine.shortWeekIFocusOn'));
 if(lastS[0]&&now-lastS[0].start<12*36e5)why.unshift(tx('pages.engine.youveAlreadyTrainedTodayBetter'));
 else if(wk>=p.days)why.unshift(tx('pages.engine.youveAlreadyDoneThisWeeks', { count: p.days }));
 if(!why.length&&top.length)why.push(tx('pages.engine.priorityToRecoveredAndBehind', { muscles: top.map(m=>MUS[m].toLowerCase()).join(', ') }));
 return{focus:f,title:o.muscles&&o.muscles.length?o.muscles.map(m=>MUS[m]).join(` ${tx('shared.and')} `):f,items:out,why,rec,mins:estMins(out)}}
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
// Profilo, misure e controllo dei dati che arrivano da file o da altre persone
const blank=()=>({goal:'massa',level:0,days:3,min:60,kg:'',sex:'',eq:Object.keys(EQ),lim:[],focus:[],off:[],fav:[]});
const GO=txEnum('Goal',['massa','forza','dimagrimento','salute']),LV=[0,1,2].map(l=>tx('enums.Level.'+l));
const BF=Object.entries(txEnum('Measure',['kg','vita','petto','braccio','coscia']));
const okId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v),nn=(v,m=1e4)=>{v=+v;return isFinite(v)&&v>=0?Math.min(v,m):0},only=(a,o)=>Array.isArray(a)?a.filter(x=>typeof x==='string'&&Object.hasOwn(o,x)):[];
const cleanItems=s=>s.items.filter(i=>i&&Object.hasOwn(BY,i.ex)&&Array.isArray(i.sets)).map(i=>({ex:i.ex,sets:i.sets.filter(x=>x&&nn(x.r)>0).map(x=>({w:nn(x.w,999),r:nn(x.r,999),rir:x.rir==null?null:nn(x.rir,4),t:nn(x.t,1e14),...(x.pw==null?{}:{pw:nn(x.pw,999),pr:nn(x.pr,999)}),...(BY[i.ex].cx&&x.x?{x:Object.fromEntries(BY[i.ex].cx.filter(c=>x.x[c[0]]!=null).map(c=>[c[0],nn(x.x[c[0]],999)]))}:{})})),
  tgt:{w:nn(i.tgt?.w,999),reps:nn(i.tgt?.reps,999),sets:nn(i.tgt?.sets,20),rest:nn(i.tgt?.rest,600),lo:nn(i.tgt?.lo,999),hi:nn(i.tgt?.hi,999)},...(okId(i.ss)?{ss:i.ss}:{}),...(i.pain?{pain:true}:{}),...(i.skip?{skip:true}:{}),...(i.note?{note:String(i.note).slice(0,300)}:{})}));
// Seduta ancora in corso, come la vede il trainer
function cleanLive(s){if(!s||s.done!==false||!okId(s.id)||!(+s.start>0)||!Array.isArray(s.items))return null;const items=cleanItems(s),c=s.items[s.cur];const cur=Math.max(0,items.findIndex(i=>i.ex===c?.ex));
 return{id:s.id,start:+s.start,title:String(s.title||'workout').slice(0,80),cur,items,next:c?.nx?{w:nn(c.nx.w,999),r:nn(c.nx.r,999)}:null,rest:+s.rest?.end>0?+s.rest.end:0}}
function cleanSes(s){if(!s||!okId(s.id)||!(+s.start>0)||!Array.isArray(s.items))return null;
 const items=cleanItems(s).filter(i=>i.sets.length||i.pain);
 return items.length?{id:s.id,start:+s.start,end:nn(s.end,1e14)||+s.start+36e5,done:true,title:String(s.title||'workout').slice(0,80),...(okId(s.day)?{day:s.day,cp:only(s.cp,BY)}:{}),min:nn(s.min,300),energy:nn(s.energy,3)||2,items}:null}
function cleanPro(p){if(!p||!Object.hasOwn(GO,p.goal)||![0,1,2].includes(p.level)||!(p.kg>=30&&p.kg<=300))return null;const nums=o=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>Object.hasOwn(BY,k)));
 return{...blank(),goal:p.goal,level:p.level,days:Math.max(2,nn(p.days,6)),min:Math.max(20,nn(p.min,90)),kg:+p.kg,sex:['m','f'].includes(p.sex)?p.sex:'',eq:only(p.eq,EQ),lim:only(p.lim,LIM),focus:only(p.focus,MUS),off:only(p.off,BY),fav:only(p.fav,BY),wd:Array.isArray(p.wd)?[...new Set(p.wd.filter(x=>Number.isInteger(x)&&x>=0&&x<7))]:[],
  rests:Object.fromEntries(Object.entries(nums(p.rests)).map(([k,v])=>[k,Math.max(15,nn(v,300))])),loads:Object.fromEntries(Object.entries(nums(p.loads)).map(([k,v])=>[k,{w:nn(v?.w,999),reps:nn(v?.reps,600)||1,sets:nn(v?.sets,10)||1,t:nn(v?.t,1e14)}]))}}
const cleanBody=x=>{if(!x||!okId(x.id)||!(+x.t>0))return null;const m={id:x.id,t:+x.t};for(const[k]of BF)if(nn(x[k]))m[k]=nn(x[k],400);return m};
// Mese: una riga per settimana, con quante sedute sull'obiettivo. info(giorno) dice cosa c'è in quel giorno
function monthGrid(m,info,goal){const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),t=key(new Date()),M=m.getMonth();let d=new Date(m.getFullYear(),M,1-(m.getDay()+6)%7,12),h='LMMGVSD'.split('').map(x=>`<b>${x}</b>`).join('')+'<b></b>';
 do{let n=0;for(let i=0;i<7;i++){const k=key(d),o=info(k);n+=o.done||0;h+=d.getMonth()===M?`<button data-a="cd" data-v="${k}" class="${o.done?'dn':o.sel?'sl':o.plan?'pl':''} ${k===t?'td':''}" aria-pressed="${!!o.sel}" aria-label="${d.getDate()}${o.done?tx('pages.engine.workoutDone'):o.plan?tx('pages.engine.planned'):''}">${d.getDate()}</button>`:'<i></i>';d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1,12)}h+=`<em class="${goal&&n>=goal?'ok':''}">${goal?`${n}/${goal}`:n}</em>`}while(d.getMonth()===M);return`<div class="cal">${h}</div>`}
// Scheda del trainer, ripulita: solo esercizi conosciuti e valori possibili
function cleanProg(v){if(!v||v.del||!Array.isArray(v.days))return null;const at=nn(v.at,1e14);
 const days=v.days.filter(d=>d&&okId(d.id)&&Array.isArray(d.items)).map(d=>({id:d.id,name:String(d.name||tx('shared.workout')).slice(0,40),items:fixSS(d.items.filter(i=>i&&Object.hasOwn(BY,i.ex)).map(i=>{const lo=Math.max(1,nn(i.lo,600));return{ex:i.ex,sets:Math.max(1,nn(i.sets,10)),lo,hi:Math.max(lo,nn(i.hi,600)),rest:nn(i.rest,600),w:i.w==null?null:nn(i.w,999),note:String(i.note||'').slice(0,300),at,...(okId(i.ss)?{ss:i.ss}:{})}}))})).filter(d=>d.items.length);
 return{by:String(v.by||'').slice(0,40),at,note:String(v.note||'').slice(0,600),off:only(v.off,BY),days}}
// Giorno della scheda: quello dopo l'ultimo svolto
function nextDay(pg,ss){const l=[...ss].sort((a,b)=>b.start-a.start).find(s=>pg.days.some(d=>d.id===s.day));return pg.days[l?(pg.days.findIndex(d=>d.id===l.day)+1)%pg.days.length:0]}
function coachPlan(pg,day,p,ss,now,o={}){const no=day.items.filter(i=>BY[i.ex].no.some(x=>(o.avoid||[]).includes(x)));
 const items=fixSS(day.items.filter(i=>!no.includes(i)).map(i=>({ex:i.ex,sets:[],tgt:target(BY[i.ex],p,ss,now,o.energy||2,i),...(i.ss?{ss:i.ss}:{}),...(i.note?{cn:i.note}:{})})));
 for(const i of items)if(i.ss)i.tgt.sets=Math.max(...items.filter(x=>x.ss===i.ss).map(x=>x.tgt.sets));
 const why=[],last=ss.reduce((a,s)=>Math.max(a,s.start),0);if(now-last<12*36e5)why.push(tx('pages.engine.youveAlreadyTrainedTodayBetterTo'));if(pg.note)why.push(pg.note);if(no.length)why.push(tx('pages.engine.removedBecauseOfTodaysDiscomfort', { exercises: no.map(i=>BY[i.ex].n).join(', ') }));
 return{title:day.name,items,why,coach:1,mins:estMins(items)}}
if(typeof module!=='undefined')module.exports={plan,target,adapt,recovery,weekSets,weekTarget,alternatives,record,volume,exHistory,weekStart,nSets,usable,estMins,pairUp,fixSS,cleanLive,cleanProg,nextDay,coachPlan,ban};

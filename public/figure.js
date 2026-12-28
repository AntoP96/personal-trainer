// Figura animata: scheletro con lunghezze fisse; gomiti e ginocchia si piegano solo nel verso anatomico.
const L={t:56,ua:34,fa:31,th:46,sh:46},R=a=>a*Math.PI/180,go=(p,a,l)=>[p[0]+l*Math.cos(R(a)),p[1]+l*Math.sin(R(a))];
const rot=(x,y,a)=>[x*Math.cos(R(a))-y*Math.sin(R(a)),x*Math.sin(R(a))+y*Math.cos(R(a))],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function ik(a,b,l1,l2,s){let dx=b[0]-a[0],dy=b[1]-a[1];const d=Math.hypot(dx,dy)||1,k=Math.max(Math.min(d,l1+l2-.05),Math.abs(l1-l2)+.5);dx/=d;dy/=d;
 const x=(l1*l1-l2*l2+k*k)/(2*k),h=Math.sqrt(Math.max(0,l1*l1-x*x));return[[a[0]+dx*x-dy*h*s,a[1]+dy*x+dx*h*s],[a[0]+dx*k,a[1]+dy*k]]}
const mix=(a,b,t)=>{const o={};for(const k in{...a,...b}){const p=a[k]??(k==='c'||k==='sh'||k==='lean'?0:b[k]),q=b[k]??(k==='c'||k==='sh'||k==='lean'?0:a[k]);o[k]=Array.isArray(p)?p.map((v,i)=>v+(q[i]-v)*t):typeof p==='number'?p+(q-p)*t:p}return o};
// calcola tutte le articolazioni (vista laterale)
function solve(e,t,bad){let q=mix(bad?e.badA:e.A,bad?e.badB:e.B,e.cyc?0:t);const J={q};
 if(e.cyc==='walk'){const st=p=>{p=(p+1)%1;const f=p<.55?[164-52*p/.55,198,p<.12?-16+16*p/.12:p>.38?(p-.38)/.17*32:0]:(k=>[112+52*k,198-Math.sin(Math.PI*k)*15,32-48*k])((p-.55)/.45);f[1]-=f[2]>0?f[2]*.24:-f[2]*.1;if(e.slope){f[1]-=10+(f[0]-140)*e.slope;f[2]-=Math.atan(e.slope)*180/Math.PI}return f};const a=st(t),b=st(t+.5),w=Math.cos(2*Math.PI*t);
  q={...q,foot:[a[0],a[1]],fa:a[2],foot2:[b[0],b[1]],fa2:b[2],arm:[96+24*w,82+16*w],arm2:[96-24*w,82-16*w],h:[q.h[0],q.h[1]+1.5*Math.cos(4*Math.PI*t)]};if(q.hold){q.hand=q.hand2=q.hold;delete q.arm;delete q.arm2}}
 if(e.cyc==='run'){const K=q.long?[[178,192,-26],[146,198,0],[112,193,35],[98,170,72],[122,160,55],[166,172,-6]]:[[158,197,-6],[136,198,2],[114,193,34],[97,167,78],[116,157,60],[152,176,12]],n=K.length,st=p=>{const u=((p%1)+1)%1*n,i=Math.floor(u),f=u-i,P=j=>K[(i+j+n)%n];return[0,1,2].map(k=>{const[a,b,c,d]=[-1,0,1,2].map(j=>P(j)[k]);return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)})},a=st(t),b=st(t+.5),w=Math.cos(2*Math.PI*t);
  q={...q,foot:[a[0],Math.min(198,a[1])],fa:a[2],foot2:[b[0],Math.min(198,b[1])],fa2:b[2],arm:[97+38*w,8+34*w],arm2:[97-38*w,8-34*w],h:[q.h[0],q.h[1]-2.5*Math.cos(4*Math.PI*t)]}}
 if(e.cyc==='ell'){const c=p=>[138+25*Math.cos(2*Math.PI*p),179+8*Math.sin(2*Math.PI*p)],w=Math.cos(2*Math.PI*t);q={...q,foot:c(t),foot2:c(t+.5),fa:4+7*Math.sin(2*Math.PI*t),fa2:4-7*Math.sin(2*Math.PI*t),hand:[182-11*w,78],hand2:[182+11*w,78]}}
 if(e.cyc==='bike'){const c=(p)=>[142+15*Math.cos(2*Math.PI*p),172+15*Math.sin(2*Math.PI*p)];q={...q,foot:c(t),foot2:c(t+.5),fa:8+12*Math.sin(2*Math.PI*t),fa2:8-12*Math.sin(2*Math.PI*t)}}
 if(q.up){const r=rot(-14,-6,q.fa);q.h=[q.ball[0]+r[0]+1,q.ball[1]+r[1]-91.9]} // gambe tese: l'anca segue la caviglia
 const h=q.s?go(q.s,q.t+180,L.t):q.h,s=q.s||go(h,q.t,L.t);J.hip=h;J.sh=s;
 const bar=e.eq.bar==='hip'?go(go(h,q.t+90,18),q.t+180,5):e.eq.bar==='sh'?[s[0]-7,s[1]-6]:null;J.bar=bar;
 // gomito aperto di lato: percorre un arco attorno alla spalla
 if(q.el){const[pa,pb]=bad?[e.badA,e.badB]:[e.A,e.B],pol=p=>{const o=go(p.h,p.t,L.t);return[dist(o,p.el),Math.atan2(p.el[1]-o[1],p.el[0]-o[0])*180/Math.PI]},u=pol(pa),v=pol(pb);q.el=go(s,u[1]+(v[1]-u[1])*t,(u[0]+(v[0]-u[0])*t)*(1-.45*Math.sin(Math.PI*t)))}
 if(q.x){q.arm=[q.t+158,q.t+22]}
 if(q.x2){const a=q.t+58+(q.hd||0)*.7;q.arm=[a,a-130]} // mani alle tempie
 const arm=(H,a)=>a?(el=>[el,go(el,a[1],L.fa)])(go(s,a[0],L.ua)):ik(s,H==='bar'?bar:H,L.ua,L.fa,1);
 [J.el,J.hand]=q.el?[q.el,q.hand]:arm(q.hand,q.arm);if(q.el){const k=dist(q.el,q.hand)>L.fa?L.fa/dist(q.el,q.hand):1;J.hand=[q.el[0]+(q.hand[0]-q.el[0])*k,q.el[1]+(q.hand[1]-q.el[1])*k]}
 let fa=q.fa;let F=q.foot;if(q.ball)F=(r=>[q.ball[0]+r[0],q.ball[1]+r[1]])(rot(-14,-6,fa));
 const leg=(F,a)=>a?(k=>[k,go(k,a[1],L.sh)])(go(h,a[0],L.th)):ik(h,F,L.th,L.sh,-1);
 [J.knee,J.foot]=leg(F,q.leg);J.F=F;J.fa=fa??(q.leg?q.leg[1]-80:0);
 J.far={leg:q.foot2||q.leg2?leg(q.foot2,q.leg2):null,arm:q.hand2||q.arm2?arm(q.hand2,q.arm2):null,fa:q.fa2??(q.leg2?q.leg2[1]-80:J.fa)};
 const n=[(h[0]+s[0])/2,(h[1]+s[1])/2],c=q.c||0;J.ctl=go(n,q.t-90,c*2);J.mid=go(n,q.t-90,c);
 J.head=go(s,q.t+(q.hd??0)+(c>0?c*1.5:0),22);return J}
const f1=v=>v.toFixed(1),pt=p=>f1(p[0])+' '+f1(p[1]);
const ln=(ps,c,w)=>`<path d="M${ps.map(pt).join('L')}" class="ln ${c}" stroke-width="${w}"/>`;
const ci=(p,r,c)=>`<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" class="${c}"/>`;
// segmento rastremato fra due cerchi
function limb(a,b,r1,r2,c){const A=Math.atan2(b[1]-a[1],b[0]-a[0]),d=dist(a,b);if(d<Math.abs(r1-r2)+1)return ci(d<1||r1>r2?a:b,Math.max(r1,r2),'fl '+c);const k=Math.acos((r1-r2)/d),p=(o,r,g)=>[o[0]+r*Math.cos(g),o[1]+r*Math.sin(g)];
 return`<path d="M${pt(p(a,r1,A+k))}A${r1} ${r1} 0 1 1 ${pt(p(a,r1,A-k))}L${pt(p(b,r2,A-k))}A${r2} ${r2} 0 ${k>Math.PI/2?1:0} 1 ${pt(p(b,r2,A+k))}Z" class="fl ${c}"/>`}
function foot(a,fa,c){const P=(x,y)=>pt((r=>[a[0]+r[0],a[1]+r[1]])(rot(x,y,fa)));return`<path d="M${P(-6,-1)}Q${P(-9,6)} ${P(-5,6)}L${P(14,6)}Q${P(18,5)} ${P(15,2)}L${P(4,-4)}Z" class="fl ${c}"/>`}
const SEG={petto:'torso',dorso:'torso',addome:'torso',lombari:'torso',spalle:'ua',bicipiti:'ua',tricipiti:'ua',quadricipiti:'th',femorali:'th',glutei:'th',adduttori:'th',polpacci:'sh'};
const disc=(p,f)=>f?ci(p,20,'wt'):ci(p,20,'ring')+ci(p,12,'ring')+ci(p,3.5,'hole');
// perno della leva, equidistante dalle due posizioni della mano
function pivot(e){if(e.pv)return e.pv;const a=e.A.hand,b=e.B.hand,n=nrm(a,b),k=e.eq.swing;return e.pv=[(a[0]+b[0])/2+k*n[0],(a[1]+b[1])/2+k*n[1]]}
function nrm(a,b){const d=dist(a,b);let n=[-(b[1]-a[1])/d,(b[0]-a[0])/d];const vert=Math.abs(b[1]-a[1])>Math.abs(b[0]-a[0]);if(vert?n[0]<0:n[1]<0)n=[-n[0],-n[1]];return n}
function figure(e,t,bad){const E=e.eq,hot=SEG[e.m],k=s=>s===hot?'hot':'body';let bg='',fg='',J={};
 for(const f of E.frame||[])bg+=ln([[f[0],f[1]],[f[2],f[3]]],'frame',5);
 if(E.stack){const x=E.stack;bg+=`<rect x="${x-13}" y="112" width="26" height="92" rx="2" class="rackbox"/>`;for(let i=0;i<7;i++){const up=i<4&&!e.cyc?t*24:0;bg+=`<rect x="${x-10}" y="${f1(138+i*9-up)}" width="20" height="7" rx="1.5" class="${i<4?'plate':'plateoff'}"/>`}}
 for(const f of E.pads||[])bg+=ln([[f[0],f[1]],[f[2],f[3]]],'pad',11);
 if(e.v==='f'){const q=mix(bad?e.badA:e.A,bad?e.badB:e.B,t),cx=160,hy=q.y,sy=hy-56+(q.sh||0),sc=cx+(q.lean||0);let legs='',arms='';
  if(E.fp)bg+=`<rect x="${cx-29}" y="${hy-70}" width="58" height="80" rx="10" class="padf"/><rect x="${cx-36}" y="${hy+4}" width="72" height="16" rx="7" class="padf"/>`+ln([[cx,hy+20],[cx,204]],'frame',7);
  for(const m of[-1,1]){const sh=[sc+m*19,sy+3],hp=[cx+m*9,hy];let el,ha;
   if(q.el){el=[sc+m*q.el[0],q.el[1]];ha=[sc+m*q.hand[0],q.hand[1]]}else{const g=(p,an,l)=>[p[0]+m*l*Math.cos(R(an)),p[1]+l*Math.sin(R(an))];el=g(sh,q.arm[0],L.ua);ha=g(el,q.arm[1],L.fa)}
   const kn=[cx+m*q.knee[0],q.knee[1]],fo=[cx+m*q.foot[0],q.foot[1]-4];
   if(E.fly){const top=[ha[0]+m*4,sy-34];bg+=ln([[cx+m*12,sy-52],[top[0],sy-52],[ha[0]+m*4,ha[1]+10]],'frame',5)}
   if(E.fx){const p=[cx+m*E.fx[0],E.fx[1]];bg+=ln([ha,p],'cable',2)+ci(p,4,'hub')}if(E.fc)bg+=ln([ha,E.fc],'cable',2)+(m===1?ci(E.fc,5,'hub'):'');
   if(E.fly&&m===1)bg+=ln([[cx-14,sy-52],[cx+14,sy-52]],'frame',5);
   legs+=limb(kn,fo,7,4.8,k('sh'))+`<path d="M${pt([fo[0]-5,fo[1]])}L${pt([fo[0]+5,fo[1]])}L${pt([fo[0]+m*4+6,fo[1]+9])}L${pt([fo[0]+m*4-6,fo[1]+9])}Z" class="fl body"/>`+limb(hp,kn,9.5,7.4,k('th'));
   arms+=limb(sh,el,7,5.4,k('ua'))+limb(el,ha,5.2,4,'body')+ci(ha,4.8,'fl body');
   if(E.db)arms+=ci(ha,8,'wt')+ci(ha,3,'hole');if(E.fly||E.fx||E.fc)arms+=ln([[ha[0],ha[1]-7],[ha[0],ha[1]+7]],'grip',5);
   if(E.kp)fg+=ln([[kn[0]+m*12,kn[1]-10],[kn[0]+m*12,kn[1]+12]],'pad',8);if(E.ki)fg+=ln([[kn[0]-m*(kn[0]===cx?0:9.5),kn[1]-10],[kn[0]-m*9.5,kn[1]+12]],'pad',5);
   if(m===1)J={sh,el,hand:ha,hip:hp,knee:kn,foot:fo}}
  const tor=`<path d="M${sc-21} ${sy-4}Q${sc} ${sy-9} ${sc+21} ${sy-4}Q${sc+24} ${sy+6} ${sc+18} ${sy+14}L${cx+13} ${hy+4}Q${cx} ${hy+9} ${cx-13} ${hy+4}L${sc-18} ${sy+14}Q${sc-24} ${sy+6} ${sc-21} ${sy-4}Z" class="fl ${k('torso')}"/>`,hd=limb([sc,sy-3],[sc,sy-14+(q.sh?-q.sh*.6:0)],5.5,5,'body')+ci([sc,sy-24-(q.sh||0)*.6],10.5,'fl body');
  bg+=E.rear?legs+arms+tor+hd:legs+tor+hd+arms;if(E.rear)bg+=`<text x="60" y="198" class="vw">${tx('pages.exercise.rearView')}</text>`;
 }else{J=solve(e,t,bad);const{q,hip:h,sh:s,el,hand:ha,knee:kn,foot:fo,fa}=J;
  if(E.swing){const p=pivot(e);bg+=ln([p,ha],'frame',5)+ci(p,5,'hub')}
  if(E.tw){const p=pivot(e),d=dist(p,ha),w=[ha[0]+(ha[0]-p[0])/d*22,ha[1]+(ha[1]-p[1])/d*22];bg+=ln([ha,w],'frame',5)+ci(w,15,'wt')+ci(w,4,'hole')}
  if(E.fcab)bg+=ln([fo,E.fcab],'cable',2)+ci(E.fcab,5,'hub');
  if(E.fore)bg+=ln([el,ha],'frame',13);
  if(E.cable)bg+=ln([ha,...E.cable,...(E.cable.length>1&&E.stack?[[E.stack,136-t*24]]:[])],'cable',2)+E.cable.map(c=>ci(c,4,'hub')).join('');
  if(E.back)bg+=ln([go(go(h,q.t-90,16),q.t+180,6),go(go(s,q.t-90,16),q.t,20)],'pad',11);
  if(E.wheel)bg+=`<circle cx="${E.wheel[0]}" cy="${E.wheel[1]}" r="24" class="ln frame" stroke-width="6"/>`;
  if(E.bar&&J.bar)bg+=disc(J.bar,1);if(E.bar==='hand')bg+=disc(ha,1);
  if(E.sled){const a=go(fo,-45,12);bg+=ln([go(a,45,20),go(a,-135,24)],'pad',9);const w=go(a,-45,19);bg+=ln([a,w],'frame',6)+ci(w,17,'wt')+ci(w,4,'hole')}
  if(E.shin)bg+=ln([kn,fo],'frame',5);
  const f=J.far,fl=f.leg||[[kn[0]+3,kn[1]-2],[fo[0]+4,fo[1]-1]],fr=f.arm||[[el[0]+3,el[1]-2],[ha[0]+3,ha[1]-1]];
  bg+=foot(fl[1],f.fa??fa,'far')+limb(fl[0],fl[1],7,4.8,'far')+limb(h,fl[0],10,7.4,'far')+limb(s,fr[0],7,5.4,'far')+limb(fr[0],fr[1],5.2,4,'far');
  if(e.cyc==='bike'){const c=[142,178],a=[fo[0]+3,fo[1]+6],b=[fl[1][0]+3,fl[1][1]+6];bg+=ln([a,c,b],'frame',4)+ci(c,7,'hub')}
  if(e.cyc==='ell')for(const[f,H]of[[fl[1],fr[1]],[fo,ha]]){const k=[192-(H[0]-182)*.75,168];bg+=ln([[H[0],H[1]-10],H,[192,128],k],'frame',4)+ln([[f[0]-14,f[1]+9],[f[0]+18,f[1]+9],k],'frame',5)}
  const tp=`M${pt(h)}Q${pt(J.ctl)} ${pt(s)}`,nk=limb(s,J.head,6,5.5,'body');
  fg+=nk+ci(J.head,10.5,'fl body')+`<path d="${tp}" class="ln rim" stroke-width="23.5"/><path d="${tp}" class="ln ${k('torso')}" stroke-width="21"/>`;
  fg+=foot(fo,fa,'body')+limb(kn,fo,7,4.8,k('sh'))+limb(h,kn,10,7.4,k('th'));
  if(E.yoke)bg+=ln([[216,204],[216,s[1]-12],[s[0]+12,s[1]-12]],'frame',5)+ln([[s[0]-13,s[1]-12],[s[0]+15,s[1]-12]],'pad',9);
  if(E.kneepad)fg+=ln([[kn[0]-24,kn[1]-15],[kn[0]-2,kn[1]-14]],'pad',9)+ln([[kn[0]-12,kn[1]-16],[kn[0]-10,kn[1]-30]],'frame',4);
  if(E.bar&&J.bar)fg+=disc(J.bar);if(E.bar==='hand')fg+=disc(ha);
  if(E.db===2)fg+=ln([[ha[0]+3,ha[1]-9],[ha[0]+3,ha[1]+15]],'dbl',9);
  fg+=limb(s,el,7,5.4,k('ua'))+limb(el,ha,5.2,4,'body');
  if(E.db===3)fg+=ln([[ha[0]+4,ha[1]-15],[ha[0]+4,ha[1]+15]],'dbo',10)+ln([[ha[0]+4,ha[1]-15],[ha[0]+4,ha[1]+15]],'dbl',7);
  if(E.db===4){const a=Math.atan2(ha[1]-el[1],ha[0]-el[0])*180/Math.PI+90,p=go(ha,a,11),r=go(ha,a,-11);fg+=ln([p,r],'dbo',5)+[p,r].map(x=>ln([go(x,a+90,5),go(x,a+90,-5)],'dbo',9)+ln([go(x,a+90,5),go(x,a+90,-5)],'dbl',6.5)).join('')}
  if(E.ez)fg+=ci(ha,13,'wt')+ci(ha,3.5,'hole');
  if(E.db===1)fg+=ci(ha,8.5,'wt')+ci(ha,3,'hole');else fg+=ci(ha,4.8,'fl body');
  if(E.swing||E.cable||E.fore)fg+=ci(ha,4,'wt');
  if(E.roll){const a=Math.atan2(fo[1]-kn[1],fo[0]-kn[0])*180/Math.PI,r=go(go(fo,a+180,6),a-90*E.roll,13);fg+=ci(r,8,'padc')}
  if(E.heel){fg+=ci(go(go(fo,136+180,8),-134,13),7,'padc');bg+=ln([go(go(fo,136,9),46,-8),go(go(fo,136,9),46,18)],'pad',6)}
 }
 let er='';if(bad&&J[e.bad.j]){const j=J[e.bad.j];er=ci(j,19,'alarm')}
 return`<path d="M-300 206.5H700" class="ln floor" stroke-width="3"/>${bg}${fg}${er}`}
// inquadratura stretta sull'esercizio
function vb(e){if(e.vb)return e.vb;let y=999,x0=999,x1=0;const add=(p,r)=>{y=Math.min(y,p[1]-r);x0=Math.min(x0,p[0]-r);x1=Math.max(x1,p[0]+r)};
 for(const b of[0,1])for(let i=0;i<=8;i++){if(e.v==='f'){const q=mix(b?e.badA:e.A,b?e.badB:e.B,i/8),sy=q.y-56;add([160,sy-24],14);add([76,sy],8);add([244,sy],8);if(q.hand)add([160,q.hand[1]],12);if(e.eq.fly)add([160,sy-54],6);if(q.arm&&q.arm[1]<0)add([160,sy+3+34*Math.sin(R(q.arm[0]))+31*Math.sin(R(q.arm[1]))],12)}
  else{const J=solve(e,i/8,b);for(const k of['hip','sh','el','knee','foot'])add(J[k],12);add(J.head,13);add(J.hand,e.eq.bar==='hand'||e.eq.db===3?22:10);if(J.bar)add(J.bar,22);if(e.eq.sled)add(go(J.foot,-45,31),18);if(J.far.leg)add(J.far.leg[1],14);if(e.eq.tw)add([J.hand[0]+17,J.hand[1]+8],16)}}
 for(const f of[...(e.eq.frame||[]),...(e.eq.pads||[])]){add([f[0],f[1]],7);add([f[2],f[3]],7)}for(const c of e.eq.cable||[])add(c,6);if(e.eq.wheel)add(e.eq.wheel,27);if(e.eq.stack)add([e.eq.stack,124],14);
 y=Math.min(y,90);let w=x1-x0+8,h=211-y;x0-=4;if(w<h*1.15){x0-=(h*1.15-w)/2;w=h*1.15}return e.vb=[x0,y,w,h].map(Math.round).join(' ')}
const VB='0 -34 320 250';
function still(e,t=e.cyc?.06:1){return`<svg viewBox="${vb(e)}" class="fig" aria-hidden="true">${figure(e,t,false)}</svg>`}
// tempo: 1,1 s spinta, 0,4 s tenuta, 2,2 s ritorno, 0,4 s pausa
function phase(ms){const c=ms%4100;const s=x=>x*x*(3-2*x);if(c<1100)return[s(c/1100),0];if(c<1500)return[1,0];if(c<3700)return[1-s((c-1500)/2200),1];return[0,1]}
function bodyMap(col){const S='class="sil"',e=(m,x,y,rx,ry,ox=0)=>[x,100-x].map(X=>`<ellipse cx="${X+ox}" cy="${y}" rx="${rx}" ry="${ry}" style="fill:${col(m)}"/>`).join('');
 const sil=o=>`<g transform="translate(${o})"><circle cx="50" cy="16" r="10" ${S}/><path d="M34 34Q50 28 66 34L62 92H38Z" ${S} stroke-width="12"/><path d="M28 42L22 72L20 100M72 42L78 72L80 100M42 98L41 142L41 184M58 98L59 142L59 184" ${S} stroke-width="13" fill="none"/></g>`;
 return`<svg viewBox="0 0 220 196" class="map" role="img" aria-label="${tx('pages.exercise.muscleMapFrontAndBack')}">${sil(0)}${sil(110)}
 ${e('petto',41,48,8.5,7)}${e('spalle',29,41,6,6.5)}${e('bicipiti',25,60,4.5,9)}<rect x="42" y="60" width="16" height="30" rx="6" style="fill:${col('addome')}"/>${e('quadricipiti',40,120,5.5,19)}${e('adduttori',46.5,107,2.6,10)}
 ${e('dorso',42,56,7.5,14,110)}${e('spalle',29,41,6,6.5,110)}${e('tricipiti',25,60,4.5,9,110)}<rect x="154" y="74" width="12" height="13" rx="4" style="fill:${col('lombari')}"/>${e('glutei',42,97,7,7,110)}${e('femorali',41,124,5.5,16,110)}${e('polpacci',41,160,5,13,110)}</svg>`}

if(typeof module!=='undefined')module.exports={solve,figure,vb,L,dist,pivot};

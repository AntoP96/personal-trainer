// Dati: copia sul telefono + archivio online privato. Ogni seduta è un documento.
const Store=(()=>{const KEY='pt-v1';let d={uid:null,profile:null,sessions:{},body:{},dirty:{},dead:{},opts:{},chat:[]};
 try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&x.sessions)d={...d,...x}}catch{}
 let db=null,base='',status='local',busy=false,cb=()=>{},ready={},timer;
 const st=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort((a,b)=>a[0]<b[0]?-1:1)):x);
 const saveLocal=()=>{try{localStorage.setItem(KEY,JSON.stringify(d))}catch{}};
 const mark=(k)=>{d.dirty[k]=(d.dirty[k]||0)+1;saveLocal();clearTimeout(timer);timer=setTimeout(push,400)};
 const ref=k=>{const[t,id]=k.split('/');return t==='profile'?db.doc(base+'/profile'):db.doc(base+'/lists/'+t+'/'+id)};
 async function push(){if(!db||busy||!ready.all)return;busy=true;let bad=null; /* un documento rifiutato non ferma gli altri */
  try{for(const k of Object.keys(d.dirty)){const n=d.dirty[k],[t,id]=k.split('/');const v=t==='profile'?d.profile:d[t][id];
    try{if(v)await ref(k).set(JSON.parse(JSON.stringify(v)));else if(t==='profile')await ref(k).delete();else await ref(k).set({id,del:Date.now()})}catch(e){if(!['invalid_argument','quota_exceeded'].includes(e?.code))throw e;bad=e;continue} /* segno di eliminazione, letto dagli altri dispositivi */
    if(d.dirty[k]===n){delete d.dirty[k];if(!v)delete d.dead[k]}saveLocal()}
   if(bad)throw bad;set('ok')}catch(e){set(e&&e.code==='quota_exceeded'?'full':'wait')}busy=false;cb('sync');
  if(Object.keys(d.dirty).length&&status==='ok')push()}
 const set=s=>{if(s!==status){status=s;cb('status')}};
 function listen(){let got=0;const seen=k=>{ready[k]=1;if(ready.profile&&ready.sessions&&ready.body&&!ready.all){ready.all=1;clearTimeout(t0);set('ok');push()}};
  const t0=setTimeout(()=>{if(!ready.all)set('wait')},10000);const bad=()=>set('wait');
  db.doc(base+'/profile').onSnapshot(s=>{if(s.exists&&!d.dirty['profile/x']&&st(s.data())!==st(d.profile)){d.profile=structuredClone(s.data());saveLocal();cb('data')}
   if(!s.metadata.fromCache){if(!s.exists&&d.profile&&!d.dirty['profile/x'])d.dirty['profile/x']=1;seen('profile')}},bad);
  db.doc(base+'/program').onSnapshot(s=>{const v=s.exists&&!s.data().del?s.data():null;if(st(v)!==st(d.program||null)){d.program=v&&structuredClone(v);saveLocal();cb('data')}},()=>{});
  for(const t of['sessions','body'])db.collection(base+'/lists/'+t).onSnapshot(q=>{let ch=false;const ids=new Set();
   for(const x of q.docs){ids.add(x.id);const k=t+'/'+x.id;if(d.dirty[k]||d.dead[k])continue;const v=x.data();if(t==='sessions'&&!v.del&&!(v.id===x.id&&+v.start>0&&Array.isArray(v.items)&&v.items.every(i=>i&&Array.isArray(i.sets)&&BY[i.ex])))continue;if(v.del){if(d[t][x.id]){delete d[t][x.id];ch=true}continue}if(st(v)!==st(d[t][x.id])){d[t][x.id]=structuredClone(v);ch=true}}
   if(!q.metadata.fromCache){ // manca online ma non è stato eliminato: la copia locale è buona, si ricarica
    let up=0;for(const id in d[t])if(!ids.has(id)&&!d.dirty[t+'/'+id]){d.dirty[t+'/'+id]=1;up=1}seen(t);if(up){saveLocal();clearTimeout(timer);timer=setTimeout(push,400)}}
   if(ch){saveLocal();cb('data')}},bad)}
 async function connect(){try{if(!self.claude||!claude.use)return cb('noauth');const[u,b]=await Promise.all([claude.use('user'),claude.use('db')]);const id=u&&await u.id();if(!b||!id)return cb('noauth');
   if(d.uid&&d.uid!==id){d={uid:id,profile:null,sessions:{},body:{},dirty:{},dead:{},opts:{},chat:[]};cb('data')}
   if(!d.uid){for(const s in d.sessions)d.dirty['sessions/'+s]=1;for(const s in d.body)d.dirty['body/'+s]=1;if(d.profile)d.dirty['profile/x']=1}
   d.uid=id;saveLocal();db=b;base='data/users/'+id;listen()}catch{cb('noauth')}}
 addEventListener('online',()=>push());setInterval(()=>{if(Object.keys(d.dirty).length)push()},30000);
 return{on(f){cb=f},connect,get status(){return status},get loaded(){return!!ready.all},get pending(){return Object.keys(d.dirty).length},get d(){return d},
  profile(p){d.profile=p;mark('profile/x')},session(s){d.sessions[s.id]=s;mark('sessions/'+s.id)},body(b){d.body[b.id]=b;mark('body/'+b.id)},
  del(t,id){delete d[t][id];d.dead[t+'/'+id]=1;mark(t+'/'+id)},local:saveLocal}})();

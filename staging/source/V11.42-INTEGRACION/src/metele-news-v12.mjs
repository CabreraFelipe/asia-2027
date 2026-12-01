// Validate stored IDs independently of the current public catalog: old notices remain valid.
export function validateMeteleNewsReadV12(raw){
 const state=raw===undefined?{version:1,read:[]}:raw;
 if(!state||typeof state!=='object'||Array.isArray(state)||Object.keys(state).length!==2||!Object.hasOwn(state,'version')||!Object.hasOwn(state,'read')||state.version!==1||!Array.isArray(state.read)||state.read.length>2000||!state.read.every(id=>typeof id==='string'&&/^news-[a-z0-9-]{1,60}$/.test(id))||new Set(state.read).size!==state.read.length)throw Error('Estado de lectura inválido');
 return {version:1,read:[...state.read].sort()};
}
export function meteleNewsV12(catalog,raw){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
 const id=x=>typeof x==="string"&&/^news-[a-z0-9-]{1,60}$/.test(x);
 const date=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const text=(s,n)=>typeof s==="string"&&s.trim()===s&&s.length>0&&s.length<=n&&!/[<>]/.test(s);
 check(Array.isArray(catalog)&&catalog.length<=500,"Catálogo inválido");const ids=new Set();
 const entries=catalog.map(x=>{check(exact(x,["id","date","version","kind","title","body"])&&id(x.id)&&!ids.has(x.id)&&date(x.date)&&typeof x.version==="string"&&/^V\d+\.\d+(?:\.\d+)?$/.test(x.version)&&["release","notice","guide"].includes(x.kind)&&text(x.title,100)&&text(x.body,2000),"Novedad inválida");ids.add(x.id);return {...x}});
 const state=validateMeteleNewsReadV12(raw);
 const read=new Set(state.read);
 return {entries:entries.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).map(x=>({...x,read:read.has(x.id)})),unread:entries.filter(x=>!read.has(x.id)).length,state:{version:1,read:[...read].sort()}};
}

export function markMeteleNewsV12(catalog,state,selected){
 const view=meteleNewsV12(catalog,state);
 if(!Array.isArray(selected)||selected.length>500||new Set(selected).size!==selected.length||selected.some(id=>!view.entries.some(x=>x.id===id)))throw Error("Selección inválida");
 return meteleNewsV12(catalog,{version:1,read:[...new Set([...view.state.read,...selected])]}).state;
}

export function safeUpdateV12(state){
 const keys=["waitingVerified","sameScope","dirty","activeWorkout","syncing","recovering","editing","storageVerified"];
 if(!state||Object.keys(state).length!==keys.length||!keys.every(k=>typeof state[k]==="boolean"))return {ready:false,reason:"unknown"};
 if(!state.waitingVerified||!state.sameScope||!state.storageVerified)return {ready:false,reason:"unverified"};
 if(state.dirty||state.activeWorkout||state.syncing||state.recovering||state.editing)return {ready:false,reason:"busy"};
 return {ready:true,reason:"close-and-reopen"};
}

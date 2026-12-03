// Candidate browser lifecycle, unmounted. The host must serialize device enrollment.
// No adoption of existing subscriptions or automatic permission prompts.
const check=(x,m='Notificaciones no disponibles')=>{if(!x)throw Error(m)};
const valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.deviceId==='string'&&/^dev_[a-f0-9]{32}$/.test(s.deviceId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
export async function createBrowserNotifications({enabled=false,secure=false,registration,notification,applicationServerKey,readSession,registerSubscription,revokeDevice}={}){
 const push=registration?.pushManager;
 check(enabled===true&&secure===true&&typeof push?.getSubscription==='function'&&typeof push.subscribe==='function'&&typeof notification?.requestPermission==='function'&&typeof readSession==='function'&&typeof registerSubscription==='function'&&typeof revokeDevice==='function'&&applicationServerKey instanceof Uint8Array&&applicationServerKey.length===65&&applicationServerKey[0]===4);
 const key=new Uint8Array(applicationServerKey),s=await readSession();check(valid(s));const {accountId,deviceId,csrf}=s;
 let busy=false,closed=false,owned=null;
 async function verify(){check(!closed);let f;try{f=await readSession()}catch{closed=true;throw Error('Sesión no verificable')}if(!valid(f)||f.accountId!==accountId||f.deviceId!==deviceId||f.csrf!==csrf){closed=true;throw Error('Cambió la sesión o dispositivo')}check(!closed)}
 function available(){return !closed&&!busy}
 async function permission(confirmed){
  check(available()&&confirmed===true,'Confirmá el permiso');busy=true;
  try{
   // Invoke directly from an explicit click, before the first asynchronous boundary.
   const result=notification.permission==='default'?await notification.requestPermission():notification.permission;
   await verify();check(['granted','denied','default'].includes(result)&&result===notification.permission);return result;
  }finally{busy=false}
 }
 async function subscribe(confirmed){
  check(available()&&!owned&&confirmed===true&&notification.permission==='granted','Confirmá el permiso y la suscripción');busy=true;let created=null,accepted=false;
  try{
   await verify();check(await push.getSubscription()===null,'Existe una suscripción previa; revisá la vinculación antes de continuar');await verify();
   check(notification.permission==='granted');created=await push.subscribe({userVisibleOnly:true,applicationServerKey:new Uint8Array(key)});
   check(typeof created?.toJSON==='function'&&typeof created.unsubscribe==='function');await verify();
   const raw=created.toJSON();check(typeof raw?.endpoint==='string'&&typeof raw?.keys?.p256dh==='string'&&typeof raw?.keys?.auth==='string');
   const receipt=await registerSubscription({consent:true,subscription:{endpoint:raw.endpoint,keys:{p256dh:raw.keys.p256dh,auth:raw.keys.auth}}});
   await verify();check(exact(receipt,['ok','status'])&&receipt.ok===true&&receipt.status==='registered-not-delivered');owned=created;accepted=true;return {status:receipt.status};
  }catch(e){if(created&&!accepted){closed=true;try{await created.unsubscribe()}catch{}throw Error('Suscripción no confirmada. Revisá o revocá la vinculación antes de reintentar.')}throw e}
  finally{busy=false}
 }
 async function revoke(confirmed){
  check(available()&&confirmed===true,'Confirmá la revocación');busy=true;
  try{
   await verify();const receipt=await revokeDevice({confirmed:true});await verify();check(exact(receipt,['ok','status'])&&receipt.ok===true&&receipt.status==='revoked');
   // Only the subscription created by this instance can be removed here.
   // A prior/unknown subscription requires an explicit host reconciliation flow.
   closed=true;let local='not-owned';if(owned){try{local=await owned.unsubscribe()===true?'unsubscribed':'not-confirmed'}catch{local='not-confirmed'}}owned=null;return {status:'revoked',local};
  }finally{busy=false}
 }
 return Object.freeze({available,permission,subscribe,revoke,close(){closed=true;owned=null}});
}

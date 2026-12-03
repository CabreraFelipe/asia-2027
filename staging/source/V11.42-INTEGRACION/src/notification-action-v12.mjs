// Read-only candidate for an authenticated notification-click resolver. Not mounted.
// A click is only a hint, never proof of identity or permission to edit a diary.
const kinds=new Set(['weight','gym','diet','weekly','rest']);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.deviceId==='string'&&/^dev_[a-f0-9]{32}$/.test(s.deviceId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
const fresh=(hint,t)=>Number.isSafeInteger(t)&&t>=86400000&&hint.due<=t&&hint.due>t-(hint.kind==='rest'?300000:3600000);
const sql=`SELECT 1 AS confirmed FROM notification_delivery_v12 l
 JOIN notification_devices_v12 d ON d.account_id=l.account_id AND d.device_id=l.device_id AND d.revoked=0
 JOIN notification_push_v12 p ON p.account_id=l.account_id AND p.device_id=l.device_id AND p.ciphertext IS NOT NULL
 JOIN notification_queue_v12 q ON q.account_id=l.account_id AND q.device_id=l.device_id AND q.channel=l.channel
 JOIN json_each(q.events_json) e ON json_extract(e.value,'$.kind')=l.kind AND json_extract(e.value,'$.due')=l.due
 WHERE l.account_id=? AND l.device_id=? AND l.channel=? AND l.kind=? AND l.due=? AND l.status='accepted' LIMIT 1`;
export async function resolveNotificationAction(hint,{enabled=false,db,readSession,now=Date.now}={}){
 if(enabled!==true||typeof db?.prepare!=='function'||typeof readSession!=='function'||typeof now!=='function'||!exact(hint,['kind','due'])||!kinds.has(hint.kind)||!Number.isSafeInteger(hint.due))return null;
 const event={kind:hint.kind,due:hint.due},channel=event.kind==='rest'?'rest':'agenda';
 try{
  if(!fresh(event,now()))return null;
  const s=await readSession();if(!valid(s))return null;const {accountId,deviceId,csrf}=s;
  const verify=async()=>{const f=await readSession();return valid(f)&&f.accountId===accountId&&f.deviceId===deviceId&&f.csrf===csrf&&fresh(event,now())};
  const read=()=>db.prepare(sql).bind(accountId,deviceId,channel,event.kind,event.due).first();
  if((await read())?.confirmed!==1||!await verify())return null;
  // Recheck current agenda and revocation after session verification.
  if((await read())?.confirmed!==1||!await verify())return null;
  // Fixed action only; never return IDs, receipt, timestamp or a URL. Caller must
  // verify the unlocked diary and use its existing guarded navigation controls.
  return Object.freeze({action:event.kind});
 }catch{return null}
}

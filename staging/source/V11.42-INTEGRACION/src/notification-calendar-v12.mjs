// Pure agenda adapter for future real-account notifications. Not mounted.
// Input is explicit user-approved local dates/times and channel opt-ins, never diary contents.
import {normalizeNotificationEvents} from './notification-queue.mjs';
const DAY=86400000,MINUTE=60000,kinds=['weight','gym','diet','weekly'];
const check=(x,m)=>{if(!x)throw Error(m)},exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='1900-01-01'&&d<='2199-12-31'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const timeOK=t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
export function notificationZone(zone){
 check(typeof zone==='string'&&zone.length<=100&&(zone==='UTC'||/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+$/.test(zone)),'Elegí una zona horaria válida');
 try{return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})}catch{throw Error('Zona horaria no admitida')}
}
function local(format,ms){
 const p=Object.fromEntries(format.formatToParts(ms).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second;
}
function resolve(format,day,time){
 const wall=day+'T'+time+':00',base=Date.parse(wall+'Z'),offsets=new Set();
 // Sample offsets on both sides of local time. Verify the resulting wall clock exactly.
 for(let h=-36;h<=36;h+=6){const probe=base+h*3600000;offsets.add(Date.parse(local(format,probe)+'Z')-probe)}
 return [...offsets].map(offset=>base-offset).filter(ms=>local(format,ms)===wall).sort((a,b)=>a-b);
}
export function buildNotificationCalendar({zone,now,consent=false,enabled,slots}={}){
 check(Number.isSafeInteger(now)&&now>=DAY&&now<=Date.parse('2199-12-16T00:00:00Z'),'Reloj inválido');
 check(typeof consent==='boolean'&&exact(enabled,kinds)&&kinds.every(k=>typeof enabled[k]==='boolean')&&Array.isArray(slots)&&slots.length<=56,'Agenda inválida');
 const format=notificationZone(zone),seen=new Set(),events=[],skipped=[];
 const start=local(format,now).slice(0,10),end=new Date(Date.parse(start)+14*DAY).toISOString().slice(0,10);
 for(const s of slots){
  check(exact(s,['kind','day','time'])&&kinds.includes(s.kind)&&dateOK(s.day)&&timeOK(s.time)&&s.day>=start&&s.day<=end,'Fecha u horario inválido');
  const identity=s.kind+':'+s.day;check(!seen.has(identity),'Aviso repetido para el mismo día');seen.add(identity);
  if(!consent||!enabled[s.kind])continue;
  const matches=resolve(format,s.day,s.time);
  // A skipped or repeated wall-clock time must be resolved explicitly in preview;
  // never silently move an alert or send it twice.
  if(matches.length!==1){skipped.push({...s,reason:matches.length?'ambiguous-local-time':'nonexistent-local-time'});continue}
  const due=matches[0];if(due<=now||due>now+14*DAY)continue;
  events.push({kind:s.kind,due});
 }
 return {events:normalizeNotificationEvents('agenda',events,now),skipped};
}

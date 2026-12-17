import { COACH_LIMITS } from "../../shared/meta";

export const quotaDay = (now = new Date()) => now.toISOString().slice(0,10);
export const REQUEST_HEADER = "x-metele-coach-request";
export const validRequestKey = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

// One reservation per actual AI attempt. Old proposals still count until the
// day rolls over, but a proposal created by a reservation is not counted twice.
const personal = "(SELECT count(*) FROM coach_attempts WHERE user_id=?1 AND day=?2)+(SELECT count(*) FROM coach_proposals p WHERE p.user_id=?1 AND p.day=?2 AND NOT EXISTS (SELECT 1 FROM coach_attempts a WHERE a.id=p.id AND a.user_id=p.user_id))";
const global = "(SELECT count(*) FROM coach_attempts WHERE day=?2)+(SELECT count(*) FROM coach_proposals p WHERE p.day=?2 AND NOT EXISTS (SELECT 1 FROM coach_attempts a WHERE a.id=p.id AND a.user_id=p.user_id))";

export async function quotaRemaining(db: D1Database, userId: string, day = quotaDay()) {
  const counts = await db.prepare("SELECT "+personal+" AS personal, "+global+" AS total").bind(userId,day).first<{personal:number;total:number}>();
  if (!counts) return 0;
  return Math.max(0,Math.min(COACH_LIMITS.perUserPerDay-counts.personal,COACH_LIMITS.allUsersPerDay-counts.total));
}

export async function existingAttempt(db: D1Database,userId:string,key:string) {
  return db.prepare("SELECT state,created_at FROM coach_attempts WHERE user_id=? AND request_key=?").bind(userId,key).first<{state:string;created_at:number}>();
}

export async function reserveAttempt(db:D1Database,userId:string,key:string,revision:string,day=quotaDay()) {
  const id=crypto.randomUUID();
  // A single SQL write is serialized with other writers, including consent
  // revocation. No read-then-increment race and no refund after reservation.
  const result=await db.prepare("INSERT INTO coach_attempts (id,user_id,day,request_key,state,created_at) SELECT ?3,?1,?2,?4,'reserved',?5 WHERE ("+personal+")<?6 AND ("+global+")<?7 AND EXISTS (SELECT 1 FROM coach_consent WHERE user_id=?1 AND revision=?8 AND profile=1 AND weight=1 AND nutrition=1) ON CONFLICT(user_id,request_key) DO NOTHING")
    .bind(userId,day,id,key,Date.now(),COACH_LIMITS.perUserPerDay,COACH_LIMITS.allUsersPerDay,revision).run();
  return result.meta.changes===1 ? id : null;
}

export async function finishAttempt(db:D1Database,userId:string,id:string) {
  await db.prepare("UPDATE coach_attempts SET state='finished' WHERE user_id=? AND id=? AND state='reserved'").bind(userId,id).run();
}

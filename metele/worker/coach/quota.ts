import { COACH_LIMITS, NUTRITION_POLICY } from "../../shared/coach-policy";
const requiredPermissions=NUTRITION_POLICY.required.map(key=>key+"=1").join(" AND ");

export const quotaDay = (now = new Date()) => now.toISOString().slice(0,10);
export const REQUEST_HEADER = "x-metele-coach-request";
export const validRequestKey = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

// Operational reservations only. Migration seeds proposals on deployment day.
// The anonymous daily aggregate survives account deletion. Restore is not AI use.
const personal = "(SELECT count(*) FROM coach_attempts WHERE user_id=?1 AND day=?2)";
const global = "COALESCE((SELECT attempts FROM coach_daily_usage WHERE day=?2),0)";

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
  const result=await db.prepare("INSERT INTO coach_attempts (id,user_id,day,request_key,state,created_at) SELECT ?3,?1,?2,?4,'reserved',?5 WHERE ("+personal+")<?6 AND ("+global+")<?7 AND EXISTS (SELECT 1 FROM coach_consent WHERE user_id=?1 AND revision=?8 AND "+requiredPermissions+") ON CONFLICT(user_id,request_key) DO NOTHING RETURNING id")
    .bind(userId,day,id,key,Date.now(),COACH_LIMITS.perUserPerDay,COACH_LIMITS.allUsersPerDay,revision).first<{id:string}>();
  // The INSERT trigger also updates the anonymous aggregate. D1 changes
  // metadata can include that write; RETURNING identifies the inserted receipt.
  return result?.id===id ? id : null;
}

export async function finishAttempt(db:D1Database,userId:string,id:string) {
  await db.prepare("UPDATE coach_attempts SET state='finished' WHERE user_id=? AND id=? AND state='reserved'").bind(userId,id).run();
}

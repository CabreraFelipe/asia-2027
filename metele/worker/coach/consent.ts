import { type CoachPermissions, NO_COACH_PERMISSIONS } from "../../shared/coach-consent";

type ConsentRow = { revision: string; profile: number; weight: number; nutrition: number; activity: number; proposal_id: string | null };
export async function readCoachConsent(db: D1Database, userId: string) {
  const row = await db.prepare("SELECT revision,profile,weight,nutrition,activity,proposal_id FROM coach_consent WHERE user_id=?").bind(userId).first<ConsentRow>();
  return { revision: row?.revision ?? null, proposalId: row?.proposal_id ?? null,
    permissions: row ? { profile: row.profile === 1, weight: row.weight === 1, nutrition: row.nutrition === 1, activity: row.activity === 1 } : { ...NO_COACH_PERMISSIONS } };
}

// CAS prevents a stale settings screen from silently re-granting revoked access.
export async function saveCoachConsent(db: D1Database, userId: string, expected: string | null, permissions: CoachPermissions) {
  const revision = crypto.randomUUID();
  const [updated] = await db.batch([
    db.prepare("INSERT INTO coach_consent (user_id,revision,profile,weight,nutrition,activity) SELECT ?,?,?,?,?,? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM coach_consent WHERE user_id=? AND revision=?) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,profile=excluded.profile,weight=excluded.weight,nutrition=excluded.nutrition,activity=excluded.activity,proposal_id=NULL WHERE coach_consent.revision IS ?")
      .bind(userId, revision, Number(permissions.profile), Number(permissions.weight), Number(permissions.nutrition), Number(permissions.activity), expected, userId, expected, expected),
    db.prepare("UPDATE coach_proposals SET status='dismissed' WHERE user_id=? AND status='pending' AND EXISTS (SELECT 1 FROM coach_consent WHERE user_id=? AND revision=?)").bind(userId,userId,revision),
  ]);
  return updated?.meta.changes === 1;
}

// One transaction: a revoked or replaced authorization cannot publish a response.
export async function saveAuthorizedProposal(db: D1Database, userId: string, revision: string, proposal: { id: string; day: string; kcal: number; protein: number; reason: string; adjusted: boolean }) {
  const guard = "EXISTS (SELECT 1 FROM coach_consent WHERE user_id=? AND revision=? AND profile=1 AND weight=1)";
  const result = await db.batch([
    db.prepare("UPDATE coach_proposals SET status='dismissed' WHERE user_id=? AND status='pending' AND "+guard).bind(userId,userId,revision),
    db.prepare("INSERT INTO coach_proposals (id,user_id,day,kcal,protein,reason,adjusted,status) SELECT ?,?,?,?,?,?,?,'pending' WHERE "+guard)
      .bind(proposal.id,userId,proposal.day,proposal.kcal,proposal.protein,proposal.reason,Number(proposal.adjusted),userId,revision),
    db.prepare("UPDATE coach_consent SET proposal_id=? WHERE user_id=? AND revision=? AND profile=1 AND weight=1").bind(proposal.id,userId,revision),
  ]);
  return result[1]?.meta.changes === 1 && result[2]?.meta.changes === 1;
}

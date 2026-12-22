// Operational revisions are not exportable authority. An old proposal without
// this metadata remains history, never a write authorization.
import { NUTRITION_POLICY } from "../../shared/coach-policy";
export const COACH_PROPOSAL_VERSION = NUTRITION_POLICY.version;
export const COACH_DOMAIN = NUTRITION_POLICY.domain;
export const COACH_ORIGIN = NUTRITION_POLICY.origin;
const requiredPermissions=NUTRITION_POLICY.required.map(key=>key+"=1").join(" AND ");

export async function contextRevision(db: D1Database,userId: string) {
  return db.prepare("SELECT revision FROM coach_context_revisions WHERE user_id=?").bind(userId).first<string>("revision");
}

export async function beginContext(db: D1Database,userId: string) {
  await db.prepare("INSERT INTO coach_context_revisions(user_id,revision) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING").bind(userId,crypto.randomUUID()).run();
  return contextRevision(db,userId);
}

export type ProposalVersion = {
  context_revision: string; context_day: string; consent_revision: string;
  applied_revision: string | null; previous_source: string | null; previous_prefs_null: number | null;
};

export async function proposalVersion(db: D1Database,userId: string,id: string) {
  return db.prepare("SELECT context_revision,context_day,consent_revision,applied_revision,previous_source,previous_prefs_null FROM coach_proposal_versions WHERE user_id=? AND id=? AND version=? AND domain=? AND origin=?")
    .bind(userId,id,COACH_PROPOSAL_VERSION,COACH_DOMAIN,COACH_ORIGIN).first<ProposalVersion>();
}

export async function undoableId(db: D1Database,userId: string) {
  return db.prepare("SELECT v.id FROM coach_proposal_versions v JOIN coach_context_revisions r ON r.user_id=v.user_id AND r.revision=v.applied_revision JOIN coach_proposals p ON p.id=v.id AND p.user_id=v.user_id WHERE v.user_id=? AND v.version=? AND v.domain=? AND v.origin=? AND p.status='applied' ORDER BY p.created_at DESC LIMIT 1")
    .bind(userId,COACH_PROPOSAL_VERSION,COACH_DOMAIN,COACH_ORIGIN).first<string>("id");
}

// All three permissions are necessary. An older concurrent response must not
// replace a newer review; the reservation's rowid provides DB ordering.
export async function saveAuthorizedProposal(db: D1Database,userId: string,consent: string,revision: string,contextDay: string,proposal: {id:string;day:string;kcal:number;protein:number;reason:string;adjusted:boolean}) {
  const guard = "EXISTS (SELECT 1 FROM coach_consent WHERE user_id=? AND revision=? AND "+requiredPermissions+") AND EXISTS (SELECT 1 FROM coach_context_revisions WHERE user_id=? AND revision=?) AND ?=date('now','-3 hours') AND ?=(SELECT id FROM coach_attempts WHERE user_id=? ORDER BY rowid DESC LIMIT 1)";
  const exists = "EXISTS (SELECT 1 FROM coach_proposal_versions WHERE id=? AND user_id=?)";
  const result=await db.batch<{id:string}>([
    db.prepare("INSERT INTO coach_proposals(id,user_id,day,kcal,protein,reason,adjusted,status) SELECT ?,?,?,?,?,?,?,'pending' WHERE "+guard+" RETURNING id")
      .bind(proposal.id,userId,proposal.day,proposal.kcal,proposal.protein,proposal.reason,Number(proposal.adjusted),userId,consent,userId,revision,contextDay,proposal.id,userId),
    db.prepare("INSERT INTO coach_proposal_versions(id,user_id,version,domain,origin,context_revision,context_day,consent_revision) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM coach_proposals WHERE id=? AND user_id=?)")
      .bind(proposal.id,userId,COACH_PROPOSAL_VERSION,COACH_DOMAIN,COACH_ORIGIN,revision,contextDay,consent,proposal.id,userId),
    db.prepare("UPDATE coach_proposals SET status='dismissed' WHERE user_id=? AND id<>? AND status='pending' AND "+exists).bind(userId,proposal.id,proposal.id,userId),
    db.prepare("UPDATE coach_consent SET proposal_id=? WHERE user_id=? AND revision=? AND "+exists).bind(proposal.id,userId,consent,proposal.id,userId),
  ]);
  return result[0]?.results[0]?.id===proposal.id;
}

const operationGuard = "EXISTS (SELECT 1 FROM coach_proposal_versions WHERE id=? AND user_id=? AND operation_id=?)";
type BeforeTarget={kcal:number|null;protein:number|null;prefs:Record<string,unknown>|null};
export async function applyVersion(db:D1Database,userId:string,id:string,version:ProposalVersion,before:BeforeTarget,next:{kcal:number;protein:number;prefs:Record<string,unknown>;reason?:string}) {
  const operation=crypto.randomUUID();
  // The first statement claims this transition only if the exact inputs still
  // match. Every following write is gated by that unique claim in the SAME batch.
  const results=await db.batch<{id:string}>([
    db.prepare("UPDATE coach_proposal_versions SET operation_id=?,previous_source=?,previous_prefs_null=? WHERE id=? AND user_id=? AND version=? AND domain=? AND origin=? AND context_revision=? AND context_day=date('now','-3 hours') AND consent_revision=? AND EXISTS (SELECT 1 FROM coach_context_revisions WHERE user_id=? AND revision=?) AND EXISTS (SELECT 1 FROM coach_consent WHERE user_id=? AND revision=? AND proposal_id=? AND "+requiredPermissions+") AND EXISTS (SELECT 1 FROM coach_proposals WHERE id=? AND user_id=? AND status='pending') AND EXISTS (SELECT 1 FROM user_settings WHERE user_id=?) RETURNING id")
      .bind(operation,JSON.stringify(before.prefs?.targetSource)??null,Number(before.prefs===null),id,userId,COACH_PROPOSAL_VERSION,COACH_DOMAIN,COACH_ORIGIN,version.context_revision,version.consent_revision,userId,version.context_revision,userId,version.consent_revision,id,id,userId,userId),
    db.prepare("UPDATE coach_proposals SET status='applied',prev_kcal=?,prev_protein=?,kcal=?,protein=?,reason=coalesce(?,reason) WHERE id=? AND user_id=? AND "+operationGuard).bind(before.kcal,before.protein,next.kcal,next.protein,next.reason??null,id,userId,id,userId,operation),
    db.prepare("UPDATE user_settings SET kcal_target=?,protein_target=?,prefs=json_set(CASE WHEN json_type(prefs)='object' THEN prefs ELSE '{}' END, '$.targetSource', 'coach') WHERE user_id=? AND "+operationGuard).bind(next.kcal,next.protein,userId,id,userId,operation),
    // Force a distinct revision even when the accepted numbers equal the old ones.
    db.prepare("UPDATE coach_context_revisions SET revision=? WHERE user_id=? AND "+operationGuard).bind(operation,userId,id,userId,operation),
    db.prepare("UPDATE coach_proposal_versions SET applied_revision=? WHERE id=? AND user_id=? AND operation_id=?").bind(operation,id,userId,operation),
  ]);
  return results[0]?.results[0]?.id===id;
}

export async function undoVersion(db:D1Database,userId:string,id:string,version:ProposalVersion,previous:{kcal:number|null;protein:number|null;prefs:Record<string,unknown>|null}) {
  if (!version.applied_revision) return false;
  const operation=crypto.randomUUID();
  const results=await db.batch<{id:string}>([
    db.prepare("UPDATE coach_proposal_versions SET operation_id=? WHERE id=? AND user_id=? AND version=? AND domain=? AND origin=? AND applied_revision=? AND EXISTS (SELECT 1 FROM coach_context_revisions WHERE user_id=? AND revision=?) AND EXISTS (SELECT 1 FROM coach_proposals WHERE id=? AND user_id=? AND status='applied') AND EXISTS (SELECT 1 FROM user_settings WHERE user_id=?) RETURNING id")
      .bind(operation,id,userId,COACH_PROPOSAL_VERSION,COACH_DOMAIN,COACH_ORIGIN,version.applied_revision,userId,version.applied_revision,id,userId,userId),
    // Modify only the Coach's own preference; preserve Gym and any concurrent settings.
    db.prepare("UPDATE user_settings SET kcal_target=?,protein_target=?,prefs=CASE WHEN ? IS NOT NULL THEN json_set(CASE WHEN json_type(prefs)='object' THEN prefs ELSE '{}' END, '$.targetSource', json(?)) WHEN ?=1 AND json_remove(COALESCE(prefs,'{}'),'$.targetSource')='{}' THEN NULL ELSE json_remove(COALESCE(prefs,'{}'),'$.targetSource') END WHERE user_id=? AND "+operationGuard).bind(previous.kcal,previous.protein,version.previous_source,version.previous_source,version.previous_prefs_null,userId,id,userId,operation),
    db.prepare("UPDATE coach_proposals SET status='undone' WHERE id=? AND user_id=? AND "+operationGuard).bind(id,userId,id,userId,operation),
    db.prepare("UPDATE coach_context_revisions SET revision=? WHERE user_id=? AND "+operationGuard).bind(operation,userId,id,userId,operation),
  ]);
  return results[0]?.results[0]?.id===id;
}

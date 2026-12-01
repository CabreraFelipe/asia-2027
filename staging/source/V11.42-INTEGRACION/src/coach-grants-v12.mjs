// Read-only server authorization. No client enrollment or automatic grant.
export function createCoachGrantReaderV12({db,now=Date.now}={}){
 if(typeof db?.prepare!=="function"||typeof now!=="function")throw Error("Permisos de Coach no configurados");
 return async function authorize(accountId){
  const t=now();
  if(typeof accountId!=="string"||!/^acct_[a-f0-9]{32}$/.test(accountId)||!Number.isSafeInteger(t)||t<=0)return false;
  const row=await db.prepare("SELECT account_id FROM coach_grants_v12 WHERE account_id=? AND granted_ms<=? AND expires_ms>? AND revoked_ms IS NULL").bind(accountId,t,t).first();
  return row?.account_id===accountId;
 };
}

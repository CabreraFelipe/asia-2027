// Unmounted production composition. The synthetic Worker MUST NOT import or call it.
// Real identity adapter must enforce account authorization, session expiry/revocation and CSRF.
// Explicit provisioning required; no default secret, model, origin or automatic enablement.
import {createOpenAIProvider1181,createCoachGateway1181} from './coach-inference1181.mjs';
import {createCoachQuota1186} from './coach-quota1186.mjs';
export function createCoachAuthorizationV12({authenticate,authorize}={}){
 if(typeof authenticate!=='function'||typeof authorize!=='function')throw Error('Autorización de Coach no configurada');
 return async function authorized(request){
  const session=await authenticate(request);
  if(session?.ok!==true||session.syntheticOnly!==false||typeof session.accountId!=='string'||!/^acct_[a-f0-9]{32}$/.test(session.accountId)||typeof session.csrf!=='string'||session.csrf.length<16)return null;
  // Snapshot identity before awaiting authorization; the resolver is server-owned.
  const {accountId,csrf}=session;
  if(await authorize(accountId)!==true)return null;
  return Object.freeze({ok:true,syntheticOnly:false,accountId,csrf});
 };
}
export function createCoachRoute1186({enabled=false,origin,authenticate,authorize,db,apiKey,model,fetchImpl=fetch,now=Date.now,limits={}}={}){
 if(enabled!==true||typeof authenticate!=='function'||typeof authorize!=='function')throw Error('Inferencia no habilitada');
 if(!limits||Object.keys(limits).some(k=>!['perMinute','perDay','globalPerDay'].includes(k)))throw Error('Límites inválidos');
 const reserve=createCoachQuota1186({db,now,...limits}),provider=createOpenAIProvider1181({apiKey,model,fetchImpl});
 return createCoachGateway1181({origin,authenticate:createCoachAuthorizationV12({authenticate,authorize}),reserve,provider});
}

import { eq } from "drizzle-orm";
import { coachDay } from "../../shared/coach-context";
import { COACH_PERMISSION_ERROR } from "../../shared/coach-consent";
import { COACH_VOICE, NUTRITION_POLICY, permits, type CoachPolicy } from "../../shared/coach-policy";
import { adultEligible, ADULT_REQUIRED } from "../../shared/meta";
import { userSettings } from "../db/schema";
import { db } from "../session";
import { readCoachConsent } from "./consent";
import { existingAttempt, finishAttempt, quotaDay, reserveAttempt } from "./quota";
import { contextRevision } from "./version";

export const COACH_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
export type ReviewFailure={ok:false;status:400|403|409|422|429|502;error:string;code?:string};
export type ReviewResult<T>={ok:true;value:T}|ReviewFailure;
export const reviewFailure=(status:ReviewFailure["status"],error:string,code?:string):ReviewFailure=>({ok:false,status,error,...(code?{code}:{})});
export type ReviewAuthority={userId:string;requestKey:string;consentRevision:string;contextRevision:string;contextDay:string};
export type ReviewCapability<F,R>={policy:CoachPolicy;instructions:string[];schema:{type:"object";properties:Record<string,{type:string}>;required:string[]};maxTokens:number;parse:(raw:unknown)=>{success:true;data:R}|{success:false};facts:F};
export async function reviewDuplicate(env:Env,userId:string,key:string):Promise<ReviewFailure|null>{
  const previous=await existingAttempt(env.DB,userId,key);
  if(!previous)return null;
  const running=previous.state==="reserved"&&Date.now()-previous.created_at<120_000;
  return reviewFailure(409,running?"Todavía estoy procesando esa revisión. No la voy a duplicar.":"Ese intento ya fue registrado. Revisá tu meta antes de pedir otro.",running?"coach_request_in_progress":"coach_request_recorded");
}
async function authorityFailure(env:Env,a:ReviewAuthority,policy:CoachPolicy):Promise<ReviewFailure|null>{
  const profile=await db(env).select({birthYear:userSettings.birthYear}).from(userSettings).where(eq(userSettings.userId,a.userId)).get();
  if(!adultEligible(profile?.birthYear))return reviewFailure(403,ADULT_REQUIRED);
  const consent=await readCoachConsent(env.DB,a.userId);
  if(consent.revision!==a.consentRevision||!permits(policy,consent.permissions))return reviewFailure(403,COACH_PERMISSION_ERROR);
  if(a.contextDay!==coachDay()||a.contextRevision!==await contextRevision(env.DB,a.userId))return reviewFailure(409,"Tus datos cambiaron durante la revisión. Pedí una nueva.");
  return null;
}
// Only nutrition is registered today. Future domains must implement their own
// validated facts, parser and atomic persistence, not expose arbitrary prompts.
export async function executeReview<F,R,T>(env:Env,a:ReviewAuthority,capability:ReviewCapability<F,R>,accept:(reply:R,receipt:{id:string;day:string})=>Promise<ReviewResult<T>>):Promise<ReviewResult<T>>{
  if(capability.policy!==NUTRITION_POLICY)return reviewFailure(403,"Esta revisión todavía no está disponible.");
  const failure=await authorityFailure(env,a,capability.policy);
  if(failure)return failure;
  const day=quotaDay();
  const id=await reserveAttempt(env.DB,a.userId,a.requestKey,a.consentRevision,day);
  if(!id){
    const duplicate=await reviewDuplicate(env,a.userId,a.requestKey);
    if(duplicate)return duplicate;
    const latest=await readCoachConsent(env.DB,a.userId);
    if(latest.revision!==a.consentRevision||!permits(capability.policy,latest.permissions))return reviewFailure(403,COACH_PERMISSION_ERROR);
    return reviewFailure(429,"Por hoy llegamos al límite de revisiones disponibles. Probá cuando se renueve el límite diario.");
  }
  try{
    const afterReserve=await authorityFailure(env,a,capability.policy);
    if(afterReserve)return afterReserve;
    let raw:unknown;
    try{
      const output=await env.AI.run(COACH_MODEL,{
        messages:[{role:"system",content:[COACH_VOICE,...capability.instructions].join("\n")},{role:"user",content:JSON.stringify(capability.facts)}],
        response_format:{type:"json_schema",json_schema:capability.schema},max_tokens:capability.maxTokens,
      } as never) as {response?:unknown;choices?:{message?:{content?:unknown}}[]};
      const body=output.response??output.choices?.[0]?.message?.content;
      raw=typeof body==="string"?JSON.parse(body):body;
    }catch{return reviewFailure(502,"El coach no pudo responder ahora. Probá de nuevo en un rato.");}
    const reply=capability.parse(raw);
    if(!reply.success)return reviewFailure(502,"El coach respondió algo que no se puede usar. Probá de nuevo.");
    const afterAI=await authorityFailure(env,a,capability.policy);
    // Preserve the public conflict contract when consent changes during a call.
    if(afterAI)return afterAI.error===COACH_PERMISSION_ERROR?reviewFailure(409,"Tus datos o permisos cambiaron, o hay una revisión más nueva. No guardé esta propuesta."):afterAI;
    return await accept(reply.data,{id,day});
  }finally{
    await finishAttempt(env.DB,a.userId,id);
  }
}

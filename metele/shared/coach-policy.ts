import type { CoachPermissions } from "./coach-consent";

// Shared across every capability. Caps count attempts, not billed neurons.
export const COACH_LIMITS = { perUserPerDay: 50, allUsersPerDay: 1000 } as const;
export const COACH_VOICE = "Sos el Coach de metele., una IA que acompaña a la persona con un tono de amigo cercano. Hablá en español rioplatense uruguayo, con voseo natural: tenés, podés, querés, probá, anotá. Usá frases cortas, cálidas y cotidianas. Un dale o vamo arriba puede quedar bien si viene al caso, sin forzarlo. No finjas ser una persona, un amigo real ni un profesional de salud. No culpes, no presiones por el peso, no inventes halagos, logros ni garantías. Si faltan datos, decilo claro. Priorizá la seguridad y respetá la decisión de la persona.";
export const NUTRITION_POLICY={domain:"nutrition",version:1,origin:"workers-ai",required:["profile","weight","nutrition"],optional:["activity"]} as const;
export type CoachPolicy={domain:string;version:number;origin:"workers-ai";required:readonly (keyof CoachPermissions)[];optional:readonly (keyof CoachPermissions)[]};
export const permits=(policy:CoachPolicy,permissions:CoachPermissions)=>policy.required.every(key=>permissions[key]===true);
// No client-provided capability or SQL identifiers. Only server registered policies.
export const permittedContext=(policy:CoachPolicy,permissions:CoachPermissions):CoachPermissions=>({
  profile:permissions.profile&&(policy.required.includes("profile")||policy.optional.includes("profile")),
  weight:permissions.weight&&(policy.required.includes("weight")||policy.optional.includes("weight")),
  nutrition:permissions.nutrition&&(policy.required.includes("nutrition")||policy.optional.includes("nutrition")),
  activity:permissions.activity&&(policy.required.includes("activity")||policy.optional.includes("activity")),
});

import { and, desc, eq, lte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { pickTarget, targetChoiceInput } from "../../shared/dieta";
import { weightGoalView } from "../../shared/progreso";
import { coachDay, MIN_REVIEW_DAYS } from "../../shared/coach-context";
import { nutritionContext } from "../coach/context";
import { existingAttempt, finishAttempt, quotaDay, quotaRemaining, REQUEST_HEADER, reserveAttempt, validRequestKey } from "../coach/quota";
import { canReviewNutrition, coachConsentInput, COACH_PERMISSION_ERROR } from "../../shared/coach-consent";
import { readCoachConsent, saveCoachConsent } from "../coach/consent";
import { applyVersion, beginContext, contextRevision, proposalVersion, saveAuthorizedProposal, undoableId, undoVersion } from "../coach/version";
import { adultEligible, ADULT_REQUIRED, baseTarget, boundsFor, clampProposal, coachReply, complete, feasibleBounds, GOAL_LABEL, profileInput, proposalWithinBounds, proposalApprovalInput, proposalExplanation, evidenceSummary, evidenceText } from "../../shared/meta";
import { bodyMeasurements, coachProposals, goals, nutritionPlans, userSettings } from "../db/schema";
import { type AppEnv, db } from "../session";

// Mounted at /api/coach behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const coach = new Hono<AppEnv>();

// Request caps limit attempts, not provider tokens, neurons or billed cost.
export const COACH_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

 const r1 = (v: number) => Math.round(v * 10) / 10;

async function state(env: Env, userId: string, today = coachDay()) {
  const d = db(env);
  const [settingsRows, plans, latest] = await d.batch([
    d.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
    d.select().from(nutritionPlans).where(eq(nutritionPlans.userId, userId)).orderBy(desc(nutritionPlans.created), desc(sql`rowid`)),
    d.select({ weight: bodyMeasurements.weight }).from(bodyMeasurements).where(and(eq(bodyMeasurements.userId, userId), lte(bodyMeasurements.date, today))).orderBy(desc(bodyMeasurements.date)).limit(1),
  ]);
  const settings = settingsRows[0];
  const weightKg = latest[0]?.weight ?? null;
  const base = baseTarget(settings, weightKg);
  return { settings, weightKg, base, target: pickTarget(plans, settings, base).target };
}

async function saveSettings(env: Env, userId: string, set: Partial<typeof userSettings.$inferInsert>) {
  await db(env).insert(userSettings).values({ userId, ...set }).onConflictDoUpdate({ target: userSettings.userId, set });
}

const prefsWith = (prefs: Record<string, unknown> | null | undefined, targetSource: "coach" | null) => {
  const { targetSource: _, ...rest } = prefs ?? {};
  return targetSource ? { ...rest, targetSource } : rest;
};

coach.get("/", async (c) => {
  const userId = c.get("userId");
  const beforeRevision=await contextRevision(c.env.DB,userId);
  const { settings, weightKg, base, target } = await state(c.env, userId);
  const d = db(c.env);
  const goalRows=await d.select().from(goals).where(and(eq(goals.userId,userId),eq(goals.isPrimary,true)));
  const pending = await d.select().from(coachProposals).where(and(eq(coachProposals.userId,userId),eq(coachProposals.status,"pending"))).orderBy(desc(coachProposals.createdAt)).get();
  const p=pending;
  const consent=await readCoachConsent(c.env.DB,userId);
  const version=p?await proposalVersion(c.env.DB,userId,p.id):null;
  const revision=await contextRevision(c.env.DB,userId);
  const undoId=await undoableId(c.env.DB,userId);
  const current=target??base;
  const bounds=complete(settings)&&weightKg!=null&&base&&current ? boundsFor(settings,weightKg,current,base):null;
  const initiallyAllowed=Boolean(p && version && beforeRevision===revision && revision===version.context_revision && version.context_day===coachDay() && version.consent_revision===consent.revision && consent.proposalId===p.id && canReviewNutrition(consent.permissions) && consent.permissions.nutrition && adultEligible(settings?.birthYear) && bounds && proposalWithinBounds(p,bounds));
  // Only read evidence for a current, authorized proposal. Recheck after async reads.
  const evidence=initiallyAllowed?evidenceSummary(await nutritionContext(c.env,userId,consent.permissions,version!.context_day),consent.permissions.activity):null;
  const afterConsent=initiallyAllowed?await readCoachConsent(c.env.DB,userId):null;
  const allowed=initiallyAllowed && revision===await contextRevision(c.env.DB,userId) && version!.context_day===coachDay() && afterConsent?.revision===consent.revision && afterConsent?.proposalId===p!.id;
  return c.json({
    consent: { revision: consent.revision, permissions: consent.permissions },
    pendingAllowed: allowed,
    profile: { sex: settings?.sex ?? null, birthYear: settings?.birthYear ?? null, heightM: settings?.heightM ?? null, activity: settings?.activity ?? null, goalDirection: settings?.goalDirection ?? null },
    weightKg,
    weightGoal: weightGoalView(goalRows,settings,weightKg,coachDay()),
    base,
    target,
    adultEligible: adultEligible(settings?.birthYear),
    pending: p ? { id: p.id, kcal: p.kcal, protein: p.protein, reason: allowed&&current ? proposalExplanation(current,p,p.adjusted) : "Esta propuesta necesita una nueva revisión.", adjusted: p.adjusted, comparison: allowed&&current&&bounds ? {before:{calories:current.calories,protein:current.protein},bounds,evidence}:null } : null,
    canUndo: Boolean(undoId),
    undoId,
    reviewsLeft: await quotaRemaining(c.env.DB,userId),
  });
});

coach.put("/profile", async (c) => {
  const p = profileInput.safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: p.error.issues[0]?.message ?? "Datos inválidos." }, 400);
  await saveSettings(c.env, c.get("userId"), p.data);
  return c.json({ ok: true });
});

// Deliberate user selection, independent of AI consent and quota. Stored
// values and plans are retained when switching to the calculated target.
coach.put("/target", async (c) => {
  const parsed = targetChoiceInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Meta inválida." }, 400);
  const userId = c.get("userId"), choice = parsed.data;
  if (choice.origin === "calculated" && !(await state(c.env, userId)).base) return c.json({ error: "Completá tu perfil y registrá un pesaje para usar la meta calculada." }, 422);
  const numbers = choice.origin === "manual" ? { kcalTarget: choice.calories, proteinTarget: choice.protein } : {};
  await db(c.env).insert(userSettings).values({ userId, ...numbers, prefs: { targetSource: choice.origin } }).onConflictDoUpdate({
    target: userSettings.userId,
    set: { ...numbers, prefs: sql`json_set(case when json_type(${userSettings.prefs}) = 'object' then ${userSettings.prefs} else '{}' end, '$.targetSource', ${choice.origin})` },
  });
  return c.json({ ok: true });
});

coach.put("/consent", async (c) => {
  const parsed = coachConsentInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Los permisos no son válidos." }, 400);
  const { expectedRevision, permissions } = parsed.data;
  if (!await saveCoachConsent(c.env.DB, c.get("userId"), expectedRevision, permissions)) {
    return c.json({ error: "Tus permisos cambiaron. Volvé a abrir esta pantalla antes de guardarlos." }, 409);
  }
  return c.json({ ok: true });
});

coach.post("/review", async (c) => {
  const userId = c.get("userId");
  const d = db(c.env);
  const requestKey = c.req.header(REQUEST_HEADER) ?? crypto.randomUUID(); // cached clients may omit the key
  if (!validRequestKey(requestKey)) return c.json({ error: "Identificador de revisión inválido." },400);
  const duplicate = async () => {
    const previous=await existingAttempt(c.env.DB,userId,requestKey);
    if (!previous) return null;
    const running=previous.state==="reserved" && Date.now()-previous.created_at<120_000;
    return c.json({ error: running ? "Todavía estoy procesando esa revisión. No la voy a duplicar." : "Ese intento ya fue registrado. Revisá tu meta antes de pedir otro.", code: running ? "coach_request_in_progress" : "coach_request_recorded" },409);
  };
  const previous=await duplicate();
  if (previous) return previous;
  const reviewDay=coachDay();
  const revision=await beginContext(c.env.DB,userId);
  if (!revision) return c.json({error:"No pude confirmar tus datos. Probá de nuevo."},409);
  const { settings, weightKg, base, target } = await state(c.env, userId,reviewDay);
  if (settings?.birthYear != null && !adultEligible(settings.birthYear)) return c.json({ error: ADULT_REQUIRED }, 403);
  if (!complete(settings) || weightKg == null) return c.json({ error: "Completá tu perfil y registrá un pesaje antes de pedir una revisión." }, 400);
  if (!base) return c.json({ error: "Con estos datos no puedo calcular una meta orientativa. Revisá tu perfil y tu pesaje." }, 422);

  const consent = await readCoachConsent(c.env.DB, userId);
  if (!consent.revision || !canReviewNutrition(consent.permissions)) return c.json({ error: COACH_PERMISSION_ERROR }, 403);


  const current = target ?? base;
  const bounds = boundsFor(settings, weightKg, current, base);
  if (!feasibleBounds(bounds)) return c.json({ error: "Con tu meta actual no encuentro un ajuste que respete todos los límites. No voy a cambiarla." }, 422);
  if (!consent.permissions.nutrition) return c.json({ error: "Para revisar una meta con tu historial necesito permiso para usar tu alimentación. Podés seguir usando tu meta sin habilitarlo." }, 403);
  const context = await nutritionContext(c.env,userId,consent.permissions,reviewDay);
  if (!context.coverage.sufficient) return c.json({
    error: `Todavía no tengo suficientes datos: ${context.coverage.intakeDays}/${MIN_REVIEW_DAYS} días cerrados con datos de alimentación y ${context.coverage.weightDays} pesajes en las últimas 4 semanas. Necesito al menos dos pesajes separados por 7 días, uno en las últimas 2 semanas. Seguí registrando tu alimentación y tus pesajes. Tu meta sigue igual.`,
    coverage: context.coverage,
  }, 422);

  const facts = {
    perfil: {
      sexo: settings.sex === "m" ? "hombre" : "mujer", edad: new Date().getUTCFullYear() - settings.birthYear, altura_m: settings.heightM,
      peso_actual_kg: weightKg, objetivo: GOAL_LABEL[settings.goalDirection], actividad_declarada: settings.activity,
    },
    calculo: { metabolismo_basal_kcal: base.bmr, mantenimiento_kcal: base.maintenance, meta_base: { kcal: base.calories, proteina_g: base.protein } },
    meta_vigente: { kcal: current.calories, proteina_g: current.protein, origen: target?.origin ?? "calculated" },
    limites: { kcal_min: bounds.kcalMin, kcal_max: bounds.kcalMax, proteina_min_g: bounds.proteinMin, proteina_max_g: bounds.proteinMax },
    ultimas_4_semanas: {
      desde: context.start, hasta: context.end,
      pesajes: context.weights.map(w=>[w.date,r1(w.kg)]),
      comido_por_dia: context.intake,
      cobertura: { dias_con_totales_validos: context.coverage.intakeDays, dias_con_totales_incompletos: context.incomplete, dias_con_energia_cero: context.zero, dias_sin_totales: 28 - context.coverage.intakeDays - context.incomplete - context.zero, pesajes: context.coverage.weightDays },
      ...(consent.permissions.activity ? { pasos_14_dias: context.steps, pasos_promedio_14_dias: context.steps.length ? Math.round(context.steps.reduce((sum,x)=>sum+x.value,0)/context.steps.length) : null } : {}),
    },
  };

  const system = [
    "Sos el coach de nutrición de Metele, una app para registrar dieta, entrenamiento y peso. Hablás en español rioplatense, de vos, claro y breve.",
    "Tu tarea: revisar los datos de la persona y proponer su meta diaria de calorías y proteína para las próximas semanas.",
    "Reglas:",
    "- La propuesta tiene que quedar dentro de los límites dados (kcal_min a kcal_max, proteina_min_g a proteina_max_g).",
    "- Mirá la tendencia del peso contra el objetivo: si baja más rápido que 1 % del peso por semana, subí un poco; si no se mueve en la dirección del objetivo y la persona cumplió, ajustá en esa dirección.",
    "- Los días anteriores se cierran automáticamente por fecha; los totales son lo registrado por la persona, no evidencia de que anotó todo lo consumido. No extrapoles días faltantes, parciales o cero; no interpretes un día sin pasos como cero. No inventes adherencia ni atribuyas una baja ingesta a un déficit real solo por los registros. Si la evidencia es dudosa, mantené la meta vigente. El peso actual puede ser de hoy, pero el historial termina ayer.",
    "- reason: 2 o 3 oraciones que expliquen el porqué con los números de la persona. No des consejos médicos ni diagnósticos.",
    'Respondé solo con JSON: {"kcal": entero, "protein": entero, "reason": texto}.',
  ].join("\n");

  const currentProfile = await d.select({ birthYear: userSettings.birthYear }).from(userSettings).where(eq(userSettings.userId, userId)).get();
  if (!adultEligible(currentProfile?.birthYear)) return c.json({ error: ADULT_REQUIRED }, 403);

  const beforeAI = await readCoachConsent(c.env.DB, userId);
  if (beforeAI.revision !== consent.revision || !canReviewNutrition(beforeAI.permissions) || !beforeAI.permissions.nutrition) return c.json({ error: COACH_PERMISSION_ERROR }, 403);
  if (reviewDay!==coachDay() || revision!==await contextRevision(c.env.DB,userId)) return c.json({error:"Tus datos cambiaron durante la revisión. Pedí una nueva."},409);
  const today=quotaDay();
  const id=await reserveAttempt(c.env.DB,userId,requestKey,consent.revision,today);
  if (!id) {
    const repeated=await duplicate();
    if (repeated) return repeated;
    const latest=await readCoachConsent(c.env.DB,userId);
    if (latest.revision!==consent.revision) return c.json({ error: COACH_PERMISSION_ERROR },403);
    return c.json({ error: "Por hoy llegamos al límite de revisiones disponibles. Probá cuando se renueve el límite diario." },429);
  }
  try {
  if (reviewDay!==coachDay() || revision!==await contextRevision(c.env.DB,userId)) return c.json({error:"Tus datos cambiaron durante la revisión. Pedí una nueva."},409);
  let raw: unknown;
  try {
    const out = (await c.env.AI.run(COACH_MODEL, {
      messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(facts) }],
      response_format: {
        type: "json_schema",
        json_schema: { type: "object", properties: { kcal: { type: "integer" }, protein: { type: "integer" }, reason: { type: "string" } }, required: ["kcal", "protein", "reason"] },
      },
      max_tokens: 400,
    } as never)) as { response?: unknown; choices?: { message?: { content?: unknown } }[] };
    // Workers AI answers in either shape: { response } (docs) or OpenAI's chat.completion (what production returns).
    const body = out.response ?? out.choices?.[0]?.message?.content;
    raw = typeof body === "string" ? JSON.parse(body) : body;
  } catch {
    return c.json({ error: "El coach no pudo responder ahora. Probá de nuevo en un rato." }, 502);
  }
  const reply = coachReply.safeParse(raw);
  if (!reply.success) return c.json({ error: "El coach respondió algo que no se puede usar. Probá de nuevo." }, 502);

  const latestProfile = await d.select({ birthYear: userSettings.birthYear }).from(userSettings).where(eq(userSettings.userId, userId)).get();
  if (!adultEligible(latestProfile?.birthYear)) return c.json({ error: ADULT_REQUIRED }, 403);

  const proposal = clampProposal(reply.data, bounds);
  if (!proposal) return c.json({ error: "No pude armar una propuesta que respete todos los límites. Tu meta sigue igual." }, 422);
  const { kcal, protein, adjusted } = proposal;
  const evidence=evidenceSummary(context,consent.permissions.activity);
  const reason=proposalExplanation(current,proposal,adjusted)+" "+evidenceText(evidence);
  if (!await saveAuthorizedProposal(c.env.DB, userId, consent.revision, revision, reviewDay, { id, day: today, kcal, protein, reason, adjusted })) {
    return c.json({ error: "Tus datos o permisos cambiaron, o hay una revisión más nueva. No guardé esta propuesta." }, 409);
  }
  return c.json({ id, kcal, protein, reason, adjusted, comparison:{before:{calories:current.calories,protein:current.protein},bounds,evidence} }, 201);
  } finally {
    // Even malformed responses, provider errors and revoked consent consume the reserved attempt.
    await finishAttempt(c.env.DB,userId,id);
  }
});

const staleProposal = "Tus datos cambiaron desde esta propuesta. Tu meta sigue igual. Pedí una nueva revisión.";
const staleUndo = "Tu meta o tus datos cambiaron después de ese ajuste. No los voy a sobrescribir.";
async function ownedProposal(env:Env,userId:string,id:string) {
  return db(env).select().from(coachProposals).where(and(eq(coachProposals.userId,userId),eq(coachProposals.id,id))).get();
}

coach.post("/proposals/:id/apply", async (c) => {
  const userId=c.get("userId"), id=c.req.param("id");
  const p=await ownedProposal(c.env,userId,id);
  if (!p || (p.status!=="pending" && p.status!=="applied")) return c.json({error:"Esa propuesta ya no está disponible."},404);
  const version=await proposalVersion(c.env.DB,userId,id);
  if (!version) return c.json({error:staleProposal},409);
  const raw=await c.req.text();
  let requested: {kcal:number;protein:number}|null=null;
  if(raw.trim()) {
    if(raw.length>512)return c.json({error:"Datos de aprobación inválidos."},400);
    let input:unknown;try{input=JSON.parse(raw);}catch{return c.json({error:"Datos de aprobación inválidos."},400);}
    const parsed=proposalApprovalInput.safeParse(input);
    if(!parsed.success)return c.json({error:"Ingresá números enteros válidos para aprobar."},400);
    requested=parsed.data;
  }
  const same=(row:{kcal:number;protein:number})=>!requested||(requested.kcal===row.kcal&&requested.protein===row.protein);
  if (p.status==="applied") return same(p)?c.json({ok:true,alreadyApplied:true}):c.json({error:"Ya se aprobó esta propuesta con otros números. Revisá tu meta vigente."},409);
  const {settings:s,base,weightKg,target}=await state(c.env,userId);
  if (!adultEligible(s?.birthYear)) return c.json({error:ADULT_REQUIRED},403);
  if (!complete(s)) return c.json({error:"Completá tu perfil antes de aprobar una propuesta."},400);
  const consent=await readCoachConsent(c.env.DB,userId);
  if (!consent.revision || consent.revision!==version.consent_revision || !canReviewNutrition(consent.permissions) || !consent.permissions.nutrition || consent.proposalId!==id)
    return c.json({error:"Esta propuesta no tiene permisos vigentes. Pedí una nueva revisión."},403);
  if (version.context_day!==coachDay() || version.context_revision!==await contextRevision(c.env.DB,userId) || !base || weightKg==null || !proposalWithinBounds(p,boundsFor(s,weightKg,target??base,base)))
    return c.json({error:staleProposal},409);
  const next=requested??{kcal:p.kcal,protein:p.protein};
  const current=target??base;
  if(!proposalWithinBounds(next,boundsFor(s,weightKg,current,base)))return c.json({error:"Estos números quedan fuera de los límites de esta revisión. No cambié tu meta."},422);
  const edited=next.kcal!==p.kcal||next.protein!==p.protein;
  const evidence=evidenceSummary(await nutritionContext(c.env,userId,consent.permissions,version.context_day),consent.permissions.activity);
  const reason=proposalExplanation(current,next,p.adjusted,edited)+(edited?` Propuesta antes de tu edición: ${p.kcal} kcal y ${p.protein} g.`:"")+" "+evidenceText(evidence);
  if (!await applyVersion(c.env.DB,userId,id,version,{kcal:s.kcalTarget??null,protein:s.proteinTarget??null,prefs:s.prefs??null},{...next,prefs:prefsWith(s.prefs,"coach"),reason})) {
    const saved=await ownedProposal(c.env,userId,id);
    if (saved?.status==="applied") return same(saved)?c.json({ok:true,alreadyApplied:true}):c.json({error:"Ya se aprobó esta propuesta con otros números. Revisá tu meta vigente."},409);
    return c.json({error:staleProposal},409);
  }
  return c.json({ok:true});
});

coach.post("/proposals/:id/dismiss", async (c) => {
  const userId=c.get("userId"),id=c.req.param("id");
  const res=await db(c.env).update(coachProposals).set({status:"dismissed"}).where(and(eq(coachProposals.userId,userId),eq(coachProposals.id,id),eq(coachProposals.status,"pending")));
  return res.meta.changes || (await ownedProposal(c.env,userId,id))?.status==="dismissed" ? c.json({ok:true}) : c.json({error:"Esa propuesta ya no está disponible."},404);
});

// Cached clients must not undo an unspecified, possibly newer adjustment.
coach.post("/undo", (c) => c.json({error:"Volvé a abrir Mi meta para elegir el ajuste que querés deshacer."},409));

coach.post("/proposals/:id/undo", async (c) => {
  const userId=c.get("userId"),id=c.req.param("id");
  const p=await ownedProposal(c.env,userId,id);
  if (!p || (p.status!=="applied" && p.status!=="undone")) return c.json({error:"No hay ningún ajuste del Coach para deshacer."},404);
  const version=await proposalVersion(c.env.DB,userId,id);
  if (!version || !version.applied_revision) return c.json({error:staleUndo},409);
  if (p.status==="undone") return c.json({ok:true,alreadyUndone:true});
  const s=await db(c.env).select({prefs:userSettings.prefs}).from(userSettings).where(eq(userSettings.userId,userId)).get();
  if (!s || version.applied_revision!==await contextRevision(c.env.DB,userId)) return c.json({error:staleUndo},409);
  const prefs=version.previous_prefs_null===1?null:prefsWith(s.prefs,null);
  if (prefs && version.previous_source!==null) prefs.targetSource=JSON.parse(version.previous_source) as unknown;
  if (!await undoVersion(c.env.DB,userId,id,version,{kcal:p.prevKcal,protein:p.prevProtein,prefs})) {
    if ((await ownedProposal(c.env,userId,id))?.status==="undone") return c.json({ok:true,alreadyUndone:true});
    return c.json({error:staleUndo},409);
  }
  return c.json({ok:true});
});

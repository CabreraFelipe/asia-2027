import { and, desc, eq, lte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { pickTarget } from "../../shared/dieta";
import { coachDay, MIN_REVIEW_DAYS } from "../../shared/coach-context";
import { nutritionContext } from "../coach/context";
import { existingAttempt, finishAttempt, quotaDay, quotaRemaining, REQUEST_HEADER, reserveAttempt, validRequestKey } from "../coach/quota";
import { canReviewNutrition, coachConsentInput, COACH_PERMISSION_ERROR } from "../../shared/coach-consent";
import { readCoachConsent, saveAuthorizedProposal, saveCoachConsent } from "../coach/consent";
import { adultEligible, ADULT_REQUIRED, baseTarget, boundsFor, clampProposal, coachReply, complete, feasibleBounds, GOAL_LABEL, profileInput, proposalWithinBounds } from "../../shared/meta";
import { bodyMeasurements, coachProposals, nutritionPlans, userSettings } from "../db/schema";
import { type AppEnv, db } from "../session";

// Mounted at /api/coach behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const coach = new Hono<AppEnv>();

// Request caps limit attempts, not provider tokens, neurons or billed cost.
export const COACH_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

 const r1 = (v: number) => Math.round(v * 10) / 10;

async function state(env: Env, userId: string) {
  const d = db(env);
  const [settingsRows, plans, latest] = await d.batch([
    d.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
    d.select().from(nutritionPlans).where(eq(nutritionPlans.userId, userId)).orderBy(desc(nutritionPlans.created), desc(sql`rowid`)),
    d.select({ weight: bodyMeasurements.weight }).from(bodyMeasurements).where(and(eq(bodyMeasurements.userId, userId), lte(bodyMeasurements.date, coachDay()))).orderBy(desc(bodyMeasurements.date)).limit(1),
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
  const { settings, weightKg, base, target } = await state(c.env, userId);
  const d = db(c.env);
  const [pending, applied] = await d.batch([
    d.select().from(coachProposals).where(and(eq(coachProposals.userId, userId), eq(coachProposals.status, "pending"))).orderBy(desc(coachProposals.createdAt)).limit(1),
    d.select({ id: coachProposals.id }).from(coachProposals).where(and(eq(coachProposals.userId, userId), eq(coachProposals.status, "applied"))).orderBy(desc(coachProposals.createdAt)).limit(1),
   ]);
  const p = pending[0];
  const consent = await readCoachConsent(c.env.DB, userId);
  return c.json({
    consent: { revision: consent.revision, permissions: consent.permissions },
    pendingAllowed: Boolean(p && consent.proposalId === p.id && canReviewNutrition(consent.permissions)),
    profile: { sex: settings?.sex ?? null, birthYear: settings?.birthYear ?? null, heightM: settings?.heightM ?? null, activity: settings?.activity ?? null, goalDirection: settings?.goalDirection ?? null },
    weightKg,
    base,
    target,
    adultEligible: adultEligible(settings?.birthYear),
    pending: p ? { id: p.id, kcal: p.kcal, protein: p.protein, reason: p.reason, adjusted: p.adjusted } : null,
    canUndo: Boolean(applied[0]),
    reviewsLeft: await quotaRemaining(c.env.DB,userId),
  });
});

coach.put("/profile", async (c) => {
  const p = profileInput.safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: p.error.issues[0]?.message ?? "Datos inválidos." }, 400);
  await saveSettings(c.env, c.get("userId"), p.data);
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
  const { settings, weightKg, base, target } = await state(c.env, userId);
  if (settings?.birthYear != null && !adultEligible(settings.birthYear)) return c.json({ error: ADULT_REQUIRED }, 403);
  if (!complete(settings) || weightKg == null) return c.json({ error: "Completá tu perfil y registrá un pesaje antes de pedir una revisión." }, 400);
  if (!base) return c.json({ error: "Con estos datos no puedo calcular una meta orientativa. Revisá tu perfil y tu pesaje." }, 422);

  const consent = await readCoachConsent(c.env.DB, userId);
  if (!consent.revision || !canReviewNutrition(consent.permissions)) return c.json({ error: COACH_PERMISSION_ERROR }, 403);


  const current = target ?? base;
  const bounds = boundsFor(settings, weightKg, current, base);
  if (!feasibleBounds(bounds)) return c.json({ error: "Con tu meta actual no encuentro un ajuste que respete todos los límites. No voy a cambiarla." }, 422);
  if (!consent.permissions.nutrition) return c.json({ error: "Para revisar una meta con tu historial necesito permiso para usar tu alimentación. Podés seguir usando tu meta sin habilitarlo." }, 403);
  const context = await nutritionContext(c.env,userId,consent.permissions);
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
    meta_vigente: { kcal: current.calories, proteina_g: current.protein },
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
  if (!await saveAuthorizedProposal(c.env.DB, userId, consent.revision, { id, day: today, kcal, protein, reason: reply.data.reason, adjusted })) {
    return c.json({ error: "Cambiaste tus permisos durante la revisión. No guardé la propuesta." }, 409);
  }
  return c.json({ id, kcal, protein, reason: reply.data.reason, adjusted }, 201);
  } finally {
    // Even malformed responses, provider errors and revoked consent consume the reserved attempt.
    await finishAttempt(c.env.DB,userId,id);
  }
});

coach.post("/proposals/:id/apply", async (c) => {
  const userId = c.get("userId");
  const d = db(c.env);
  const p = await d.select().from(coachProposals).where(and(eq(coachProposals.userId, userId), eq(coachProposals.id, c.req.param("id")))).get();
  if (p?.status !== "pending") return c.json({ error: "Esa propuesta ya no está disponible." }, 404);
  const { settings: s, base, weightKg, target } = await state(c.env, userId);
  if (!adultEligible(s?.birthYear)) return c.json({ error: ADULT_REQUIRED }, 403);
  if (!complete(s)) return c.json({ error: "Completá tu perfil antes de aprobar una propuesta." }, 400);
  if (!base || weightKg == null || !proposalWithinBounds(p, boundsFor(s, weightKg, target ?? base, base))) {
    return c.json({ error: "Esta propuesta ya no encaja con tu meta actual. Descartala y pedí una nueva revisión." }, 409);
  }
  const consent = await readCoachConsent(c.env.DB, userId);
  if (!consent.revision || !canReviewNutrition(consent.permissions) || consent.proposalId !== p.id) {
    return c.json({ error: "Esta propuesta no tiene permisos vigentes. Descartala y pedí una nueva revisión." }, 403);
  }
  const consentGuard = sql`exists (select 1 from coach_consent where user_id=${userId} and revision=${consent.revision} and proposal_id=${p.id} and profile=1 and weight=1)`;
  // Both writes are in one D1 batch and require the same unchanged eligible profile and permission.
  const profileGuard = and(eq(userSettings.userId, userId), eq(userSettings.birthYear, s.birthYear),
    eq(userSettings.sex, s.sex), eq(userSettings.heightM, s.heightM),
    eq(userSettings.activity, s.activity), eq(userSettings.goalDirection, s.goalDirection), consentGuard);
  const pendingGuard = and(eq(coachProposals.userId, userId), eq(coachProposals.id, p.id), eq(coachProposals.status, "pending"));
  const [written, applied] = await d.batch([
    d.update(userSettings).set({ kcalTarget: p.kcal, proteinTarget: p.protein, prefs: prefsWith(s.prefs, "coach") })
      .where(and(profileGuard, sql`exists (select 1 from ${coachProposals} where ${pendingGuard})`)),
    d.update(coachProposals).set({ status: "applied", prevKcal: s.kcalTarget ?? null, prevProtein: s.proteinTarget ?? null })
      .where(and(pendingGuard, sql`exists (select 1 from ${userSettings} where ${profileGuard})`)),
  ]);
  if (!written.meta.changes || !applied.meta.changes) return c.json({ error: "Cambió tu perfil o la propuesta. Volvé a revisar tu meta." }, 409);
  return c.json({ ok: true });
});

coach.post("/proposals/:id/dismiss", async (c) => {
  const res = await db(c.env).update(coachProposals).set({ status: "dismissed" })
    .where(and(eq(coachProposals.userId, c.get("userId")), eq(coachProposals.id, c.req.param("id")), eq(coachProposals.status, "pending")));
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: "Esa propuesta ya no está disponible." }, 404);
});

// Back to the target in force before the last applied proposal.
coach.post("/undo", async (c) => {
  const userId = c.get("userId");
  const d = db(c.env);
  const p = await d.select().from(coachProposals).where(and(eq(coachProposals.userId, userId), eq(coachProposals.status, "applied"))).orderBy(desc(coachProposals.createdAt)).get();
  if (!p) return c.json({ error: "No hay ningún ajuste del coach para deshacer." }, 404);
  const s = await d.select({ prefs: userSettings.prefs }).from(userSettings).where(eq(userSettings.userId, userId)).get();
  const back = p.prevKcal != null && p.prevProtein != null;
  await d.batch([
    d.update(coachProposals).set({ status: "undone" }).where(eq(coachProposals.id, p.id)),
    d.update(userSettings).set({ kcalTarget: p.prevKcal, proteinTarget: p.prevProtein, prefs: prefsWith(s?.prefs, back ? "coach" : null) }).where(eq(userSettings.userId, userId)),
  ]);
  return c.json({ ok: true });
});


import type { IntakeSummary } from "./dieta";

// metele. initially operates in Uruguay. Quotas retain their separate UTC day.
export const coachDay = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
export const shiftCoachDay = (date: string, offset: number) => new Date(Date.parse(date) + offset * 86_400_000).toISOString().slice(0,10);
export const validCoachDay = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
export const validWeight = (kg: number) => Number.isFinite(kg) && kg >= 20 && kg <= 300;

const validValue = (n: number | null) => n != null && Number.isFinite(n) && n >= 0;
export function intakeConfirmationKey(intake: IntakeSummary): string | null {
  const { kcal, protein, foods } = intake;
  if (!validValue(kcal.value) || !validValue(protein.value)) return null;
  if ([kcal, protein].some(m => m.source === "none" || (m.source === "foods" && (foods === 0 || m.known !== foods)))) return null;
  return JSON.stringify([kcal.source,kcal.value,protein.source,protein.value,foods,kcal.known,protein.known]);
}
export function intakeEvidence(intake: IntakeSummary, extra: Record<string, unknown> | null | undefined) {
  const key = intakeConfirmationKey(intake);
  // Historical completion only pertains to the original declared totals.
  const legacy = extra?.intakeComplete === true && intake.kcal.source === "declared" && intake.protein.source === "declared";
  // Explicit false means the user withdrew confirmation, including historical completion.
  const confirmed = key !== null && extra?.coachIntakeConfirmation !== false &&
    (extra?.coachIntakeConfirmation === key || (extra?.coachIntakeConfirmation == null && legacy));
  return { key, confirmed, usable: confirmed && (intake.kcal.value ?? 0) > 0 };
}

export function preferredSteps(health: number | null | undefined, manual: number | null | undefined) {
  const valid = (n: number | null | undefined): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 200_000;
  return valid(health) ? { value: health, source: "health" as const } : valid(manual) ? { value: manual, source: "manual" as const } : null;
}

export const MIN_REVIEW_DAYS = 7;
export function reviewEvidence(today: string, dates: string[], intakeDays: number) {
  const weights = [...new Set(dates.filter(date => validCoachDay(date) && date >= shiftCoachDay(today,-28) && date < today))].sort();
  const first = weights[0], last = weights.at(-1);
  const span = first && last ? (Date.parse(last)-Date.parse(first))/86_400_000 : 0;
  const recent = last != null && last >= shiftCoachDay(today,-14);
  return { weightDays: weights.length, intakeDays, span, recent, sufficient: intakeDays >= MIN_REVIEW_DAYS && weights.length >= 2 && span >= 7 && recent };
}

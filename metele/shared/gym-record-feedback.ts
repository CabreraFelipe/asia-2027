import type { SetInput } from "./gym";
import { linkedLoadCandidates, type LoadRecord } from "./gym-records";

type Ticket = { token: string; userId: string; sessionId: string; date: string; expiresAt: number; records: LoadRecord[] };
let pending: Ticket | null = null;
const TICKET_TTL = 120_000;

// Only display a server-confirmed improvement that matches the exact session.
export function verifiedLoadRecords(raw: unknown, sets: SetInput[]): LoadRecord[] {
  if (!Array.isArray(raw)) return [];
  const candidates = new Map(linkedLoadCandidates(sets).map((x) => [x.exerciseId, x]));
  if (raw.length > candidates.size) return [];
  const seen = new Set<string>();
  const records: LoadRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return [];
    const r = item as Partial<LoadRecord>;
    if (typeof r.exerciseId !== "string" || seen.has(r.exerciseId)) return [];
    const candidate = candidates.get(r.exerciseId);
    if (!candidate || candidate.exerciseName !== r.exerciseName || candidate.kg !== r.kg || candidate.reps !== r.reps
      || typeof r.previousKg !== "number" || !Number.isFinite(r.previousKg) || r.previousKg <= 0 || r.previousKg >= candidate.kg) return [];
    seen.add(r.exerciseId);
    records.push({ ...candidate, previousKg: r.previousKg });
  }
  return records;
}

// Ephemeral navigation handoff: never persists workout achievements to history/localStorage.
export function queueRecordFeedback(userId: string, sessionId: string, date: string, raw: unknown, sets: SetInput[], now = Date.now()): string | undefined {
  pending = null;
  const records = verifiedLoadRecords(raw, sets);
  if (!records.length) return;
  const token = crypto.randomUUID();
  pending = { token, userId, sessionId, date, records, expiresAt: now + TICKET_TTL };
  return token;
}

// A matching token is consumed exactly once, even if the account/session/date is wrong.
export function takeRecordFeedback(token: string | undefined, userId: string, sessionId: string, date: string, now = Date.now()): Ticket | null {
  if (!pending || pending.token !== token) return null;
  const ticket = pending;
  pending = null;
  if (ticket.userId !== userId || ticket.sessionId !== sessionId || ticket.date !== date || ticket.expiresAt <= now) return null;
  return ticket;
}

export type RecordFeedbackTicket = Ticket;

// Keep normal display short, but never show equal-looking numbers for a precision-only improvement.
export function recordWeights(previous: number, current: number) {
  for (let digits = 2; digits <= 20; digits++) {
    const format = new Intl.NumberFormat("es-UY", { maximumFractionDigits: digits });
    const before = format.format(previous), after = format.format(current);
    if (before !== after) return { before, after };
  }
  return { before: String(previous).replace(".", ","), after: String(current).replace(".", ",") };
}

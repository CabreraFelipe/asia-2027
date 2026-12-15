// Inicio: the daily summary contract shared by the worker and the home screen.
import type { IntakeSummary } from "./dieta";

// Whole days from `from` to `to` (YYYY-MM-DD, calendar days, no time zone involved).
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export type InicioToday = {
  date: string;
  displayName: string | null;
  avatarId: string | null;
  avatarPhoto: string | null;
  // No weigh-in, diet day, food, workout or goal at all: show the first-run card.
  empty: boolean;
  weight: { date: string; kg: number; deltaKg: number | null; vsDate: string | null } | null;
  nutrition: {
    kcal: number;
    protein: number;
    foods: number;
    // Explicit source/coverage; old numeric fields remain for cached clients.
    intake: IntakeSummary;
    target: { calories: number; protein: number; source: "plan" | "settings" | "profile"; planName: string | null } | null;
  };
  steps: { value: number | null; source: "health" | "manual" | null; goal: number };
  checkin: boolean;
  lastWorkout: { date: string; name: string | null; daysAgo: number } | null;
  goal: { title: string; target: string | null; deadline: string | null; daysLeft: number | null } | null;
  // V10.6 "días registrados" (v44.js milestones): logged days inside the goal window, not a consecutive streak.
  loggedDays: { count: number; from: string | null; to: string };
};
